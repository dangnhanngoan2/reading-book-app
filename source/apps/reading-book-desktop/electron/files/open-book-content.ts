import fs from 'node:fs'
import fsp from 'node:fs/promises'
import { getLibraryStore } from '../persistence/sqlite-library-store'
import type {
  DocumentFormatDto,
  OpenBookContentResult,
} from '../ipc/api-types'
import { assertPathAllowed } from './sandbox'

/**
 * Đọc thẳng vào một `ArrayBuffer` cấp phát sẵn theo `stat.size`.
 *
 * Thay cho `readFile` + copy sang buffer mới (đo được đỉnh RAM đúng 2.00× kích thước
 * file — ngân sách P5 yêu cầu ≤ 1.2×; cách này đo được 1.00×). Vẫn giữ nguyên ý định
 * an toàn của bản copy cũ: `new ArrayBuffer(n)` là vùng nhớ riêng, không dính Node
 * Buffer pool nên không thể lộ dữ liệu của allocation hàng xóm qua IPC.
 */
async function readFileIntoArrayBuffer(filePath: string): Promise<ArrayBuffer> {
  const handle = await fsp.open(filePath, 'r')
  try {
    const stat = await handle.stat()
    const data = new ArrayBuffer(stat.size)
    const view = new Uint8Array(data)

    let offset = 0
    while (offset < view.byteLength) {
      const { bytesRead } = await handle.read(
        view,
        offset,
        view.byteLength - offset,
        offset,
      )
      if (bytesRead <= 0) break
      offset += bytesRead
    }

    if (offset !== view.byteLength) {
      throw new Error(
        `Đọc thiếu nội dung sách: ${offset}/${view.byteLength} byte`,
      )
    }
    return data
  } finally {
    await handle.close()
  }
}

function fail(
  bookId: string,
  errorCode: NonNullable<OpenBookContentResult['errorCode']>,
  errorMessage: string,
): OpenBookContentResult {
  return { ok: false, bookId, errorCode, errorMessage }
}

/**
 * Resolve a library book by id, enforce sandbox allowlist, and return file bytes.
 * Never exposes absolute filesystem paths to the caller (T3.4 / SDS §2.10.1).
 */
export async function openBookContent(bookId: string): Promise<OpenBookContentResult> {
  const id = bookId.trim()
  if (!id) {
    return fail('', 'not_found', 'Book not found.')
  }

  const book = await getLibraryStore().findById(id)
  if (!book) {
    return fail(id, 'not_found', 'Book not found.')
  }

  let resolved: string
  try {
    resolved = assertPathAllowed(book.filePath)
  } catch {
    return fail(id, 'path_denied', 'Book file is outside the allowed sandbox.')
  }

  try {
    await fsp.access(resolved, fs.constants.R_OK)
  } catch {
    return fail(id, 'missing_file', 'Book file is missing from the library sandbox.')
  }

  try {
    const data = await readFileIntoArrayBuffer(resolved)
    return {
      ok: true,
      bookId: id,
      format: book.format as DocumentFormatDto,
      data,
      byteLength: data.byteLength,
    }
  } catch {
    return fail(id, 'read_failed', 'Could not read the book file.')
  }
}
