/**
 * Jump-to-annotation: tìm mark theo sự kiện, cuộn có hoạt ảnh, rồi flash.
 *
 * Nguyên tắc (QĐ-5…QĐ-8, xem `_bmad-output/NHATKY_toi_uu_hieu_nang.md`):
 * - **Không che viewport.** Người dùng thấy một mạch chuyển động liên tục.
 * - **Không chờ cứng.** Chờ đúng bằng lúc mark thật sự xuất hiện
 *   (`MutationObserver` + `requestAnimationFrame`), có timeout dự phòng.
 * - **Không ép ẩn chrome.** Canh tâm theo vùng đọc đang thấy.
 */

import {
  animateAnnotationScroll,
  cancelActiveAnnotationScroll,
  prefersReducedMotion,
  type ScrollAnimationOutcome,
} from './annotationScrollAnimation'
import { computeCenterScrollTarget } from './annotationScrollMath'

export type AnnotationFocusTarget =
  | { kind: 'highlight'; id: string }
  | { kind: 'typewriter'; id: string }

/**
 * Kết quả một lần nhảy tới ghi chú.
 *
 * Phân biệt `not-found` với `interrupted` là bắt buộc: người dùng tự cuộn giữa
 * chừng, hoặc bấm sang ghi chú khác, **không phải lỗi** — báo toast trong hai ca
 * đó vừa sai sự thật vừa vi phạm NFR-02 (không chen ngang vùng đang đọc).
 */
export type AnnotationFocusOutcome = 'focused' | 'not-found' | 'interrupted'

export const ANNOTATION_JUMP_FLASH_CLASS = 'rb-annotation-jump-flash'
export const ANNOTATION_JUMP_FLASH_MS = 900

/** Trần chờ mark xuất hiện; bình thường sẽ về sớm hơn nhiều nhờ MutationObserver. */
export const ANNOTATION_ELEMENT_TIMEOUT_MS = 900

/** Nhịp kiểm tra dự phòng khi MutationObserver không bắt được (ms). */
const ANNOTATION_ELEMENT_FALLBACK_POLL_MS = 120

/**
 * Số thứ tự lần nhảy đang có hiệu lực.
 *
 * Bấm ghi chú A (chương phải nạp → chờ lâu) rồi bấm ngay ghi chú B: nếu không có
 * mốc này, lần chờ của A resolve muộn sẽ **huỷ hoạt ảnh của B rồi cuộn về A** —
 * đúng kiểu "nhảy sai" mà J6 cấm. Mỗi lần nhảy mới tăng số này; lần cũ thấy số
 * đã đổi thì tự bỏ dở.
 */
let currentJumpGeneration = 0

function beginJumpGeneration(): number {
  cancelActiveAnnotationScroll()
  currentJumpGeneration += 1
  return currentJumpGeneration
}

/**
 * Đánh dấu "một lần nhảy mới bắt đầu" — phải gọi **ngay đầu** hàm jump của
 * Reader, trước cả `goToLocation`.
 *
 * Nếu chỉ tăng mốc bên trong `focusAnnotation*` thì vẫn hở: lần nhảy B còn kẹt ở
 * `await goToLocation(B)` nên mốc chưa đổi, lần nhảy A đang chờ mark sẽ tưởng
 * mình còn hiệu lực và cuộn về A.
 */
export function beginAnnotationJump(): void {
  beginJumpGeneration()
}

function isStaleJump(generation: number): boolean {
  return generation !== currentJumpGeneration
}

function cssEscapeAttr(value: string): string {
  if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') {
    return CSS.escape(value)
  }
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')
}

export function annotationFocusSelector(target: AnnotationFocusTarget): string {
  if (target.kind === 'highlight') {
    return `[data-rb-hl-id="${cssEscapeAttr(target.id)}"]`
  }
  return `[data-rb-tw-note="${cssEscapeAttr(target.id)}"], [data-typewriter-note="${cssEscapeAttr(target.id)}"]`
}

/** Chờ một khung hình đã vẽ xong (dùng sau khi mark xuất hiện, trước khi đo). */
function nextPaint(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
  })
}

/**
 * Chờ tới khi `find()` trả về phần tử, dựa trên sự kiện thay vì polling.
 *
 * `observeRoots()` trả danh sách node cần theo dõi; danh sách được lấy lại mỗi
 * lần DOM đổi, nên iframe mount muộn cũng được gắn observer. rAF đóng vai trò
 * lưới an toàn cho các thay đổi không sinh mutation (ví dụ chỉ đổi layout).
 */
function waitForElementByEvent(
  find: () => Element | null,
  observeRoots: () => Node[],
  timeoutMs: number,
): Promise<Element | null> {
  const existing = find()
  if (existing) return Promise.resolve(existing)

  return new Promise<Element | null>((resolve) => {
    let settled = false
    let frameId = 0
    let pollId = 0
    let timeoutId = 0
    const observers: MutationObserver[] = []
    const observed = new Set<Node>()

    const finish = (el: Element | null): void => {
      if (settled) return
      settled = true
      for (const o of observers) o.disconnect()
      observers.length = 0
      if (frameId) cancelAnimationFrame(frameId)
      if (pollId) window.clearTimeout(pollId)
      if (timeoutId) window.clearTimeout(timeoutId)
      resolve(el)
    }

    const check = (): boolean => {
      const found = find()
      if (found) {
        finish(found)
        return true
      }
      return false
    }

    const attachObservers = (): void => {
      for (const root of observeRoots()) {
        if (observed.has(root)) continue
        observed.add(root)
        const observer = new MutationObserver(() => {
          if (!check()) attachObservers()
        })
        observer.observe(root, {
          childList: true,
          subtree: true,
          attributes: true,
          attributeFilter: ['data-rb-hl-id', 'data-rb-tw-note', 'data-typewriter-note'],
        })
        observers.push(observer)
      }
    }

    // Lưới an toàn — cố ý **không** chạy mỗi khung hình: quét `querySelector`
    // xuyên iframe ở 60fps vừa tốn hơn bản polling 40ms cũ, vừa tranh CPU với
    // chính hoạt ảnh cuộn (J4). MutationObserver mới là đường chính; nhịp dưới
    // đây chỉ để bắt thay đổi không sinh mutation và gắn observer cho iframe mới.
    const poll = (): void => {
      if (settled) return
      attachObservers()
      if (check()) return
      pollId = window.setTimeout(poll, ANNOTATION_ELEMENT_FALLBACK_POLL_MS)
    }

    attachObservers()
    // Một lần kiểm ngay sau khung hình kế tiếp để bắt mark vừa được vẽ.
    frameId = requestAnimationFrame(() => {
      if (!settled) check()
    })
    pollId = window.setTimeout(poll, ANNOTATION_ELEMENT_FALLBACK_POLL_MS)
    timeoutId = window.setTimeout(() => finish(find()), timeoutMs)
  })
}

/** Tìm mark trong một cây DOM thường. */
export function waitForAnnotationElement(
  root: ParentNode,
  selector: string,
  timeoutMs = ANNOTATION_ELEMENT_TIMEOUT_MS,
): Promise<Element | null> {
  return waitForElementByEvent(
    () => root.querySelector(selector),
    () => (root instanceof Node ? [root] : []),
    timeoutMs,
  )
}

/** Danh sách document của các iframe EPUB đang mount (chế độ liên tục có nhiều). */
function epubFrameDocuments(host: HTMLElement): Document[] {
  const docs: Document[] = []
  for (const iframe of host.querySelectorAll('iframe')) {
    const doc = iframe.contentDocument
    if (doc) docs.push(doc)
  }
  return docs
}

/** Tìm mark đã vẽ trong bất kỳ iframe nào của host (chế độ liên tục có nhiều). */
function findAnnotationElementInEpubHost(
  host: HTMLElement,
  selector: string,
): Element | null {
  for (const doc of epubFrameDocuments(host)) {
    const el = doc.querySelector(selector)
    if (el) return el
  }
  return null
}

/** Chế độ liên tục mount nhiều iframe — chờ mark xuất hiện ở iframe bất kỳ. */
function waitForAnnotationElementInEpubHost(
  host: HTMLElement,
  selector: string,
  timeoutMs = ANNOTATION_ELEMENT_TIMEOUT_MS,
): Promise<Element | null> {
  // Theo dõi cả host (iframe mount thêm) lẫn từng document con.
  return waitForElementByEvent(
    () => findAnnotationElementInEpubHost(host, selector),
    () => [host, ...epubFrameDocuments(host)],
    timeoutMs,
  )
}

function topLevelRect(el: Element): DOMRect {
  const rect = el.getBoundingClientRect()
  const view = el.ownerDocument.defaultView
  const frameEl = view?.frameElement as HTMLElement | null
  if (!frameEl) return rect
  const fr = frameEl.getBoundingClientRect()
  return new DOMRect(
    rect.left + fr.left,
    rect.top + fr.top,
    rect.width,
    rect.height,
  )
}

function resolveScrollRoot(host: HTMLElement, doc: Document): HTMLElement {
  const outer = host.querySelector<HTMLElement>('.epub-container')
  if (
    outer &&
    (outer.scrollHeight > outer.clientHeight + 1 ||
      outer.scrollWidth > outer.clientWidth + 1)
  ) {
    return outer
  }
  const scrolling = doc.scrollingElement
  if (
    scrolling instanceof HTMLElement &&
    scrolling.scrollHeight > scrolling.clientHeight + 1
  ) {
    return scrolling
  }
  if (doc.documentElement.scrollHeight > doc.documentElement.clientHeight + 1) {
    return doc.documentElement
  }
  if (doc.body && doc.body.scrollHeight > doc.body.clientHeight + 1) {
    return doc.body
  }
  return (
    (scrolling instanceof HTMLElement ? scrolling : null) ??
    doc.documentElement
  )
}

export interface ScrollAnnotationOptions {
  /** Node bổ sung để bắt thao tác cuộn tay (document của iframe EPUB). */
  interruptTargets?: EventTarget[]
}

/** Khung chữ nhật tối thiểu cần để tính phần chrome che mất. */
export interface ChromeInsetRect {
  top: number
  bottom: number
}

/**
 * Phần chrome **thực sự chồng lên** vùng cuộn (giao hình học), không phải chiều
 * cao của thanh.
 *
 * Vì sao phải đo giao thay vì lấy chiều cao: `ReaderShell` đã đặt
 * `paddingTop: readerChromeTopInset(chromeHidden)` cho khung chứa nội dung, nên
 * khi topbar hiện thì vùng đọc **đã bị đẩy xuống dưới nó** — trừ thêm chiều cao
 * topbar là đếm hai lần. Ngược lại `ReaderFooter` (`fixed bottom-0`) không có
 * padding-bottom tương ứng nên nó che thật. Đo giao thì cả hai trường hợp đều
 * tự đúng, và không phụ thuộc vào việc thanh nằm ở toạ độ nào.
 */
export function readerChromeInsets(
  doc: Document,
  rootRect: ChromeInsetRect,
): { insetTop: number; insetBottom: number } {
  const rootHeight = Math.max(0, rootRect.bottom - rootRect.top)
  let insetTop = 0
  let insetBottom = 0

  for (const el of doc.querySelectorAll<HTMLElement>('[data-reader-chrome]')) {
    const rect = el.getBoundingClientRect()
    if (rect.height <= 0) continue

    if (el.dataset.readerChrome === 'top') {
      // Phần thanh nằm đè xuống dưới mép trên của vùng cuộn.
      const overlap = rect.bottom - rootRect.top
      insetTop = Math.max(insetTop, Math.min(rootHeight, Math.max(0, overlap)))
    } else if (el.dataset.readerChrome === 'bottom') {
      const overlap = rootRect.bottom - rect.top
      insetBottom = Math.max(insetBottom, Math.min(rootHeight, Math.max(0, overlap)))
    }
  }

  return { insetTop, insetBottom }
}

/** Scroll root của chính document (không phải một container lồng bên trong). */
function isDocumentScrollRoot(root: Element, doc: Document): boolean {
  return (
    root === doc.documentElement ||
    root === doc.body ||
    root === doc.scrollingElement
  )
}

/**
 * Scroll root dùng được kể cả khi không có host EPUB.
 * Luôn trả về một `HTMLElement` để hoạt ảnh tự cuộn được — **không** rơi về
 * `scrollIntoView({behavior:'smooth'})` của trình duyệt, vì cú đó không huỷ được
 * (J6), không kẹp được thời lượng 220–400ms (J3) và không kẹp được quãng cuộn.
 */
function resolveAnyScrollRoot(host: HTMLElement | null, doc: Document): HTMLElement | null {
  if (host) return resolveScrollRoot(host, doc)
  const scrolling = doc.scrollingElement
  if (scrolling instanceof HTMLElement) return scrolling
  return doc.documentElement
}

/**
 * Đưa ghi chú vào giữa vùng đọc bằng hoạt ảnh ease-out (220–400ms).
 * Tôn trọng `prefers-reduced-motion` → đặt vị trí tức thì.
 */
export async function scrollAnnotationIntoCenterView(
  el: Element,
  host: HTMLElement | null,
  options: ScrollAnnotationOptions = {},
): Promise<ScrollAnimationOutcome> {
  const doc = el.ownerDocument
  const scrollRoot = resolveAnyScrollRoot(host, doc)
  const reducedMotion = prefersReducedMotion()

  if (!scrollRoot) {
    el.scrollIntoView({ behavior: 'auto', block: 'center', inline: 'nearest' })
    return 'instant'
  }

  // Hai rect phải cùng hệ toạ độ. Khi scroll root nằm **cùng document** với mark
  // (ví dụ scroller là chính iframe EPUB), dùng rect cục bộ; chỉ khi scroll root
  // ở document chủ mới cộng offset iframe vào mark.
  const sameDocument = scrollRoot.ownerDocument === el.ownerDocument
  const er = sameDocument ? el.getBoundingClientRect() : topLevelRect(el)

  // Với scroll root là chính document, khung nhìn bắt đầu từ toạ độ 0 và cao
  // đúng bằng `clientHeight`; `getBoundingClientRect()` của documentElement là
  // kích thước **toàn tài liệu** nên dùng nó để canh tâm sẽ sai.
  const documentRoot = isDocumentScrollRoot(scrollRoot, doc)
  const rr = documentRoot ? null : scrollRoot.getBoundingClientRect()

  // Chrome nằm ở document chủ. Chỉ trừ được phần nó che khi vùng cuộn **cũng ở
  // document chủ** — nếu scroller nằm trong iframe thì hai bên khác hệ toạ độ,
  // tính giao sẽ ra số vô nghĩa, nên bỏ qua inset thay vì đoán.
  const chromeDoc = host?.ownerDocument ?? doc
  const scrollRootInChromeDoc = scrollRoot.ownerDocument === chromeDoc
  const { insetTop, insetBottom } =
    scrollRootInChromeDoc && rr
      ? readerChromeInsets(chromeDoc, { top: rr.top, bottom: rr.bottom })
      : { insetTop: 0, insetBottom: 0 }

  const target = computeCenterScrollTarget({
    insetTop,
    insetBottom,
    scrollTop: scrollRoot.scrollTop,
    scrollLeft: scrollRoot.scrollLeft,
    scrollHeight: scrollRoot.scrollHeight,
    scrollWidth: scrollRoot.scrollWidth,
    clientHeight: scrollRoot.clientHeight,
    clientWidth: scrollRoot.clientWidth,
    elementCenterY: er.top + er.height / 2,
    elementCenterX: er.left + er.width / 2,
    rootCenterY: rr ? rr.top + rr.height / 2 : scrollRoot.clientHeight / 2,
    rootCenterX: rr ? rr.left + rr.width / 2 : scrollRoot.clientWidth / 2,
  })

  return animateAnnotationScroll(
    scrollRoot,
    { top: target.top, left: target.left },
    { reducedMotion, interruptTargets: options.interruptTargets },
  )
}

/** Temporary flash so the jumped annotation is easy to spot. */
export function flashAnnotationElement(el: Element): void {
  const targets: Element[] = el.hasAttribute('data-rb-hl-id')
    ? Array.from(
        el.ownerDocument.querySelectorAll(
          `[data-rb-hl-id="${cssEscapeAttr(el.getAttribute('data-rb-hl-id') ?? '')}"]`,
        ),
      )
    : [el]

  // Gỡ hết trước, ép reflow **một lần duy nhất**, rồi mới gắn lại.
  // Trước đây ép reflow trong vòng lặp: một highlight trải 20 dòng được vẽ thành
  // 20 rect ⇒ 20 lần tính lại layout đồng bộ, đúng vào lúc cú nhảy vừa dừng —
  // nguồn rớt khung hình trực tiếp (J4).
  for (const target of targets) {
    target.classList.remove(ANNOTATION_JUMP_FLASH_CLASS)
  }
  if (targets.length > 0) {
    void (targets[0] as HTMLElement).offsetWidth
  }
  for (const target of targets) {
    target.classList.add(ANNOTATION_JUMP_FLASH_CLASS)
  }

  window.setTimeout(() => {
    for (const target of targets) {
      target.classList.remove(ANNOTATION_JUMP_FLASH_CLASS)
    }
  }, ANNOTATION_JUMP_FLASH_MS)
}

/**
 * Sau khi điều hướng: chờ mark xuất hiện trong iframe bất kỳ, cuộn có hoạt ảnh,
 * rồi flash. Flash chạy **sau** khi chuyển động dừng để mắt bắt được đích.
 */
export async function focusAnnotationInEpubHost(
  host: HTMLElement,
  target: AnnotationFocusTarget,
): Promise<AnnotationFocusOutcome> {
  const generation = beginJumpGeneration()
  const selector = annotationFocusSelector(target)

  let el = await waitForAnnotationElementInEpubHost(host, selector)
  // Lần nhảy khác đã bắt đầu trong lúc chờ → bỏ dở, tuyệt đối không cuộn.
  if (isStaleJump(generation)) return 'interrupted'
  if (!el) return 'not-found'

  // Một khung hình để layout của mark ổn định trước khi đo toạ độ.
  await nextPaint()
  if (isStaleJump(generation)) return 'interrupted'

  // Overlay có thể vẽ lại và thay node trong lúc chờ; đo trên node đã tháo khỏi
  // DOM sẽ cho rect toàn 0 → cuộn về đầu tài liệu. Tìm lại trước khi đo.
  if (!el.isConnected) {
    const refreshed = findAnnotationElementInEpubHost(host, selector)
    if (!refreshed) return 'not-found'
    el = refreshed
  }

  const outcome = await scrollAnnotationIntoCenterView(el, host, {
    interruptTargets: epubFrameDocuments(host),
  })
  if (isStaleJump(generation)) return 'interrupted'

  // Người dùng đã tự cuộn đi chỗ khác → đừng nháy ở nơi họ không còn nhìn.
  if (outcome === 'cancelled') return 'interrupted'

  flashAnnotationElement(el)
  return 'focused'
}

/** Host-document jump (fake ReadingCanvas). */
export async function focusAnnotationInDocument(
  root: ParentNode,
  target: AnnotationFocusTarget,
  scrollHost: HTMLElement | null = null,
): Promise<AnnotationFocusOutcome> {
  const generation = beginJumpGeneration()
  const selector = annotationFocusSelector(target)

  let el = await waitForAnnotationElement(root, selector)
  if (isStaleJump(generation)) return 'interrupted'
  if (!el) return 'not-found'

  await nextPaint()
  if (isStaleJump(generation)) return 'interrupted'

  if (!el.isConnected) {
    const refreshed = root.querySelector(selector)
    if (!refreshed) return 'not-found'
    el = refreshed
  }

  const outcome = await scrollAnnotationIntoCenterView(el, scrollHost)
  if (isStaleJump(generation)) return 'interrupted'
  if (outcome === 'cancelled') return 'interrupted'

  flashAnnotationElement(el)
  return 'focused'
}
