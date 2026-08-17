// PHẢI đứng trước import pdf.js: module được nạp theo đúng thứ tự import, và pdf.js
// cần `Map.prototype.getOrInsertComputed` mà Chromium 142 chưa có. Xem file shim.
import './pdfjs-map-upsert-shim'
import {
  GlobalWorkerOptions,
  getDocument,
  TextLayer,
  type PDFDocumentProxy,
} from 'pdfjs-dist'
// Vite bundle worker thành asset cục bộ. KHÔNG dùng CDN: renderer chạy với
// `contextIsolation` + `sandbox`, và app phải mở được sách khi offline.
// Qua `pdf-worker-entry` chứ không trỏ thẳng vào file worker của pdf.js: worker có
// global scope riêng nên phải độn `Map.prototype.getOrInsert*` lại một lần nữa ở đó.
import PdfjsWorker from './pdf-worker-entry?worker'

/**
 * Cầu nối pdf.js — chỗ duy nhất trong app biết tới `pdfjs-dist`.
 *
 * Giữ đúng ranh giới Ports & Adapters: `PdfRenderer` chỉ nói chuyện qua các hàm ở
 * đây, nên đổi engine PDF sau này không phải sửa tầng Presentation. `TextLayer` cũng
 * đi qua đây (thay vì import thẳng ở `PdfRenderer`) để chỉ có MỘT chỗ quyết định
 * dùng bản legacy hay bản thường.
 */

/**
 * pdf.js dùng MỘT worker port dùng chung cho cả tiến trình. Huỷ tài liệu không
 * đóng port, nên tạo một lần rồi tái dùng — mở sách thứ hai không phải dựng worker mới.
 */
let sharedWorker: Worker | null = null

function ensureWorker(): void {
  if (sharedWorker) return
  sharedWorker = new PdfjsWorker()
  GlobalWorkerOptions.workerPort = sharedWorker
}

export type PdfPageSize = {
  /** Kích thước ở scale 1.0, đã áp xoay trang (`/Rotate`). */
  width: number
  height: number
}

/**
 * Mở tài liệu PDF từ bytes đã lấy qua `library:openBookContent`.
 *
 * Truyền **bản sao** buffer: pdf.js chuyển quyền sở hữu `data` sang worker
 * (transfer) làm buffer gốc bị detach. `bookBytes` của Reader được dùng lại mỗi lần
 * remount, nên nếu đưa thẳng vào thì lần mở thứ hai sẽ nhận buffer rỗng.
 */
export async function openPdfDocument(data: ArrayBuffer): Promise<PDFDocumentProxy> {
  ensureWorker()
  const task = getDocument({ data: data.slice(0) })
  return await task.promise
}

/**
 * Đóng tài liệu và nhả bộ nhớ phía worker.
 *
 * pdf.js v6 để vòng đời ở `loadingTask`, không phải trên chính document proxy.
 * Nuốt lỗi: đây luôn là đường dọn dẹp (unmount / đổi sách), báo lỗi ở đây vô nghĩa.
 */
export async function closePdfDocument(doc: PDFDocumentProxy): Promise<void> {
  try {
    await doc.loadingTask.destroy()
  } catch {
    // Tài liệu có thể đã bị huỷ trước đó — không sao.
  }
}

/** Kích thước trang ở scale 1.0 — dùng để dựng khung giữ chỗ trước khi vẽ. */
export async function readPageSize(
  doc: PDFDocumentProxy,
  pageNumber: number,
): Promise<PdfPageSize> {
  const page = await doc.getPage(pageNumber)
  const viewport = page.getViewport({ scale: 1 })
  return { width: viewport.width, height: viewport.height }
}

/**
 * Đọc kích thước **mọi** trang theo lô, gọi `onBatch` sau mỗi lô.
 *
 * Cần vì khung giữ chỗ ban đầu lấy theo trang 1; tài liệu có trang ngang xen trang dọc
 * sẽ bị xê thanh cuộn khi trang thật được vẽ. Chạy nền theo lô nhỏ thay vì `Promise.all`
 * toàn bộ: file 500 trang không đẩy 500 yêu cầu xuống worker cùng lúc, và người dùng
 * thấy trang đầu ngay thay vì chờ đo xong hết.
 */
export async function readAllPageSizes(
  doc: PDFDocumentProxy,
  onBatch: (sizes: ReadonlyMap<number, PdfPageSize>) => void,
  options: { batchSize?: number; shouldStop?: () => boolean } = {},
): Promise<void> {
  const { batchSize = 16, shouldStop } = options
  const total = doc.numPages

  for (let start = 1; start <= total; start += batchSize) {
    if (shouldStop?.()) return
    const end = Math.min(start + batchSize - 1, total)
    const numbers: number[] = []
    for (let n = start; n <= end; n += 1) numbers.push(n)

    const sizes = new Map<number, PdfPageSize>()
    await Promise.all(
      numbers.map(async (pageNumber) => {
        try {
          sizes.set(pageNumber, await readPageSize(doc, pageNumber))
        } catch {
          // Trang hỏng thì giữ kích thước mặc định — không chặn cả tài liệu.
        }
      }),
    )
    if (shouldStop?.()) return
    onBatch(sizes)
  }
}

export type PdfOutlineItem = {
  id: string
  label: string
  /** 1-based; `undefined` khi không phân giải được đích. */
  page?: number
  depth: number
}

/**
 * Mục lục có sẵn trong PDF → danh sách phẳng kèm số trang.
 *
 * Đích trong PDF là tham chiếu đối tượng, phải qua `getDestination` +
 * `getPageIndex` mới ra số trang. Mục nào không phân giải được thì vẫn giữ lại
 * (hiện tiêu đề, bấm không nhảy) — mất một dòng mục lục tệ hơn là mất cả cây.
 */
export async function readPdfOutline(
  doc: PDFDocumentProxy,
): Promise<PdfOutlineItem[]> {
  type RawOutline = {
    title: string
    dest: string | unknown[] | null
    items?: RawOutline[]
  }

  let raw: RawOutline[] | null = null
  try {
    raw = (await doc.getOutline()) as RawOutline[] | null
  } catch {
    return []
  }
  if (!raw || raw.length === 0) return []

  const flat: PdfOutlineItem[] = []

  async function resolvePage(dest: RawOutline['dest']): Promise<number | undefined> {
    try {
      const explicit = typeof dest === 'string' ? await doc.getDestination(dest) : dest
      const ref = Array.isArray(explicit) ? explicit[0] : null
      if (!ref || typeof ref !== 'object') return undefined
      const index = await doc.getPageIndex(ref as Parameters<typeof doc.getPageIndex>[0])
      return index + 1
    } catch {
      return undefined
    }
  }

  async function walk(items: RawOutline[], depth: number): Promise<void> {
    for (const item of items) {
      const page = await resolvePage(item.dest)
      flat.push({
        id: `pdf-outline-${flat.length}`,
        label: item.title?.trim() || 'Untitled',
        page,
        depth,
      })
      if (item.items?.length) await walk(item.items, depth + 1)
    }
  }

  await walk(raw, 0)
  return flat
}

export { TextLayer }
export type { PDFDocumentProxy }
