import type {
  HighlightHandleRect,
  PdfFractionRect,
  PdfPendingSelection,
} from '@reading-book/shared/models'

/**
 * Đọc vùng chữ người dùng bôi đen trên lớp text của PDF.
 *
 * Lớp text là các `<span>` trong suốt phủ đúng vị trí chữ, nên `window.getSelection()`
 * hoạt động như trên HTML thường. Việc ở đây là quy toạ độ màn hình về **tỉ lệ 0..1
 * của khổ trang** để highlight bám đúng chỗ ở mọi mức zoom và mọi cỡ cửa sổ.
 */

/** Bỏ rect quá mỏng: `getClientRects()` hay trả vài mảnh rỗng ở đầu/cuối vùng chọn. */
const MIN_RECT_PX = 0.5

function pageElementOf(node: Node | null): HTMLElement | null {
  const element =
    node?.nodeType === Node.ELEMENT_NODE
      ? (node as Element)
      : (node?.parentElement ?? null)
  return element?.closest<HTMLElement>('[data-page]') ?? null
}

function toHandleRect(bounds: DOMRect): HighlightHandleRect {
  return {
    top: bounds.top,
    left: bounds.left,
    width: bounds.width,
    height: bounds.height,
    start: { top: bounds.top, left: bounds.left, lineHeight: bounds.height },
    end: {
      top: bounds.top,
      left: bounds.left + bounds.width,
      lineHeight: bounds.height,
    },
  }
}

/** Mọi khung trang đang có trong DOM, kèm hình bao — dùng để gán rect về đúng trang. */
function visiblePageBounds(
  root: HTMLElement,
): { page: number; element: HTMLElement; bounds: DOMRect }[] {
  const out: { page: number; element: HTMLElement; bounds: DOMRect }[] = []
  for (const element of root.querySelectorAll<HTMLElement>('[data-page]')) {
    const page = Number(element.getAttribute('data-page'))
    if (!Number.isFinite(page) || page < 1) continue
    const bounds = element.getBoundingClientRect()
    if (bounds.width <= 0 || bounds.height <= 0) continue
    out.push({ page: Math.floor(page), element, bounds })
  }
  return out
}

/**
 * Đọc vùng bôi đen, **tách theo trang**.
 *
 * Kéo chọn qua ranh giới hai trang là chuyện bình thường khi cuộn liên tục. Một
 * `PdfPendingSelection` chỉ neo được vào một trang (toạ độ là tỉ lệ của *khổ trang*),
 * nên trả về một mục cho mỗi trang có chữ được chọn — caller quyết định tạo mấy
 * highlight. Thứ tự theo số trang tăng dần.
 */
export function readPdfSelectionByPage(): PdfPendingSelection[] {
  const selection = window.getSelection()
  if (!selection || selection.isCollapsed || selection.rangeCount === 0) return []

  const selectedText = selection.toString().trim()
  if (!selectedText) return []

  const range = selection.getRangeAt(0)
  const anchorPage = pageElementOf(range.startContainer)
  // Không tìm được cả trang bắt đầu thì vùng chọn không nằm trên PDF.
  if (!anchorPage) return []

  const root = anchorPage.closest<HTMLElement>('[data-pdf-scroll-root]') ?? anchorPage
  const pages = visiblePageBounds(root)
  if (pages.length === 0) return []

  const byPage = new Map<number, { rects: PdfFractionRect[]; bounds: DOMRect }>()

  for (const clientRect of range.getClientRects()) {
    if (clientRect.width < MIN_RECT_PX || clientRect.height < MIN_RECT_PX) continue

    // Gán rect cho trang chứa TÂM của nó — mép trang chồng nhau vài px thì vẫn rõ ràng.
    const centerY = clientRect.top + clientRect.height / 2
    const owner = pages.find(
      (p) => centerY >= p.bounds.top && centerY <= p.bounds.bottom,
    )
    if (!owner) continue

    const entry = byPage.get(owner.page) ?? { rects: [], bounds: owner.bounds }
    entry.rects.push({
      x: (clientRect.left - owner.bounds.left) / owner.bounds.width,
      y: (clientRect.top - owner.bounds.top) / owner.bounds.height,
      width: clientRect.width / owner.bounds.width,
      height: clientRect.height / owner.bounds.height,
    })
    byPage.set(owner.page, entry)
  }

  const handleRect = toHandleRect(range.getBoundingClientRect())

  return [...byPage.entries()]
    .sort(([a], [b]) => a - b)
    .map(([page, entry]) => ({
      source: 'pdf' as const,
      page,
      rects: entry.rects,
      // Văn bản đầy đủ giữ nguyên ở mọi mảnh: danh sách ghi chú hiển thị được ngay,
      // và người dùng copy từ bất kỳ mảnh nào cũng ra trọn đoạn đã chọn.
      selectedText,
      rect: handleRect,
      chapterIndex: page - 1,
    }))
}

/** Mảnh trên trang đầu tiên — dùng cho menu chọn màu / neo thanh công cụ. */
export function readPdfSelection(): PdfPendingSelection | null {
  return readPdfSelectionByPage()[0] ?? null
}
