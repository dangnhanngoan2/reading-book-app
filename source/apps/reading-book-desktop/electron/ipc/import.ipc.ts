import { SUPPORTED_EXTENSIONS, SUPPORTED_FORMATS } from '@reading-book/config'
import {
  Book,
  type ImportResult as DomainImportResult,
} from '@reading-book/domain'
import { BrowserWindow, dialog, ipcMain } from 'electron'
import { randomUUID } from 'node:crypto'
import fsp from 'node:fs/promises'
import path from 'node:path'
import { getDocumentImporter } from '../adapters/importer-registry'
import { httpUrlFetcher, UrlFetchError } from '../adapters/http-url-fetcher'
import {
  assertSupportedExtension,
  assertSupportedUrlPathExtension,
  UnsupportedFormatError,
} from '../files/format-guard'
import { copyIntoBooksSandbox, type SandboxCopyResult } from '../files/sandbox'
import { getLibraryStore } from '../persistence/sqlite-library-store'
import type {
  ImportProgressEvent,
  ImportProgressPhase,
  ImportResult,
} from './api-types'
import { ImportChannels } from './channels'

/** Nhịp tối thiểu giữa hai sự kiện progress của cùng một pha (chống ngập IPC). */
const PROGRESS_THROTTLE_MS = 80
/** Hoặc phát khi đã nhích thêm ít nhất 1% tổng số byte. */
const PROGRESS_MIN_DELTA_RATIO = 0.01

/**
 * Bộ phát tiến trình cho một lần import, gửi riêng cho cửa sổ đã gọi import
 * (không broadcast). Tự chặn nhịp; sự kiện đổi pha và sự kiện cuối luôn được phát.
 */
function createProgressReporter(
  sender: Electron.WebContents,
  importId: string,
  fileName: string,
) {
  let lastSentAt = 0
  let lastBytes = -1
  let lastPhase: ImportProgressPhase | null = null

  const send = (event: ImportProgressEvent): void => {
    if (sender.isDestroyed()) return
    try {
      sender.send(ImportChannels.progress, event)
    } catch {
      // Renderer có thể bị huỷ ngay giữa `isDestroyed()` và `send`. Lỗi gửi UI
      // tuyệt đối không được làm hỏng cả lần import — `onProgress` được gọi
      // ngay trong `transform` của stream, ném ở đây là giết cả pipeline.
    }
  }

  return {
    /** `force` dùng cho lúc đổi pha / kết thúc — luôn phát, bỏ qua throttle. */
    report(
      phase: ImportProgressPhase,
      bytesDone: number,
      bytesTotal: number,
      force = false,
    ): void {
      const now = Date.now()
      const phaseChanged = phase !== lastPhase
      const enoughBytes =
        bytesTotal > 0 &&
        bytesDone - lastBytes >= bytesTotal * PROGRESS_MIN_DELTA_RATIO
      const enoughTime = now - lastSentAt >= PROGRESS_THROTTLE_MS

      // Sàn 80ms luôn giữ (chống ngập IPC). Điều kiện 1% chỉ áp khi đã biết tổng —
      // nếu bắt buộc cả hai thì lúc `bytesTotal = 0` sẽ không phát được event nào
      // ngoài loại `force`, và thanh tiến trình đứng im.
      const movedEnough = bytesTotal > 0 ? enoughBytes : true
      if (!force && !phaseChanged && !(enoughTime && movedEnough)) return

      lastSentAt = now
      lastBytes = bytesDone
      lastPhase = phase
      send({ importId, phase, bytesDone, bytesTotal, fileName })
    },
  }
}

function extensionWithoutDot(ext: string): string {
  return ext.startsWith('.') ? ext.slice(1) : ext
}

function openDialogFilters(): Electron.FileFilter[] {
  return [
    {
      name: 'Documents',
      extensions: SUPPORTED_EXTENSIONS.map(extensionWithoutDot),
    },
    ...SUPPORTED_FORMATS.map((descriptor) => ({
      name: descriptor.displayName,
      extensions: descriptor.extensions.map(extensionWithoutDot),
    })),
  ]
}

function dialogParentWindow(): BrowserWindow | undefined {
  return BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0]
}

function unsupportedResult(err: UnsupportedFormatError): ImportResult {
  return {
    ok: false,
    bookId: null,
    errorCode: err.code,
    errorMessage: err.message,
  }
}

function duplicateResult(bookId: string): ImportResult {
  return {
    ok: false,
    bookId,
    errorCode: 'duplicate',
    errorMessage:
      'This book is already in your local library. Open the existing copy?',
  }
}

/** Remove `{userData}/books/{uuid}/` folder after a failed persist (T2.8 / T2.10). */
async function removeSandboxBookDir(destFilePath: string): Promise<void> {
  const dir = path.dirname(destFilePath)
  await fsp.rm(dir, { recursive: true, force: true }).catch(() => {})
}

function isUniqueConstraintError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false
  const code = 'code' in err ? String((err as { code: unknown }).code) : ''
  const message = err instanceof Error ? err.message : String(err)
  return (
    code === 'SQLITE_CONSTRAINT_UNIQUE' ||
    message.includes('UNIQUE constraint failed')
  )
}

/**
 * BR-03 / T2.7: bản sao sandbox đã có sẵn sha256 (băm trong lúc copy — P1).
 * Nếu sha256 đã có trong DB thì **dọn sạch thư mục sandbox vừa tạo** rồi báo trùng;
 * chưa có gì được ghi vào thư viện nên BR-03 vẫn được tôn trọng.
 */
async function rejectIfDuplicate(
  copied: SandboxCopyResult,
): Promise<ImportResult | null> {
  const existing = await getLibraryStore().findBySha256(copied.sha256)
  if (!existing) return null
  await removeSandboxBookDir(copied.destPath)
  return duplicateResult(existing.id)
}

/** After sandbox copy: resolve format → extract metadata (T2.6). */
async function extractMetadataAfterCopy(
  copied: SandboxCopyResult,
): Promise<DomainImportResult> {
  const format = assertSupportedExtension(copied.destPath)
  // Truyền digest đã tính lúc copy để adapter không đọc lại file (P1).
  return getDocumentImporter(format).import(copied.destPath, {
    sha256: copied.sha256,
    fileSizeBytes: copied.fileSizeBytes,
  })
}

/**
 * T2.8: write books (+ authors + default reading session); return new book id.
 * On failure, caller should remove the sandbox copy.
 */
function persistImportedBook(
  meta: DomainImportResult,
  options: { sourceUrl?: string } = {},
): string {
  const now = new Date().toISOString()
  const book = new Book({
    id: randomUUID(),
    title: meta.title,
    filePath: meta.filePath,
    format: meta.format,
    coverPath: meta.coverPath,
    sha256: meta.sha256,
    fileSizeBytes: meta.fileSizeBytes,
    description: meta.description,
    pageCount: meta.pageCount,
    sourceUrl: options.sourceUrl,
    addedAt: now,
    updatedAt: now,
  })
  getLibraryStore().persistImportedBook(
    book,
    meta.authorNames ?? [],
    meta.genreNames ?? [],
  )
  return book.id
}

type ImportProgressReporter = ReturnType<typeof createProgressReporter>

/** Kích thước file để tính phần trăm; lỗi stat thì trả 0 (tiến trình không xác định). */
async function fileSizeOrZero(filePath: string): Promise<number> {
  try {
    const stat = await fsp.stat(filePath)
    return stat.size
  } catch {
    return 0
  }
}

async function finishImportAfterCopy(
  copied: SandboxCopyResult,
  options: { sourceUrl?: string } = {},
  progress?: ImportProgressReporter,
): Promise<ImportResult> {
  const destPath = copied.destPath
  const total = copied.fileSizeBytes
  try {
    progress?.report('metadata', total, total, true)
    const meta = await extractMetadataAfterCopy(copied)
    try {
      progress?.report('persist', total, total, true)
      const bookId = persistImportedBook(meta, options)
      return { ok: true, bookId }
    } catch (err) {
      await removeSandboxBookDir(destPath)
      if (isUniqueConstraintError(err)) {
        const existing = await getLibraryStore().findBySha256(meta.sha256)
        if (existing) return duplicateResult(existing.id)
      }
      return {
        ok: false,
        bookId: null,
        errorCode: 'copy_failed',
        errorMessage: 'Could not save the book to the library.',
      }
    }
  } catch (err) {
    await removeSandboxBookDir(destPath)
    if (err instanceof UnsupportedFormatError) {
      return unsupportedResult(err)
    }
    return {
      ok: false,
      bookId: null,
      errorCode: 'copy_failed',
      errorMessage: 'Could not read book metadata.',
    }
  }
}

/** Handlers for import:* — fromFile / fromUrl + dedup + persist (T2.3–T2.8). */
export function registerImportIpc(): void {
  ipcMain.removeHandler(ImportChannels.fromFile)
  ipcMain.handle(ImportChannels.fromFile, async (event): Promise<ImportResult> => {
    const parent = dialogParentWindow()
    const dialogOptions: Electron.OpenDialogOptions = {
      properties: ['openFile'],
      filters: openDialogFilters(),
    }

    const { canceled, filePaths } =
      parent !== undefined
        ? await dialog.showOpenDialog(parent, dialogOptions)
        : await dialog.showOpenDialog(dialogOptions)

    if (canceled || filePaths.length === 0) {
      return { ok: false, bookId: null }
    }

    const sourcePath = filePaths[0]
    const progress = createProgressReporter(
      event.sender,
      randomUUID(),
      path.basename(sourcePath),
    )
    // P3: phản hồi ngay khi dialog vừa đóng, trước cả khi chạm vào đĩa.
    progress.report('copy', 0, 0, true)

    let bytesTotal = 0
    try {
      assertSupportedExtension(sourcePath)
      bytesTotal = await fileSizeOrZero(sourcePath)
      progress.report('copy', 0, bytesTotal, true)

      // Copy + băm trong một lượt đọc; dedup kiểm ngay sau đó, trước khi ghi DB.
      const copied = await copyIntoBooksSandbox(sourcePath, {
        onProgress: (bytesDone) => progress.report('copy', bytesDone, bytesTotal),
      })

      progress.report('dedup', copied.fileSizeBytes, copied.fileSizeBytes, true)
      try {
        const conflict = await rejectIfDuplicate(copied)
        if (conflict) return conflict
      } catch (err) {
        // `findBySha256` ném (SQLITE_BUSY, DB hỏng…) sau khi đã copy: nếu không
        // dọn ở đây thì thư mục sandbox nằm lại vĩnh viễn, không hàng DB nào trỏ tới.
        await removeSandboxBookDir(copied.destPath)
        throw err
      }

      return await finishImportAfterCopy(copied, {}, progress)
    } catch (err) {
      if (err instanceof UnsupportedFormatError) {
        return unsupportedResult(err)
      }
      return {
        ok: false,
        bookId: null,
        errorCode: 'copy_failed',
        errorMessage: 'Could not copy file into the library sandbox.',
      }
    } finally {
      progress.report('done', bytesTotal, bytesTotal, true)
    }
  })

  ipcMain.removeHandler(ImportChannels.fromUrl)
  ipcMain.handle(ImportChannels.fromUrl, async (event, url: unknown): Promise<ImportResult> => {
    if (typeof url !== 'string' || !url.trim()) {
      return {
        ok: false,
        bookId: null,
        errorCode: 'scheme',
        errorMessage: 'URL is required.',
      }
    }

    const trimmed = url.trim()
    let tempPath: string | undefined
    let bytesTotal = 0

    const fileNameFromUrl = (): string => {
      try {
        const base = path.basename(new URL(trimmed).pathname)
        // Giải mã percent-encoding, nếu không tên hiển thị sẽ nhảy từ
        // "Sách hay.epub" thành "S%C3%A1ch%20hay.epub" khi event đầu tiên tới.
        return (base ? decodeURIComponent(base) : '') || 'download'
      } catch {
        return 'download'
      }
    }
    const progress = createProgressReporter(
      event.sender,
      randomUUID(),
      fileNameFromUrl(),
    )
    // P3: báo "đang tải" ngay, tổng chưa biết (bytesTotal = 0).
    progress.report('download', 0, 0, true)

    try {
      assertSupportedUrlPathExtension(trimmed)
      const fetched = await httpUrlFetcher.fetch(trimmed)
      tempPath = fetched.tempPath
      assertSupportedExtension(tempPath)

      bytesTotal = await fileSizeOrZero(tempPath)
      progress.report('copy', 0, bytesTotal, true)
      const copied = await copyIntoBooksSandbox(tempPath, {
        onProgress: (bytesDone) => progress.report('copy', bytesDone, bytesTotal),
      })

      progress.report('dedup', copied.fileSizeBytes, copied.fileSizeBytes, true)
      try {
        const conflict = await rejectIfDuplicate(copied)
        if (conflict) return conflict
      } catch (err) {
        await removeSandboxBookDir(copied.destPath)
        throw err
      }

      return await finishImportAfterCopy(copied, { sourceUrl: trimmed }, progress)
    } catch (err) {
      if (err instanceof UnsupportedFormatError) {
        return unsupportedResult(err)
      }
      if (err instanceof UrlFetchError) {
        return {
          ok: false,
          bookId: null,
          errorCode: err.code,
          errorMessage: err.message,
        }
      }
      return {
        ok: false,
        bookId: null,
        errorCode: 'copy_failed',
        errorMessage: 'Could not save downloaded file.',
      }
    } finally {
      progress.report('done', bytesTotal, bytesTotal, true)
      // T2.10: always drop download temp (success copy, duplicate, or error).
      if (tempPath) {
        await fsp.rm(tempPath, { force: true }).catch(() => {})
      }
    }
  })
}
