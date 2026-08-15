import type {
  DocumentFormat,
  DocumentImporter,
  ImportResult,
  PrecomputedFileDigest,
} from '@reading-book/domain'
import path from 'node:path'
import { resolveFormatFromExtension } from '@reading-book/config'
import { hashFile } from '../files/file-hash'
import { titleFromFilename } from '../files/metadata-filename'

export interface MetadataExtras {
  title?: string
  authorNames?: string[]
  coverPath?: string
  description?: string
  genreNames?: string[]
  pageCount?: number
  /** SHA-256 đã tính sẵn lúc copy vào sandbox — có thì không băm lại (P1). */
  sha256?: string
  /** Kích thước file đã biết lúc copy vào sandbox. */
  fileSizeBytes?: number
}

const SHA256_HEX = /^[0-9a-f]{64}$/i

/** Digest tính sẵn chỉ được dùng khi cả hai trường đều hợp lệ. */
function usablePrecomputedDigest(
  extras: MetadataExtras,
): PrecomputedFileDigest | null {
  const sha256 = extras.sha256?.trim()
  const fileSizeBytes = extras.fileSizeBytes
  if (!sha256 || !SHA256_HEX.test(sha256)) return null
  if (fileSizeBytes == null || !Number.isFinite(fileSizeBytes) || fileSizeBytes < 0) {
    return null
  }
  return { sha256: sha256.toLowerCase(), fileSizeBytes }
}

/**
 * Build domain ImportResult for a sandboxed file (hash + format + title fallback).
 * Used by T2.9 stub importers and as the final step after EPUB OPF extract.
 *
 * Nếu `extras` mang sẵn `sha256` + `fileSizeBytes` hợp lệ thì **không đọc lại file** —
 * đây là điều kiện để cả lần import chỉ đi qua dữ liệu đúng một lượt (P1).
 */
export async function buildImportResult(
  filePath: string,
  format: DocumentFormat,
  extras: MetadataExtras = {},
): Promise<ImportResult> {
  const precomputed = usablePrecomputedDigest(extras)
  const { sha256, fileSizeBytes } = precomputed ?? (await hashFile(filePath))
  const title = extras.title?.trim() || titleFromFilename(filePath)
  const authorNames = extras.authorNames
    ?.map((n) => n.trim())
    .filter((n) => n.length > 0)
  const description = extras.description?.trim() || undefined
  const genreNames = [
    ...new Set(
      (extras.genreNames ?? [])
        .map((n) => n.trim())
        .filter((n) => n.length > 0),
    ),
  ]
  const pageCount =
    extras.pageCount != null && extras.pageCount > 0
      ? Math.floor(extras.pageCount)
      : undefined

  const result: ImportResult = {
    title,
    format,
    filePath,
    sha256,
    fileSizeBytes,
  }

  if (authorNames && authorNames.length > 0) {
    result.authorNames = authorNames
  }
  if (extras.coverPath) {
    result.coverPath = extras.coverPath
  }
  if (description) result.description = description
  if (genreNames.length > 0) result.genreNames = genreNames
  if (pageCount != null) result.pageCount = pageCount

  return result
}

/** Filename-only DocumentImporter stub (T2.9); deeper metadata / render → G6. */
export function createFilenameFallbackImporter(format: DocumentFormat): DocumentImporter {
  return {
    canHandle(filePath: string): boolean {
      const ext = path.extname(path.basename(filePath)).toLowerCase()
      return resolveFormatFromExtension(ext) === format
    },
    async import(
      filePath: string,
      digest?: PrecomputedFileDigest,
    ): Promise<ImportResult> {
      return buildImportResult(filePath, format, { ...digest })
    },
  }
}
