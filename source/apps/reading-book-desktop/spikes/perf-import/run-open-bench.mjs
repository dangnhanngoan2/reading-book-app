/**
 * Bench đường mở sách (`openBookContent`) — đo P5 (§4): đỉnh bộ nhớ thêm so với
 * kích thước file, và thời gian chặn event loop.
 *
 * Chạy: `npm run spike:perf:open` (tuỳ chọn `-- --sizes=50 --runs=3`).
 *
 * Hai chiến lược:
 *  - `readFile+copy` : `fsp.readFile` rồi copy sang `ArrayBuffer` mới (mã hiện tại)
 *  - `preallocated`  : cấp phát sẵn một `ArrayBuffer` theo `stat.size`, đọc thẳng vào
 */

import fsp from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { ensureFixtures } from './make-fixtures.mjs'
import { startLoopLagProbe } from './loop-lag.mjs'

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
  }
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

/** Bộ nhớ "dữ liệu nhị phân" đang giữ: Buffer + ArrayBuffer (ngoài heap JS). */
function binaryBytes() {
  const m = process.memoryUsage()
  return m.arrayBuffers + m.external
}

/** Lấy đỉnh bộ nhớ nhị phân trong lúc `fn` chạy (lấy mẫu mỗi 2ms). */
async function withPeakProbe(fn) {
  const base = binaryBytes()
  let peak = base
  const timer = setInterval(() => {
    const now = binaryBytes()
    if (now > peak) peak = now
  }, 2)
  if (typeof timer.unref === 'function') timer.unref()

  try {
    const result = await fn(() => {
      const now = binaryBytes()
      if (now > peak) peak = now
    })
    const after = binaryBytes()
    if (after > peak) peak = after
    return { result, peakDeltaBytes: peak - base }
  } finally {
    clearInterval(timer)
  }
}

/** Mã hiện tại: readFile → Uint8Array mới → .buffer (giữ 2 bản trong RAM). */
async function strategyReadFileCopy(filePath, sample) {
  const buf = await fsp.readFile(filePath)
  sample()
  const copy = new Uint8Array(buf.byteLength)
  copy.set(buf)
  sample()
  return { data: copy.buffer, byteLength: copy.byteLength }
}

/** Cấp phát đúng một lần theo stat.size, đọc thẳng vào ArrayBuffer đó. */
async function strategyPreallocated(filePath, sample) {
  const stat = await fsp.stat(filePath)
  const data = new ArrayBuffer(stat.size)
  const view = new Uint8Array(data)
  const handle = await fsp.open(filePath, 'r')
  try {
    let offset = 0
    while (offset < view.byteLength) {
      const { bytesRead } = await handle.read(view, offset, view.byteLength - offset, offset)
      if (bytesRead <= 0) break
      offset += bytesRead
      sample()
    }
    if (offset !== view.byteLength) {
      throw new Error(`Đọc thiếu: ${offset}/${view.byteLength} byte`)
    }
  } finally {
    await handle.close()
  }
  return { data, byteLength: view.byteLength }
}

async function measure(strategy, filePath) {
  if (typeof global.gc === 'function') global.gc()
  const stopLag = startLoopLagProbe()
  const started = process.hrtime.bigint()

  const { result, peakDeltaBytes } = await withPeakProbe((sample) => strategy(filePath, sample))

  const wallMs = Number(process.hrtime.bigint() - started) / 1e6
  const lag = stopLag()
  const byteLength = result.byteLength
  // Giữ tham chiếu tới hết phép đo để GC không dọn sớm.
  if (byteLength < 0) console.log(result.data)
  return { wallMs, lag, peakDeltaBytes, byteLength }
}

async function runStrategy(name, strategy, filePath, runs) {
  await measure(strategy, filePath)
  const samples = []
  for (let i = 0; i < runs; i += 1) samples.push(await measure(strategy, filePath))

  const byteLength = samples[0].byteLength
  return {
    name,
    wallMsMedian: median(samples.map((s) => s.wallMs)),
    wallMsAll: samples.map((s) => Number(s.wallMs.toFixed(1))),
    peakRatio: median(samples.map((s) => s.peakDeltaBytes / byteLength)),
    peakMbMedian: median(samples.map((s) => s.peakDeltaBytes)) / (1024 * 1024),
    maxBlockMs: median(samples.map((s) => s.lag.maxBlockMs)),
    blocksOver50ms: median(samples.map((s) => s.lag.blocksOver50ms)),
  }
}

const { sizes, runs } = parseArgs()
const fixtures = await ensureFixtures(sizes)

console.log(`node ${process.version} | ${os.cpus()[0]?.model ?? 'cpu?'} | runs=${runs} (bỏ 1 lần khởi động)`)
console.log('')

const report = []
for (const fixture of fixtures) {
  const strategies = [
    await runStrategy('readFile+copy', strategyReadFileCopy, fixture.filePath, runs),
    await runStrategy('preallocated', strategyPreallocated, fixture.filePath, runs),
  ]
  report.push({ sizeMb: fixture.sizeMb, bytes: fixture.bytes, strategies })

  console.log(`── ${fixture.sizeMb}MB (${fixture.bytes} bytes) ──`)
  for (const s of strategies) {
    console.log(
      `  ${s.name.padEnd(14)} wall=${s.wallMsMedian.toFixed(1)}ms ` +
        `peak=${s.peakMbMedian.toFixed(1)}MB (${s.peakRatio.toFixed(2)}× kích thước file, P5 cần ≤ 1.2×) ` +
        `maxBlock=${s.maxBlockMs.toFixed(1)}ms`,
    )
    console.log(`  ${''.padEnd(14)} wallAll=[${s.wallMsAll.join(', ')}]`)
  }
  console.log('')
}

const outPath = path.join(os.tmpdir(), 'reading-book-perf-fixtures', 'last-open-bench.json')
await fsp.writeFile(outPath, JSON.stringify(report, null, 2), 'utf8')
console.log(`JSON: ${outPath}`)
