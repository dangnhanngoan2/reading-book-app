/**
 * Sinh file PDF hợp lệ (cấu trúc) với kích thước lớn để đo hiệu năng import.
 *
 * Không commit file nặng: fixture nằm ở `os.tmpdir()/reading-book-perf-fixtures`.
 * Tái tạo: `node spikes/perf-import/make-fixtures.mjs`
 *
 * File chỉ dùng để đo đường ống hash/copy/metadata (pdf.adapter hiện là stub
 * filename — không parse nội dung), nên phần thân là dữ liệu đệm giả lập.
 */

import { createWriteStream } from 'node:fs'
import fsp from 'node:fs/promises'
import { once } from 'node:events'
import os from 'node:os'
import path from 'node:path'
import { randomFillSync } from 'node:crypto'

export const FIXTURE_DIR = path.join(os.tmpdir(), 'reading-book-perf-fixtures')

/** Kích thước fixture (MB) — 50MB là mốc ngân sách §4 của nhiệm vụ. */
export const FIXTURE_SIZES_MB = [5, 50, 200]

export function fixturePath(sizeMb) {
  return path.join(FIXTURE_DIR, `perf-sample-${sizeMb}mb.pdf`)
}

/** Ghi có xử lý backpressure, trả về số byte đã ghi. */
async function write(stream, chunk) {
  const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, 'latin1')
  if (!stream.write(buf)) await once(stream, 'drain')
  return buf.byteLength
}

function pad10(n) {
  return String(n).padStart(10, '0')
}

/**
 * Ghi một PDF có xref hợp lệ; object 5 là stream đệm để đạt kích thước mục tiêu.
 */
async function writePdf(dest, targetBytes) {
  const stream = createWriteStream(dest)
  let offset = 0
  const offsets = []

  const put = async (text) => {
    offset += await write(stream, text)
  }

  await put('%PDF-1.7\n%\xE2\xE3\xCF\xD3\n')

  offsets[1] = offset
  await put('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n')

  offsets[2] = offset
  await put('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n')

  offsets[3] = offset
  await put(
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] ' +
      '/Resources << >> /Contents 4 0 R >>\nendobj\n',
  )

  const content = 'BT /F1 24 Tf 72 700 Td (Readmate perf fixture) Tj ET\n'
  offsets[4] = offset
  await put(`4 0 obj\n<< /Length ${content.length} >>\nstream\n${content}endstream\nendobj\n`)

  // Object 5: stream đệm, chiếm phần lớn kích thước file.
  const tailReserve = 400 // xref + trailer + %%EOF
  const streamHeaderReserve = 120
  const padLength = Math.max(
    1024,
    targetBytes - offset - tailReserve - streamHeaderReserve,
  )

  offsets[5] = offset
  await put(`5 0 obj\n<< /Length ${padLength} /Type /EmbeddedFile >>\nstream\n`)

  const block = Buffer.allocUnsafe(1024 * 1024)
  randomFillSync(block)
  // Giữ dữ liệu trong dải in được để không phá cấu trúc PDF khi đọc bằng text tool.
  for (let i = 0; i < block.length; i += 1) block[i] = 33 + (block[i] % 90)

  let remaining = padLength
  while (remaining > 0) {
    const size = Math.min(block.length, remaining)
    offset += await write(stream, block.subarray(0, size))
    remaining -= size
  }
  await put('\nendstream\nendobj\n')

  const xrefOffset = offset
  let xref = 'xref\n0 6\n0000000000 65535 f \n'
  for (let i = 1; i <= 5; i += 1) xref += `${pad10(offsets[i])} 00000 n \n`
  await put(xref)
  await put(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`)

  stream.end()
  await once(stream, 'finish')
  return offset
}

/** Sinh (hoặc tái dùng) toàn bộ fixture; trả về danh sách {sizeMb, filePath, bytes}. */
export async function ensureFixtures(sizesMb = FIXTURE_SIZES_MB) {
  await fsp.mkdir(FIXTURE_DIR, { recursive: true })
  const out = []

  for (const sizeMb of sizesMb) {
    const target = sizeMb * 1024 * 1024
    const filePath = fixturePath(sizeMb)
    let bytes = -1
    try {
      const stat = await fsp.stat(filePath)
      // Cho phép sai số nhỏ do phần header/trailer.
      if (Math.abs(stat.size - target) < 2048) bytes = stat.size
    } catch {
      /* chưa có, sinh mới */
    }
    if (bytes < 0) {
      bytes = await writePdf(filePath, target)
    }
    out.push({ sizeMb, filePath, bytes })
  }

  return out
}

const invokedDirectly = process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))
if (invokedDirectly) {
  const created = await ensureFixtures()
  for (const f of created) {
    console.log(`${f.sizeMb}MB → ${f.filePath} (${f.bytes} bytes)`)
  }
}
