import type { EpubTocItem } from '../epub/openEpubjs'
import type { PdfOutlineItem } from './openPdfjs'

/**
 * Quy đổi outline của PDF sang đúng hình dạng mục lục mà `TocSidebar` đã dùng.
 *
 * Cố ý **không** thêm kiểu mục lục riêng cho PDF: sidebar, ô tìm kiếm trong mục lục
 * và phần đánh dấu mục đang đọc đều đã chạy trên `EpubTocItem`. Chỉ cần `href` mang
 * được số trang là dùng lại được toàn bộ, khỏi rẽ nhánh trong Presentation.
 *
 * (Tên `EpubTocItem` giờ hơi hẹp so với vai trò của nó — đổi tên là việc dọn riêng,
 * ghi ở `PDF-TOCNAME1`.)
 */

/** Tiền tố của `href` giả cho mục lục PDF. */
export const PDF_TOC_HREF_PREFIX = 'pdf-page:'

export function pdfOutlineToTocItems(items: readonly PdfOutlineItem[]): EpubTocItem[] {
  return items.map((item) => ({
    id: item.id,
    label: item.label,
    // Mục không phân giải được đích vẫn hiện, chỉ là bấm vào không nhảy đi đâu.
    href: item.page ? `${PDF_TOC_HREF_PREFIX}${item.page}` : '',
    level: item.depth,
    children: [],
  }))
}

/** Số trang gói trong `href` giả; không phải mục lục PDF thì trả `undefined`. */
export function pdfTocHrefPage(href: string | undefined): number | undefined {
  if (!href?.startsWith(PDF_TOC_HREF_PREFIX)) return undefined
  const page = Number(href.slice(PDF_TOC_HREF_PREFIX.length))
  return Number.isFinite(page) && page >= 1 ? page : undefined
}
