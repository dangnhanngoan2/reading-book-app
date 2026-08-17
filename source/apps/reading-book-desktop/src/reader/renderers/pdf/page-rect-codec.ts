import { Location, PageRectLocation, Rect } from '@reading-book/domain'

/**
 * `PageRectCodec` (T6.3) — quy đổi giữa vị trí trong PDF và `Location` của domain.
 *
 * Song song với `cfi-codec.ts` của EPUB: Presentation chỉ làm việc với số trang,
 * còn dạng lưu xuống DB do chỗ này quyết định.
 */

/** Toạ độ vùng chọn, chuẩn hoá theo tỉ lệ 0..1 của khổ trang. */
export type PdfRectFraction = {
  x: number
  y: number
  width: number
  height: number
}

/**
 * Lưu rect theo **tỉ lệ** chứ không theo pixel: cùng một cuốn mở ở mức zoom khác
 * hay cửa sổ khác kích thước vẫn trỏ đúng chỗ.
 */
export function encodePdfLocation(
  page: number,
  rect?: PdfRectFraction,
): PageRectLocation {
  return new PageRectLocation(
    page,
    rect ? new Rect(rect.x, rect.y, rect.width, rect.height) : undefined,
  )
}

/** Số trang từ `Location` đã lưu; không phải vị trí PDF thì trả `undefined`. */
export function decodePdfPage(location: Location): number | undefined {
  return location instanceof PageRectLocation ? location.page : undefined
}

/**
 * Đọc `last_read_location` thô trong DB thành số trang.
 *
 * Không ném: hàng dữ liệu hỏng hoặc thuộc engine khác (CFI của EPUB) chỉ đơn giản
 * là không khôi phục được — mở lại từ trang 1 vẫn hơn là chặn cả lần mở sách.
 */
export function parsePdfResumePage(raw: string | undefined): number | undefined {
  if (!raw?.trim()) return undefined
  try {
    return decodePdfPage(Location.parse(raw))
  } catch {
    return undefined
  }
}
