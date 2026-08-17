import type { PDFDocumentProxy } from './openPdfjs'

/**
 * Tìm chữ trong PDF (TOOL-SEARCH1 cho định dạng PDF).
 *
 * Hai bước, cố ý tách:
 *  1. Dò **trang nào có chuỗi cần tìm** bằng `getTextContent()` — chạy trên dữ liệu
 *     thô ở worker, không cần trang được dựng, nên quét được cả tài liệu 500 trang.
 *  2. Sau khi nhảy tới trang đó mới **chọn đúng đoạn khớp trong lớp text**, để trình
 *     duyệt tự tô bằng màu selection sẵn có. Không tự vẽ lớp tô riêng: chọn thật thì
 *     người dùng copy được luôn, và không phải đồng bộ toạ độ khi đổi zoom.
 */

/** Bỏ dấu và hạ chữ thường: tìm "giao tiep" vẫn ra "giao tiếp". */
export function normalizeForSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
}

export type PdfFindHit = {
  /** 1-based. */
  page: number
  /** Số lần khớp trên trang đó. */
  count: number
}

function countOccurrences(haystack: string, needle: string): number {
  if (!needle) return 0
  let count = 0
  let from = 0
  for (;;) {
    const at = haystack.indexOf(needle, from)
    if (at < 0) return count
    count += 1
    from = at + needle.length
  }
}

/**
 * Quét toàn tài liệu, trả các trang có khớp theo thứ tự trang tăng dần.
 *
 * `shouldStop` để huỷ khi người dùng gõ truy vấn mới giữa chừng — quét 500 trang
 * mất vài trăm ms, bỏ dở còn hơn để kết quả cũ ghi đè kết quả mới.
 */
export async function findPagesWithText(
  doc: PDFDocumentProxy,
  query: string,
  options: { shouldStop?: () => boolean } = {},
): Promise<PdfFindHit[]> {
  const needle = normalizeForSearch(query.trim())
  if (!needle) return []

  const hits: PdfFindHit[] = []
  for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber += 1) {
    if (options.shouldStop?.()) return hits
    try {
      const page = await doc.getPage(pageNumber)
      const content = await page.getTextContent()
      const text = content.items
        .map((item) => ('str' in item ? item.str : ''))
        .join(' ')
      const count = countOccurrences(normalizeForSearch(text), needle)
      if (count > 0) hits.push({ page: pageNumber, count })
    } catch {
      // Trang hỏng thì bỏ qua, không chặn cả lần tìm.
    }
  }
  return hits
}

/** Gom mọi text node của một phần tử theo đúng thứ tự hiển thị. */
function collectTextNodes(root: Element): Text[] {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  const nodes: Text[] = []
  let node = walker.nextNode()
  while (node) {
    nodes.push(node as Text)
    node = walker.nextNode()
  }
  return nodes
}

/**
 * Chọn lần khớp đầu tiên trong lớp text của một trang đã dựng.
 *
 * Trả `false` khi chưa dựng xong hoặc không tìm thấy — caller quyết định chờ thêm.
 */
export function selectFirstMatchInPage(pageElement: Element, query: string): boolean {
  const textLayer = pageElement.querySelector('.textLayer')
  if (!textLayer || textLayer.childElementCount === 0) return false

  const needle = normalizeForSearch(query.trim())
  if (!needle) return false

  const nodes = collectTextNodes(textLayer)
  if (nodes.length === 0) return false

  // Chuẩn hoá TỪNG node rồi mới nối, để chỉ số trong chuỗi gộp ánh xạ 1–1 ngược lại
  // được sang (node, offset). Chuẩn hoá cả chuỗi một lần là sai khi NFD tách ký tự.
  const pieces = nodes.map((n) => normalizeForSearch(n.data))
  const joined = pieces.join('')
  const at = joined.indexOf(needle)
  if (at < 0) return false

  function locate(indexInJoined: number): { node: Text; offset: number } | null {
    let remaining = indexInJoined
    for (let i = 0; i < nodes.length; i += 1) {
      const length = pieces[i]?.length ?? 0
      if (remaining < length) {
        const node = nodes[i]
        if (!node) return null
        // Chuẩn hoá có thể đổi độ dài (bỏ dấu tổ hợp); kẹp lại cho an toàn.
        return { node, offset: Math.min(remaining, node.data.length) }
      }
      remaining -= length
    }
    return null
  }

  const start = locate(at)
  const end = locate(at + needle.length - 1)
  if (!start || !end) return false

  const range = document.createRange()
  range.setStart(start.node, start.offset)
  range.setEnd(end.node, Math.min(end.offset + 1, end.node.data.length))

  const selection = window.getSelection()
  if (!selection) return false
  selection.removeAllRanges()
  selection.addRange(range)
  return true
}
