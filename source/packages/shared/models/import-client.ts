/** Stable codes for import failures (aligned with desktop ImportErrorCode). */
export type ImportErrorCode =
  | 'scheme'
  | 'timeout'
  | 'too_large'
  | 'network'
  | 'not_direct_file'
  | 'http_status'
  | 'copy_failed'
  | 'unsupported_format'
  | 'duplicate'

/** Platform-agnostic import outcome for Library import UX hook. */
export type ImportClientResult = {
  ok: boolean
  bookId: string | null
  errorCode?: ImportErrorCode
  errorMessage?: string
}

export type ImportToastVariant = 'success' | 'error' | 'info'

/** Các pha của một lần import (khớp `ImportProgressPhase` phía desktop main). */
export type ImportProgressPhase =
  | 'download'
  | 'copy'
  | 'dedup'
  | 'metadata'
  | 'persist'
  | 'done'

/**
 * Cập nhật tiến trình import, không phụ thuộc nền tảng.
 * `bytesTotal = 0` nghĩa là chưa biết tổng → UI hiển thị thanh vô định.
 */
export type ImportProgressUpdate = {
  importId: string
  phase: ImportProgressPhase
  bytesDone: number
  bytesTotal: number
  fileName: string
}
