/**
 * Bench đường ống import ngoài Electron (phần thuần Node).
 *
 * Chạy: `npm run spike:perf:import` (tuỳ chọn: `-- --sizes=5,50 --runs=3`).
 *
 * Chiến lược đo:
 *  - `current`         : hashFile(src) → fsp.copyFile → hashFile(dest)  — 3 lượt toàn-file
 *  - `hash-then-copy`  : hashFile(src) → fsp.copyFile, tái dùng sha      — 2 lượt
 *  - `single-pass`     : copyFileAndHash(src → dest)                     — 1 lượt đọc + 1 ghi
 *
 * Chỉ số khớp ngân sách §4: P1 (số lượt đọc toàn file), P2 (chặn event loop),
 * P4 (wall clock). Có một lần chạy khởi động bị loại bỏ để tránh nhiễu cache/JIT.
 */

import { createReadStream } from 'node:fs'
import fsp from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { randomUUID } from 'node:crypto'

import { ensureFixtures } from './make-fixtures.mjs'
import { createPassCounter } from './io-counter.mjs'
import { startLoopLagProbe } from './loop-lag.mjs'

const { hashFile } = await import('../../electron/files/file-hash.ts')

let copyFileAndHash = null
try {
  ;({ copyFileAndHash } = await import('../../electron/files/copy-and-hash.ts'))
} catch {
  // Chưa cài đặt — bench chạy nhánh baseline (dùng để lấy số trước khi sửa).
}

function parseArgs() {
  const args = process.argv.slice(2)
  const get = (name, fallback) => {
    const hit = args.find((a) => a.startsWith(`--${name}=`))
    return hit ? hit.slice(name.length + 3) : fallback
  }
  return {
    sizes: get('sizes', '5,50')
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isFinite(n) && n > 0),
    runs: Number(get('runs', '3')),
    components: args.includes('--components'),
  }
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

async function withTempDest(fn) {
  const dir = path.join(os.tmpdir(), 'reading-book-perf-dest', randomUUID())
  await fsp.mkdir(dir, { recursive: true })
  try {
    return await fn(dir)
  } finally {
    await fsp.rm(dir, { recursive: true, force: true }).catch(() => {})
  }
}

/** Mô phỏng đúng thứ tự hiện tại của `import.ipc.ts` (T2.7 → T2.8). */
async function strategyCurrent(sourcePath, destDir, counter) {
  const destPath = path.join(destDir, path.basename(sourcePath))

  counter.record('read', sourcePath, 'hashFile(source) — rejectIfDuplicate')
  const first = await hashFile(sourcePath)

  counter.record('read', sourcePath, 'fsp.copyFile(source)')
  counter.record('write', destPath, 'fsp.copyFile(dest)')
  await fsp.copyFile(sourcePath, destPath)
  await fsp.chmod(destPath, 0o444)

  counter.record('read', destPath, 'hashFile(dest) — buildImportResult')
  const second = await hashFile(destPath)

  if (first.sha256 !== second.sha256) throw new Error('sha256 nguồn/đích lệch')
  return { destPath, sha256: second.sha256, fileSizeBytes: second.fileSizeBytes }
}

/** Bỏ lần băm lại ở `buildImportResult`, giữ nguyên `fsp.copyFile`. */
async function strategyHashThenCopy(sourcePath, destDir, counter) {
  const destPath = path.join(destDir, path.basename(sourcePath))

  counter.record('read', sourcePath, 'hashFile(source)')
  const { sha256, fileSizeBytes } = await hashFile(sourcePath)

  counter.record('read', sourcePath, 'fsp.copyFile(source)')
  counter.record('write', destPath, 'fsp.copyFile(dest)')
  await fsp.copyFile(sourcePath, destPath)
  await fsp.chmod(destPath, 0o444)

  return { destPath, sha256, fileSizeBytes }
}

/** Đường ống gộp: vừa copy vừa băm trong một lượt đi qua dữ liệu. */
async function strategySinglePass(sourcePath, destDir, counter) {
  const destPath = path.join(destDir, path.basename(sourcePath))

  counter.record('read', sourcePath, 'copyFileAndHash(source)')
  counter.record('write', destPath, 'copyFileAndHash(dest)')
  const result = await copyFileAndHash(sourcePath, destPath)
  await fsp.chmod(destPath, 0o444)

  return { destPath, sha256: result.sha256, fileSizeBytes: result.fileSizeBytes }
}

async function measure(strategy, sourcePath) {
  return withTempDest(async (destDir) => {
    const counter = createPassCounter()
    const stopLag = startLoopLagProbe()
    const started = process.hrtime.bigint()

    const out = await strategy(sourcePath, destDir, counter)

    const wallMs = Number(process.hrtime.bigint() - started) / 1e6
    const lag = stopLag()

    return { wallMs, lag, io: counter.summary(), sha256: out.sha256 }
  })
}

async function runStrategy(name, strategy, sourcePath, runs) {
  await measure(strategy, sourcePath) // khởi động, bỏ kết quả
  const samples = []
  for (let i = 0; i < runs; i += 1) samples.push(await measure(strategy, sourcePath))

  return {
    name,
    runs: samples.length,
    wallMsMedian: median(samples.map((s) => s.wallMs)),
    wallMsAll: samples.map((s) => Number(s.wallMs.toFixed(1))),
    readPasses: samples[0].io.reads,
    writePasses: samples[0].io.writes,
    ops: samples[0].io.ops,
    maxBlockMs: median(samples.map((s) => s.lag.maxBlockMs)),
    p95BlockMs: median(samples.map((s) => s.lag.p95BlockMs)),
    blocksOver50ms: median(samples.map((s) => s.lag.blocksOver50ms)),
    blocksOver100ms: median(samples.map((s) => s.lag.blocksOver100ms)),
    sha256: samples[0].sha256,
  }
}

/** Đo riêng từng thành phần để biết chi phí nằm ở đâu (băm hay copy). */
async function measureComponents(sourcePath, runs) {
  const hashOnly = []
  const copyOnly = []
  const readOnly = []

  for (let i = 0; i <= runs; i += 1) {
    let t = process.hrtime.bigint()
    await hashFile(sourcePath)
    if (i > 0) hashOnly.push(Number(process.hrtime.bigint() - t) / 1e6)

    await withTempDest(async (dir) => {
      const dest = path.join(dir, 'copy.bin')
      t = process.hrtime.bigint()
      await fsp.copyFile(sourcePath, dest)
      if (i > 0) copyOnly.push(Number(process.hrtime.bigint() - t) / 1e6)
    })

    t = process.hrtime.bigint()
    await new Promise((resolve, reject) => {
      const s = createReadStream(sourcePath)
      s.on('data', () => {})
      s.on('error', reject)
      s.on('end', resolve)
    })
    if (i > 0) readOnly.push(Number(process.hrtime.bigint() - t) / 1e6)
  }

  return {
    hashFileMs: median(hashOnly),
    copyFileMs: median(copyOnly),
    readStreamMs: median(readOnly),
  }
}

const { sizes, runs, components } = parseArgs()
const fixtures = await ensureFixtures(sizes)

console.log(`node ${process.version} | ${os.cpus()[0]?.model ?? 'cpu?'} | runs=${runs} (bỏ 1 lần khởi động)`)
console.log('')

const report = []

for (const fixture of fixtures) {
  if (components) {
    const c = await measureComponents(fixture.filePath, runs)
    console.log(
      `── ${fixture.sizeMb}MB thành phần: hashFile=${c.hashFileMs.toFixed(1)}ms ` +
        `copyFile=${c.copyFileMs.toFixed(1)}ms readStream=${c.readStreamMs.toFixed(1)}ms`,
    )
  }

  const strategies = [
    await runStrategy('current', strategyCurrent, fixture.filePath, runs),
    await runStrategy('hash-then-copy', strategyHashThenCopy, fixture.filePath, runs),
  ]
  if (copyFileAndHash) {
    strategies.push(await runStrategy('single-pass', strategySinglePass, fixture.filePath, runs))
  }

  const baseSha = strategies[0].sha256
  for (const s of strategies) {
    if (s.sha256 !== baseSha) throw new Error(`sha256 lệch ở ${s.name}: ${s.sha256} vs ${baseSha}`)
  }

  report.push({ sizeMb: fixture.sizeMb, bytes: fixture.bytes, strategies })

  console.log(`── ${fixture.sizeMb}MB (${fixture.bytes} bytes) ──`)
  for (const s of strategies) {
    console.log(
      `  ${s.name.padEnd(15)} wall=${s.wallMsMedian.toFixed(1)}ms ` +
        `reads=${s.readPasses} writes=${s.writePasses} ` +
        `maxBlock=${s.maxBlockMs.toFixed(1)}ms p95=${s.p95BlockMs.toFixed(1)}ms ` +
        `>50ms=${s.blocksOver50ms} >100ms=${s.blocksOver100ms}`,
    )
    console.log(`  ${''.padEnd(15)} wallAll=[${s.wallMsAll.join(', ')}]`)
    if (s !== strategies[0]) {
      const delta = ((strategies[0].wallMsMedian - s.wallMsMedian) / strategies[0].wallMsMedian) * 100
      console.log(`  ${''.padEnd(15)} → so với current: ${delta >= 0 ? '-' : '+'}${Math.abs(delta).toFixed(1)}% wall clock (P4 cần ≥ 40%)`)
    }
  }
  console.log('')
}

const outPath = path.join(os.tmpdir(), 'reading-book-perf-fixtures', 'last-import-bench.json')
await fsp.writeFile(outPath, JSON.stringify(report, null, 2), 'utf8')
console.log(`JSON: ${outPath}`)
