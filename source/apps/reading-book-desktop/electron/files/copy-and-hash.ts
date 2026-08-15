import { createHash } from 'node:crypto'
import { createReadStream, createWriteStream } from 'node:fs'
import { Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'

/**
 * Copy + SHA-256 trong **một lượt đi qua dữ liệu** (P1 §4 của nhiệm vụ tối ưu import).
 *
 * Thuần Node — không import Electron/SQLite nên bench ngoài Electron dùng lại được
 * (`spikes/perf-import/`). Không sửa file nguồn (BR-01): chỉ đọc nguồn, ghi ra đích.
 */

export interface CopyAndHashResult {
  sha256: string
  fileSizeBytes: number
}

export interface CopyAndHashOptions {
  /** Kích thước chunk stream; mặc định 1MB — ít syscall + ít callback hơn 64KB. */
  highWaterMark?: number
  /** Báo tiến trình theo số byte đã đi qua (dùng cho kênh progress import). */
  onProgress?: (bytesDone: number) => void
  /** Huỷ giữa chừng (người dùng bấm huỷ / cửa sổ đóng). */
  signal?: AbortSignal
}

export const COPY_AND_HASH_CHUNK_BYTES = 1024 * 1024

/**
 * Đọc `sourcePath` một lần duy nhất: vừa ghi ra `destPath` vừa cập nhật SHA-256.
 * Thư mục đích phải tồn tại trước. Ném lỗi thì caller chịu trách nhiệm dọn đích.
 */
export async function copyFileAndHash(
  sourcePath: string,
  destPath: string,
  options: CopyAndHashOptions = {},
): Promise<CopyAndHashResult> {
  const {
    highWaterMark = COPY_AND_HASH_CHUNK_BYTES,
    onProgress,
    signal,
  } = options

  const hash = createHash('sha256')
  let fileSizeBytes = 0

  const tap = new Transform({
    highWaterMark,
    transform(chunk: Buffer, _encoding, callback) {
      hash.update(chunk)
      fileSizeBytes += chunk.byteLength
      onProgress?.(fileSizeBytes)
      callback(null, chunk)
    },
  })

  await pipeline(
    createReadStream(sourcePath, { highWaterMark }),
    tap,
    createWriteStream(destPath, { highWaterMark }),
    signal ? { signal } : {},
  )

  return { sha256: hash.digest('hex'), fileSizeBytes }
}
