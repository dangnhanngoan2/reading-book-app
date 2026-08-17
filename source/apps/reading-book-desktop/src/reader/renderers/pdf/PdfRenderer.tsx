import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
  type MutableRefObject,
} from 'react'
import type { PageRectLocation } from '@reading-book/domain'
import type {
  PdfPendingSelection,
  PdfReaderHighlight,
} from '@reading-book/shared/models'
import {
  closePdfDocument,
  openPdfDocument,
  readAllPageSizes,
  readPageSize,
  readPdfOutline,
  TextLayer,
  type PDFDocumentProxy,
  type PdfOutlineItem,
  type PdfPageSize,
} from './openPdfjs'
import { encodePdfLocation } from './page-rect-codec'
import { findPagesWithText, selectFirstMatchInPage } from './pdf-find'
import { readPdfSelection, readPdfSelectionByPage } from './pdf-selection'
import './text-layer.css'

/**
 * Bộ hiển thị PDF (T6.1) — vẽ từng trang ra `<canvas>`, cuộn liên tục.
 *
 * Vì sao không phóng bằng CSS như bề mặt khác: canvas phóng bằng `transform` sẽ mờ.
 * Ở đây đổi zoom = **vẽ lại** ở scale mới, nên chữ nét ở mọi mức phóng.
 *
 * Chỉ những trang đang trong tầm nhìn (và một trang đệm hai bên) mới được vẽ; phần
 * còn lại là khung giữ chỗ đúng kích thước, nên file 500 trang không dựng 500 canvas.
 */

/** Khoảng trắng hai bên trang, tính theo px của khung cuộn. */
const PAGE_GUTTER_PX = 24
/** Khoảng cách giữa hai trang. */
const PAGE_GAP_PX = 16
/** Số trang vẽ thêm mỗi phía ngoài vùng nhìn — cuộn nhanh đỡ thấy khung trắng. */
const RENDER_NEIGHBOURS = 1
/** Trần devicePixelRatio: màn 3x mà nhân đủ thì canvas tốn RAM vô ích. */
const MAX_DEVICE_PIXEL_RATIO = 2
/** Chờ ngừng cuộn rồi mới báo vị trí lên session — tránh ghi DB mỗi khung hình. */
const LOCATION_SETTLE_MS = 220
/** Trần chờ lớp text của trang đích dựng xong khi tìm kiếm. */
const FIND_RENDER_WAIT_MS = 1500
const FIND_POLL_MS = 60

export type PdfNavState = {
  /** 1-based, để hiện "3 / 42". */
  pageCurrent: number
  pageTotal: number
  label: string
  /** 0..1 theo số trang. */
  progress: number
}

export type PdfFindSummary = {
  /** Tổng số lần khớp trong cả tài liệu. */
  total: number
  /** Trang đầu tiên có khớp; `undefined` khi không tìm thấy. */
  firstPage?: number
}

export type PdfRendererApi = {
  goToPage: (page: number) => void
  nextPage: () => void
  previousPage: () => void
  getNavState: () => PdfNavState | null
  /** Tìm chuỗi trong cả tài liệu, nhảy tới và bôi đen lần khớp đầu tiên. */
  find: (query: string) => Promise<PdfFindSummary>
}

type PdfRendererProps = {
  data: ArrayBuffer
  /** Hệ số phóng từ thanh điều khiển ở footer (1 = 100%). */
  zoom?: number
  /** Trang khôi phục khi mở lại sách. */
  initialPage?: number
  className?: string
  onNavState?: (state: PdfNavState) => void
  onLocationChange?: (location: PageRectLocation) => void
  onCenterTap?: () => void
  /** Highlight đã lưu của cuốn này (chỉ loại `pdf`). */
  highlights?: readonly PdfReaderHighlight[]
  /** Thả chuột sau khi bôi đen — công cụ Highlight áp màu ngay. */
  onTextSelected?: (selection: PdfPendingSelection) => void
  /** Chuột phải trên vùng đã chọn → menu chọn màu / thêm ghi chú. */
  onSelectionContextMenu?: (
    selection: PdfPendingSelection,
    anchor: { x: number; y: number },
  ) => void
  /** Bấm vào một vệt highlight đã có. */
  onHighlightClick?: (id: string) => void
  /** Mục lục có sẵn trong PDF — rỗng khi tài liệu không nhúng outline. */
  onOutline?: (items: PdfOutlineItem[]) => void
  /** Tổng số trang, báo một lần khi mở xong (để điền `books.page_count`). */
  onPageCount?: (pageTotal: number) => void
  apiRef?: MutableRefObject<PdfRendererApi | null>
}

function clampPage(page: number, total: number): number {
  if (!Number.isFinite(page)) return 1
  return Math.min(Math.max(Math.round(page), 1), Math.max(total, 1))
}

/**
 * Một trang. Tách thành component riêng để mỗi trang tự quản vòng đời render task
 * của nó — đổi zoom hay cuộn qua thì huỷ đúng task của trang đó, không đụng trang khác.
 */
function PdfPageCanvas({
  doc,
  pageNumber,
  scale,
  onMeasured,
}: {
  doc: PDFDocumentProxy
  pageNumber: number
  scale: number
  onMeasured: (pageNumber: number, size: PdfPageSize) => void
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const textLayerRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined

    let cancelled = false
    let cancelRender: (() => void) | null = null
    let cancelText: (() => void) | null = null

    void (async () => {
      try {
        const page = await doc.getPage(pageNumber)
        if (cancelled) return

        const cssViewport = page.getViewport({ scale })
        onMeasured(pageNumber, {
          width: cssViewport.width / scale,
          height: cssViewport.height / scale,
        })

        // Vẽ ở độ phân giải thiết bị rồi thu về kích thước CSS → nét trên màn Retina.
        const dpr = Math.min(window.devicePixelRatio || 1, MAX_DEVICE_PIXEL_RATIO)
        const deviceViewport = page.getViewport({ scale: scale * dpr })

        canvas.width = Math.floor(deviceViewport.width)
        canvas.height = Math.floor(deviceViewport.height)
        canvas.style.width = `${Math.floor(cssViewport.width)}px`
        canvas.style.height = `${Math.floor(cssViewport.height)}px`

        const context = canvas.getContext('2d')
        if (!context || cancelled) return

        const task = page.render({
          canvas,
          canvasContext: context,
          viewport: deviceViewport,
        })
        cancelRender = () => task.cancel()
        await task.promise
        if (cancelled) return

        // Lớp text: các <span> trong suốt đặt đúng vị trí chữ thật, nhờ đó bôi đen
        // / copy / tìm kiếm hoạt động trên ảnh canvas. Dựng SAU khi vẽ xong để
        // không tranh CPU với lần vẽ đầu.
        const textContainer = textLayerRef.current
        if (!textContainer) return
        textContainer.replaceChildren()
        const textLayer = new TextLayer({
          textContentSource: page.streamTextContent(),
          container: textContainer,
          viewport: cssViewport,
        })
        cancelText = () => textLayer.cancel()
        await textLayer.render()
      } catch (err) {
        // Huỷ render (`RenderingCancelledException`) là đường đi bình thường khi
        // người dùng cuộn nhanh hoặc đổi zoom — không phải lỗi, không báo gì.
        // Mọi lỗi KHÁC thì phải nói ra: nuốt sạch thì trang hỏng trông y hệt trang
        // chưa vẽ xong (khung trắng), và không còn đường nào biết engine đã gãy.
        const name = (err as { name?: string } | null)?.name
        if (name !== 'RenderingCancelledException' && name !== 'AbortException') {
          console.error(`[PdfRenderer] không vẽ được trang ${pageNumber}:`, err)
        }
      }
    })()

    return () => {
      cancelled = true
      cancelRender?.()
      cancelText?.()
    }
  }, [doc, pageNumber, scale, onMeasured])

  return (
    <>
      <canvas ref={canvasRef} className="block bg-white shadow-lg" />
      <div ref={textLayerRef} className="textLayer" />
    </>
  )
}

export function PdfRenderer({
  data,
  zoom = 1,
  initialPage,
  className,
  highlights,
  onNavState,
  onLocationChange,
  onCenterTap,
  onTextSelected,
  onSelectionContextMenu,
  onHighlightClick,
  onOutline,
  onPageCount,
  apiRef,
}: PdfRendererProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const pageElementsRef = useRef(new Map<number, HTMLDivElement>())
  const pageSizesRef = useRef(new Map<number, PdfPageSize>())

  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [baseSize, setBaseSize] = useState<PdfPageSize | null>(null)
  const [containerWidth, setContainerWidth] = useState(0)
  const [currentPage, setCurrentPage] = useState(1)
  const [visiblePages, setVisiblePages] = useState<readonly number[]>([1])
  /** Bump khi đo được kích thước thật của một trang để khung giữ chỗ cập nhật theo. */
  const [sizeRevision, setSizeRevision] = useState(0)
  const [outline, setOutline] = useState<PdfOutlineItem[]>([])

  const pageTotal = doc?.numPages ?? 0

  // ——— Mở tài liệu ———
  useEffect(() => {
    let cancelled = false
    let opened: PDFDocumentProxy | null = null

    setStatus('loading')
    setDoc(null)
    setBaseSize(null)
    pageSizesRef.current = new Map()
    pageElementsRef.current = new Map()

    void (async () => {
      try {
        const next = await openPdfDocument(data)
        if (cancelled) {
          void closePdfDocument(next)
          return
        }
        opened = next
        const first = await readPageSize(next, 1)
        if (cancelled) return
        pageSizesRef.current.set(1, first)
        setBaseSize(first)
        setDoc(next)
        setStatus('ready')

        // Đo nốt các trang còn lại ở nền: trang đầu đã hiện rồi, việc này chỉ để
        // khung giữ chỗ của tài liệu trộn khổ ngang/dọc khỏi xê khi cuộn tới.
        void readAllPageSizes(
          next,
          (sizes) => {
            for (const [pageNumber, size] of sizes) {
              pageSizesRef.current.set(pageNumber, size)
            }
            setSizeRevision((n) => n + 1)
          },
          { shouldStop: () => cancelled },
        )

        void readPdfOutline(next).then((items) => {
          if (!cancelled) setOutline(items)
        })
      } catch {
        if (!cancelled) setStatus('error')
      }
    })()

    return () => {
      cancelled = true
      if (opened) void closePdfDocument(opened)
    }
  }, [data])

  // ——— Bề rộng khung cuộn (để canh vừa chiều ngang) ———
  useLayoutEffect(() => {
    const element = scrollRef.current
    if (!element) return undefined
    const observer = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width ?? 0
      setContainerWidth(width)
    })
    observer.observe(element)
    setContainerWidth(element.clientWidth)
    return () => observer.disconnect()
  }, [])

  const scale = useMemo(() => {
    if (!baseSize || containerWidth <= 0) return zoom
    const usable = Math.max(containerWidth - PAGE_GUTTER_PX * 2, 120)
    return Math.max((usable / baseSize.width) * zoom, 0.1)
  }, [baseSize, containerWidth, zoom])

  const sizeOf = useCallback(
    (pageNumber: number): PdfPageSize | null =>
      pageSizesRef.current.get(pageNumber) ?? baseSize,
    [baseSize],
  )

  const handleMeasured = useCallback((pageNumber: number, size: PdfPageSize) => {
    const known = pageSizesRef.current.get(pageNumber)
    if (
      known &&
      Math.abs(known.width - size.width) < 0.5 &&
      Math.abs(known.height - size.height) < 0.5
    ) {
      return
    }
    pageSizesRef.current.set(pageNumber, size)
    setSizeRevision((n) => n + 1)
  }, [])

  // ——— Trang nào đang trong tầm nhìn ———
  useEffect(() => {
    const root = scrollRef.current
    if (!root || status !== 'ready' || pageTotal === 0) return undefined

    const seen = new Set<number>()
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const raw = entry.target.getAttribute('data-page')
          const pageNumber = raw ? Number(raw) : Number.NaN
          if (!Number.isFinite(pageNumber)) continue
          if (entry.isIntersecting) seen.add(pageNumber)
          else seen.delete(pageNumber)
        }
        const sorted = [...seen].sort((a, b) => a - b)
        setVisiblePages(sorted.length > 0 ? sorted : [1])
        if (sorted.length > 0) {
          // Trang "đang đọc" = trang đầu tiên còn nhìn thấy. Ổn định hơn cách lấy
          // trang gần tâm nhất: cuộn qua ranh giới không bị nhảy qua nhảy lại.
          setCurrentPage(sorted[0] ?? 1)
        }
      },
      // KHÔNG dùng `rootMargin`: nó phình vùng quan sát ra ngoài khung nhìn, nên trang
      // vừa cuộn qua vẫn bị tính là "còn nhìn thấy" → `pageCurrent` chậm đúng một trang,
      // và `nextPage()` (= `goToPage(pageCurrent + 1)`) trỏ về chính chỗ đang đứng: bấm
      // `>` lần thứ hai trở đi không nhúc nhích. Việc vẽ trước đã có `RENDER_NEIGHBOURS`
      // lo, không cần lấn thêm ở đây.
      { root, threshold: 0.01 },
    )

    for (const element of pageElementsRef.current.values()) {
      observer.observe(element)
    }
    return () => observer.disconnect()
  }, [status, pageTotal, sizeRevision])

  const renderablePages = useMemo(() => {
    if (visiblePages.length === 0) return new Set<number>([1])
    const first = visiblePages[0] ?? 1
    const last = visiblePages[visiblePages.length - 1] ?? first
    const from = Math.max(first - RENDER_NEIGHBOURS, 1)
    const to = Math.min(last + RENDER_NEIGHBOURS, Math.max(pageTotal, 1))
    const set = new Set<number>()
    for (let page = from; page <= to; page += 1) set.add(page)
    return set
  }, [visiblePages, pageTotal])

  const scrollToPage = useCallback(
    (page: number) => {
      const root = scrollRef.current
      if (!root || pageTotal === 0) return
      const target = pageElementsRef.current.get(clampPage(page, pageTotal))
      if (!target) return
      root.scrollTop = target.offsetTop - PAGE_GAP_PX
    },
    [pageTotal],
  )

  // ——— Khôi phục trang đang đọc dở ———
  const restoredRef = useRef(false)
  useEffect(() => {
    restoredRef.current = false
  }, [data])
  useEffect(() => {
    if (restoredRef.current || status !== 'ready' || pageTotal === 0) return
    if (!initialPage || initialPage <= 1) {
      restoredRef.current = true
      return
    }
    // Chờ khung giữ chỗ có mặt trong DOM rồi mới cuộn.
    const id = window.requestAnimationFrame(() => {
      scrollToPage(initialPage)
      restoredRef.current = true
    })
    return () => window.cancelAnimationFrame(id)
  }, [initialPage, pageTotal, scrollToPage, status])

  // ——— Báo trạng thái điều hướng lên vỏ Reader ———
  const navState = useMemo<PdfNavState | null>(() => {
    if (status !== 'ready' || pageTotal === 0) return null
    return {
      pageCurrent: clampPage(currentPage, pageTotal),
      pageTotal,
      label: `Page ${clampPage(currentPage, pageTotal)}`,
      progress: pageTotal > 1 ? (currentPage - 1) / (pageTotal - 1) : 0,
    }
  }, [currentPage, pageTotal, status])

  useEffect(() => {
    if (navState) onNavState?.(navState)
  }, [navState, onNavState])

  useEffect(() => {
    onOutline?.(outline)
  }, [onOutline, outline])

  useEffect(() => {
    if (status === 'ready' && pageTotal > 0) onPageCount?.(pageTotal)
  }, [onPageCount, pageTotal, status])

  // ——— Lưu vị trí đọc (chỉ khi đã đứng yên) ———
  useEffect(() => {
    if (status !== 'ready' || pageTotal === 0 || !onLocationChange) return undefined
    const timer = window.setTimeout(() => {
      onLocationChange(encodePdfLocation(clampPage(currentPage, pageTotal)))
    }, LOCATION_SETTLE_MS)
    return () => window.clearTimeout(timer)
  }, [currentPage, onLocationChange, pageTotal, status])

  /**
   * Tìm trong tài liệu rồi bôi đen lần khớp đầu tiên.
   *
   * Phải nhảy trang **trước** rồi mới chờ lớp text của trang đó dựng xong — trang
   * ngoài tầm nhìn chưa tồn tại trong DOM (ảo hoá), chọn ngay là chọn vào chỗ trống.
   */
  const findInDocument = useCallback(
    async (query: string): Promise<PdfFindSummary> => {
      if (!doc) return { total: 0 }
      const hits = await findPagesWithText(doc, query)
      const total = hits.reduce((sum, hit) => sum + hit.count, 0)
      const firstPage = hits[0]?.page
      if (firstPage === undefined) return { total: 0 }

      scrollToPage(firstPage)

      const deadline = performance.now() + FIND_RENDER_WAIT_MS
      for (;;) {
        const pageElement = pageElementsRef.current.get(firstPage)
        if (pageElement && selectFirstMatchInPage(pageElement, query)) break
        if (performance.now() >= deadline) break
        await new Promise((resolve) => window.setTimeout(resolve, FIND_POLL_MS))
      }
      return { total, firstPage }
    },
    [doc, scrollToPage],
  )

  // ——— API cho vỏ Reader (nút trang ở footer, ô nhập số trang) ———
  useEffect(() => {
    if (!apiRef) return undefined
    apiRef.current = {
      goToPage: (page) => scrollToPage(page),
      nextPage: () => scrollToPage(currentPage + 1),
      previousPage: () => scrollToPage(currentPage - 1),
      getNavState: () => navState,
      find: findInDocument,
    }
    return () => {
      apiRef.current = null
    }
  }, [apiRef, currentPage, findInDocument, navState, scrollToPage])

  const handleBackgroundClick = useCallback(() => {
    // Đang bôi đen chữ thì click là để bỏ chọn, không phải để ẩn/hiện thanh công cụ.
    const selection = window.getSelection()
    if (selection && !selection.isCollapsed) return
    onCenterTap?.()
  }, [onCenterTap])

  const handleMouseUp = useCallback(() => {
    if (!onTextSelected) return
    // Kéo chọn qua ranh giới trang → mỗi trang một highlight riêng, vì toạ độ neo
    // theo tỉ lệ của từng khổ trang chứ không phải của cả tài liệu.
    for (const picked of readPdfSelectionByPage()) onTextSelected(picked)
  }, [onTextSelected])

  const handleContextMenu = useCallback(
    (event: ReactMouseEvent<HTMLDivElement>) => {
      if (!onSelectionContextMenu) return
      const picked = readPdfSelection()
      if (!picked) return
      event.preventDefault()
      onSelectionContextMenu(picked, { x: event.clientX, y: event.clientY })
    },
    [onSelectionContextMenu],
  )

  /** Highlight gom theo trang — tránh quét cả danh sách cho từng trang khi vẽ. */
  const highlightsByPage = useMemo(() => {
    const map = new Map<number, PdfReaderHighlight[]>()
    for (const highlight of highlights ?? []) {
      const list = map.get(highlight.page)
      if (list) list.push(highlight)
      else map.set(highlight.page, [highlight])
    }
    return map
  }, [highlights])

  if (status === 'error') {
    return (
      <div className="flex min-h-0 flex-1 items-center justify-center p-8 text-center">
        <p className="m-0 max-w-sm text-sm leading-relaxed text-lib-muted">
          Could not read this PDF. The file may be damaged or password-protected.
        </p>
      </div>
    )
  }

  return (
    <div
      ref={scrollRef}
      className={`min-h-0 flex-1 overflow-y-auto overflow-x-hidden ${className ?? ''}`}
      onClick={handleBackgroundClick}
      onMouseUp={handleMouseUp}
      onContextMenu={handleContextMenu}
      data-pdf-scroll-root=""
    >
      <div
        className="flex flex-col items-center"
        style={{ gap: PAGE_GAP_PX, padding: `${PAGE_GAP_PX}px ${PAGE_GUTTER_PX}px` }}
      >
        {Array.from({ length: pageTotal }, (_, index) => index + 1).map((pageNumber) => {
          const size = sizeOf(pageNumber)
          return (
            <div
              key={pageNumber}
              data-page={pageNumber}
              ref={(element) => {
                if (element) pageElementsRef.current.set(pageNumber, element)
                else pageElementsRef.current.delete(pageNumber)
              }}
              // Khung giữ chỗ đúng kích thước → thanh cuộn không nhảy khi trang được vẽ.
              // `--total-scale-factor` là biến pdf.js dùng để canh từng <span> của lớp
              // text; thiếu nó thì chữ nằm lệch hẳn khỏi ảnh trang.
              style={
                {
                  width: size ? Math.floor(size.width * scale) : undefined,
                  height: size ? Math.floor(size.height * scale) : undefined,
                  '--total-scale-factor': scale,
                } as CSSProperties
              }
              className="relative shrink-0 bg-white/5"
            >
              {doc && renderablePages.has(pageNumber) ? (
                <PdfPageCanvas
                  doc={doc}
                  pageNumber={pageNumber}
                  scale={scale}
                  onMeasured={handleMeasured}
                />
              ) : null}

              {/*
                Vệt highlight nằm TRÊN lớp text nhưng `pointer-events` chỉ mở khi có
                người nghe click — nếu không, nó sẽ chặn thao tác bôi đen chữ bên dưới.
              */}
              {(highlightsByPage.get(pageNumber) ?? []).map((highlight) =>
                highlight.rects.map((rect, rectIndex) => (
                  <div
                    key={`${highlight.id}:${rectIndex}`}
                    // Cùng thuộc tính mà `annotationJump` dò ở các bề mặt khác, nhờ đó
                    // "nhảy tới ghi chú" dùng lại nguyên hoạt ảnh cuộn đã có.
                    data-rb-hl-id={highlight.id}
                    aria-hidden
                    onClick={
                      onHighlightClick
                        ? (event) => {
                            event.stopPropagation()
                            onHighlightClick(highlight.id)
                          }
                        : undefined
                    }
                    className="absolute rounded-[2px] mix-blend-multiply"
                    style={{
                      left: `${rect.x * 100}%`,
                      top: `${rect.y * 100}%`,
                      width: `${rect.width * 100}%`,
                      height: `${rect.height * 100}%`,
                      backgroundColor: highlight.colorHex,
                      opacity: 0.38,
                      zIndex: 2,
                      pointerEvents: onHighlightClick ? 'auto' : 'none',
                    }}
                  />
                )),
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
