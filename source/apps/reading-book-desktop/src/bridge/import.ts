/** Typed wrappers for import:* IPC via window.api. */

import type { ImportProgressUpdate } from '@reading-book/shared/models'

export const importApi = {
  fromFile: () => window.api.import.fromFile(),
  fromUrl: (url: string) => window.api.import.fromUrl(url),
  /** Kênh tiến trình main → renderer; trả về hàm huỷ đăng ký. */
  onProgress: (listener: (update: ImportProgressUpdate) => void) =>
    window.api.import.onProgress(listener),
}
