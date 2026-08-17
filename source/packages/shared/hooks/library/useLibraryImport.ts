import { useCallback, useEffect, useRef, useState } from 'react'
import type {
  ImportClientResult,
  ImportProgressPhase,
  ImportProgressUpdate,
  ImportToastVariant,
} from '../../models/import-client.js'

type ProgressState = {
  status: string
  filename?: string
  /** 0–100 khi biết tổng số byte; `undefined` → thanh vô định. */
  percent?: number
} | null

/** Nhãn hiển thị cho từng pha (giữ nguyên chuỗi UI tiếng Anh của app). */
const PHASE_STATUS: Record<ImportProgressPhase, string> = {
  download: 'Downloading…',
  copy: 'Copying…',
  dedup: 'Checking library…',
  metadata: 'Reading metadata…',
  persist: 'Saving…',
  done: 'Finishing…',
}

/**
 * Chỉ hai pha này có tiến độ theo byte thật. Các pha sau (`dedup`/`metadata`/`persist`)
 * main báo `bytesDone = bytesTotal` để đánh dấu phần byte đã xong, nên nếu tính phần
 * trăm cho chúng thì thanh đứng im ở 100% trong khi máy vẫn đang làm — trông như treo.
 * Để `undefined` cho chúng lùi về thanh vô định: vẫn có chuyển động, không hứa sai.
 */
const BYTE_PHASES: ReadonlySet<ImportProgressPhase> = new Set<ImportProgressPhase>([
  'download',
  'copy',
])

function percentOf(
  phase: ImportProgressPhase,
  bytesDone: number,
  bytesTotal: number,
): number | undefined {
  if (!BYTE_PHASES.has(phase)) return undefined
  if (bytesTotal <= 0) return undefined
  return Math.max(0, Math.min(100, Math.round((bytesDone / bytesTotal) * 100)))
}

type ToastState = {
  message: string
  variant: ImportToastVariant
} | null

type ConflictState = {
  bookId: string
  message?: string
} | null

export type LibraryImportClient = {
  fromFile: () => Promise<ImportClientResult>
  fromUrl: (url: string) => Promise<ImportClientResult>
  /**
   * Tuỳ chọn: đăng ký nhận tiến trình từ nền tảng, trả về hàm huỷ đăng ký.
   * Nền tảng nào chưa có kênh progress thì bỏ trống → UI dùng thanh vô định.
   */
  onProgress?: (listener: (update: ImportProgressUpdate) => void) => () => void
}

export type UseLibraryImportOptions = {
  client: LibraryImportClient
  onImported: () => Promise<void>
  onOpenExisting: (bookId: string) => void
}

function filenameFromUrl(url: string): string | undefined {
  try {
    const base = url.split('?')[0]?.split('#')[0] ?? url
    const name = base.split('/').pop()
    return name && name.includes('.') ? decodeURIComponent(name) : undefined
  } catch {
    return undefined
  }
}

/**
 * Import UX state machine (progress / toast / conflict / URL dialog).
 * Platform injects `client` (Electron IPC / Expo picker+download).
 */
export function useLibraryImport({
  client,
  onImported,
  onOpenExisting,
}: UseLibraryImportOptions) {
  const [toast, setToast] = useState<ToastState>(null)
  const [progress, setProgress] = useState<ProgressState>(null)
  const [urlDialogOpen, setUrlDialogOpen] = useState(false)
  const [conflict, setConflict] = useState<ConflictState>(null)

  const clearToast = useCallback(() => setToast(null), [])

  // Lần import đang chạy: dùng để bỏ qua event của lần import cũ (QĐ-3).
  const importingRef = useRef(false)
  const activeImportIdRef = useRef<string | null>(null)

  const subscribe = client.onProgress
  useEffect(() => {
    if (!subscribe) return undefined

    return subscribe((update) => {
      if (!importingRef.current) return

      // `done` của lần import CŨ có thể tới sau khi lần mới đã bắt đầu. Phải bỏ
      // qua trước khi chốt id, nếu không nó sẽ khoá ref vào id cũ và mọi event
      // của lần mới bị lọc mất → thanh tiến trình đứng im.
      if (update.phase === 'done') return

      if (activeImportIdRef.current === null) {
        activeImportIdRef.current = update.importId
      } else if (activeImportIdRef.current !== update.importId) {
        return // event của lần import trước — bỏ qua, không cập nhật nhầm UI
      }

      setProgress({
        status: PHASE_STATUS[update.phase],
        filename: update.fileName || undefined,
        percent: percentOf(update.phase, update.bytesDone, update.bytesTotal),
      })
    })
  }, [subscribe])

  /**
   * `deferUntilFirstEvent`: đánh dấu đang import nhưng **chưa** dựng overlay, chờ sự
   * kiện progress đầu tiên. Dùng cho luồng chọn file: nền tảng mở hộp chọn file trước,
   * nếu dựng overlay ngay thì người dùng phải nhìn thanh tiến trình vô định chạy suốt
   * lúc đang duyệt thư mục — và nó vẫn chạy kể cả khi họ bấm huỷ.
   *
   * An toàn vì main phát sự kiện pha đầu ngay khi hộp chọn file đóng, trước cả khi
   * chạm vào đĩa. Nền tảng nào chưa có kênh progress thì vẫn dựng overlay ngay.
   */
  function beginImport(
    initial: ProgressState,
    options: { deferUntilFirstEvent?: boolean } = {},
  ) {
    importingRef.current = true
    activeImportIdRef.current = null
    setProgress(options.deferUntilFirstEvent && subscribe ? null : initial)
  }

  function endImport() {
    importingRef.current = false
    activeImportIdRef.current = null
    setProgress(null)
  }

  function showToast(message: string, variant: ImportToastVariant = 'info') {
    setToast({ message, variant })
  }

  async function handleFromDevice() {
    beginImport({ status: 'Importing…' }, { deferUntilFirstEvent: true })
    try {
      const result = await client.fromFile()
      if (result.ok && result.bookId) {
        await onImported()
        setToast({
          message: 'Successfully imported to local library',
          variant: 'success',
        })
      } else if (result.errorCode === 'duplicate' && result.bookId) {
        setConflict({
          bookId: result.bookId,
          message: result.errorMessage,
        })
      } else if (result.errorMessage) {
        setToast({ message: result.errorMessage, variant: 'error' })
      }
      // Cancel: no errorCode / errorMessage — silent.
    } catch {
      setToast({ message: 'Could not import file.', variant: 'error' })
    } finally {
      endImport()
    }
  }

  function handleFromUrl() {
    setUrlDialogOpen(true)
  }

  async function handleUrlSubmit(url: string) {
    setUrlDialogOpen(false)
    beginImport({
      status: 'Downloading…',
      filename: filenameFromUrl(url),
    })
    try {
      const result = await client.fromUrl(url)
      if (result.ok && result.bookId) {
        await onImported()
        setToast({
          message: 'Successfully imported to local library',
          variant: 'success',
        })
      } else if (result.errorCode === 'duplicate' && result.bookId) {
        setConflict({
          bookId: result.bookId,
          message: result.errorMessage,
        })
      } else {
        setToast({
          message: result.errorMessage ?? 'Could not download from URL.',
          variant: 'error',
        })
      }
    } catch {
      setToast({ message: 'Could not start URL import.', variant: 'error' })
    } finally {
      endImport()
    }
  }

  function handleConflictDiscard() {
    setConflict(null)
  }

  function handleConflictOpenExisting() {
    const bookId = conflict?.bookId
    setConflict(null)
    if (bookId) onOpenExisting(bookId)
  }

  return {
    toast,
    clearToast,
    showToast,
    progress,
    conflict,
    urlDialogOpen,
    setUrlDialogOpen,
    handleFromDevice,
    handleFromUrl,
    handleUrlSubmit,
    handleConflictDiscard,
    handleConflictOpenExisting,
  }
}
