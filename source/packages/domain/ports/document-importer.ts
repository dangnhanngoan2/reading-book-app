import type { DocumentFormat } from '../models/document-format.js';

/**
 * Result of a successful local-file import (enough metadata to create a Book).
 * Binary file is already in sandbox; Domain does not perform I/O.
 */
export interface ImportResult {
  title: string;
  format: DocumentFormat;
  /** Absolute path inside the app sandbox after copy. */
  filePath: string;
  sha256: string;
  fileSizeBytes?: number;
  coverPath?: string;
  authorNames?: string[];
  /** Short description / blurb when extractable. */
  description?: string;
  /** Genre / subject names (linked via book_genres). */
  genreNames?: string[];
  /** Page or spine-section count when known. */
  pageCount?: number;
  /** Original source path before sandbox copy (optional). */
  sourcePath?: string;
}

/**
 * Digest đã được tầng hạ tầng tính sẵn trong lúc copy vào sandbox.
 *
 * Cho phép adapter bỏ qua bước băm lại file, giữ đúng **một lượt đọc toàn bộ file**
 * cho mỗi lần import (ngân sách hiệu năng P1). Domain chỉ khai báo hình dạng dữ liệu,
 * không thực hiện I/O.
 */
export interface PrecomputedFileDigest {
  sha256: string;
  fileSizeBytes: number;
}

/**
 * Import a local document into the sandbox and extract metadata (SDS §2.6).
 * Adapters: Epub / Pdf / Txt / Md Importers.
 *
 * `digest` là tuỳ chọn: khi caller đã băm file lúc copy thì truyền vào để adapter
 * không đọc lại file lần nữa; khi thiếu, adapter tự băm (tương thích ngược).
 */
export interface DocumentImporter {
  canHandle(path: string): boolean;
  import(path: string, digest?: PrecomputedFileDigest): Promise<ImportResult>;
}
