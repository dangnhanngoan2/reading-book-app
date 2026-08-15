/**
 * Hoạt ảnh cuộn tới ghi chú: `requestAnimationFrame` + ease-out, huỷ được.
 *
 * Toán thuần nằm ở `annotationScrollMath.ts`; file này chỉ lo phần DOM
 * (rAF, gán scrollTop/Left, lắng nghe thao tác cuộn tay để huỷ).
 */

import {
  SCROLL_ANIM_MIN_DELTA_PX,
  prepareLongJumpStart,
  scrollAnimationDurationMs,
  scrollAnimationFrame,
} from './annotationScrollMath'

export type ScrollAnimationOutcome = 'done' | 'cancelled' | 'instant'

export interface AnimateScrollOptions {
  /** Ép thời lượng (ms); mặc định suy từ quãng đường. */
  durationMs?: number
  /** True → đặt vị trí tức thì, không hoạt ảnh (J5). */
  reducedMotion?: boolean
  /**
   * Nơi lắng nghe thao tác cuộn tay để huỷ hoạt ảnh, ngoài scroll root và
   * document chứa nó. Với EPUB phải truyền thêm `contentDocument` của từng
   * iframe — sự kiện `wheel` trong iframe không nổi bọt ra document cha.
   */
  interruptTargets?: EventTarget[]
}

/** Ân hạn sau thời lượng dự kiến trước khi coi là rAF bị chết đói. */
const STARVATION_GRACE_MS = 400

interface ActiveAnimation {
  cancel: () => void
}

/** Chỉ một hoạt ảnh cuộn tồn tại tại một thời điểm (J6). */
let activeAnimation: ActiveAnimation | null = null

/** Huỷ hoạt ảnh cuộn đang chạy (nếu có) — dùng khi có lần nhảy mới. */
export function cancelActiveAnnotationScroll(): void {
  const current = activeAnimation
  activeAnimation = null
  current?.cancel()
}

/** True khi hệ điều hành / trình duyệt yêu cầu giảm chuyển động (J5). */
export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function applyScroll(root: HTMLElement, top: number, left: number): void {
  root.scrollTop = top
  root.scrollLeft = left
}

/**
 * Cuộn `root` tới `target`, có hoạt ảnh ease-out và huỷ sạch khi:
 * - có lần nhảy mới (`cancelActiveAnnotationScroll`), hoặc
 * - người dùng tự cuộn / bấm phím (wheel, touch, keydown).
 *
 * Quãng quá dài sẽ được đặt trước tới gần đích rồi mới animate đoạn cuối (QĐ-6),
 * nên không bao giờ "bay" qua hàng chục màn hình.
 */
export function animateAnnotationScroll(
  root: HTMLElement,
  target: { top: number; left: number },
  options: AnimateScrollOptions = {},
): Promise<ScrollAnimationOutcome> {
  cancelActiveAnnotationScroll()

  const deltaY = target.top - root.scrollTop
  const deltaX = target.left - root.scrollLeft
  const maxDelta = Math.max(Math.abs(deltaY), Math.abs(deltaX))

  // Dịch quá nhỏ, hoặc người dùng yêu cầu giảm chuyển động → đặt thẳng.
  if (maxDelta < SCROLL_ANIM_MIN_DELTA_PX || options.reducedMotion) {
    applyScroll(root, target.top, target.left)
    return Promise.resolve('instant')
  }

  // Đặt trước tới gần đích nếu quãng quá dài, rồi mới animate đoạn còn lại.
  const startTop = prepareLongJumpStart(root.scrollTop, target.top, root.clientHeight)
  const startLeft = prepareLongJumpStart(root.scrollLeft, target.left, root.clientWidth)
  if (startTop !== root.scrollTop || startLeft !== root.scrollLeft) {
    applyScroll(root, startTop, startLeft)
  }

  const fromTop = root.scrollTop
  const fromLeft = root.scrollLeft
  const durationMs =
    options.durationMs ??
    scrollAnimationDurationMs(
      Math.max(Math.abs(target.top - fromTop), Math.abs(target.left - fromLeft)),
    )

  return new Promise<ScrollAnimationOutcome>((resolve) => {
    let frameId = 0
    let starvationTimer = 0
    let settled = false
    const started = performance.now()

    const cleanup = (): void => {
      if (frameId) cancelAnimationFrame(frameId)
      frameId = 0
      if (starvationTimer) clearTimeout(starvationTimer)
      starvationTimer = 0
      for (const { node, type } of listeners) {
        node.removeEventListener(type, handlerFor(type))
      }
    }

    const finish = (outcome: ScrollAnimationOutcome): void => {
      if (settled) return
      settled = true
      cleanup()
      if (activeAnimation === handle) activeAnimation = null
      resolve(outcome)
    }

    const onUserInterrupt = (): void => finish('cancelled')

    /**
     * Phím bấm chỉ tính là "người dùng can thiệp" khi nó thật sự là thao tác mới.
     *
     * Nhảy tới ghi chú bằng cách nhấn Enter trên hàng sidebar sẽ sinh key-repeat;
     * và phím bổ trợ (Shift/Ctrl/Alt/Meta) không cuộn đi đâu cả. Huỷ vì hai thứ
     * đó là huỷ oan — kéo theo cả việc không flash và (trước đây) toast dối.
     */
    const onKeyInterrupt = (event: Event): void => {
      const key = event as KeyboardEvent
      if (key.repeat) return
      if (
        key.key === 'Shift' ||
        key.key === 'Control' ||
        key.key === 'Alt' ||
        key.key === 'Meta'
      ) {
        return
      }
      finish('cancelled')
    }

    const handlerFor = (type: string): ((event: Event) => void) =>
      type === 'keydown' ? onKeyInterrupt : onUserInterrupt

    // Người dùng chạm vào là dừng ngay — không giành quyền điều khiển với họ.
    const doc = root.ownerDocument
    const interruptNodes: EventTarget[] = [
      root,
      doc,
      ...(options.interruptTargets ?? []),
    ]
    // `mousedown`/`pointerdown` để bắt cả kéo thanh cuộn và autoscroll chuột giữa —
    // chỉ nghe wheel/touch là vẫn giành quyền điều khiển với người dùng.
    const listeners: { node: EventTarget; type: string }[] = interruptNodes.flatMap(
      (node) =>
        (['wheel', 'touchstart', 'pointerdown', 'mousedown', 'keydown'] as const).map(
          (type) => ({ node, type }),
        ),
    )
    for (const { node, type } of listeners) {
      // Cố ý KHÔNG dùng `once`: một `keydown` bị lọc (auto-repeat / phím bổ trợ)
      // vẫn sẽ tiêu mất listener, khiến lần bấm thật sau đó không huỷ được nữa.
      // `cleanup()` đã gỡ toàn bộ listener nên không rò rỉ.
      node.addEventListener(type, handlerFor(type), { passive: true })
    }

    const handle: ActiveAnimation = { cancel: () => finish('cancelled') }
    activeAnimation = handle

    const step = (): void => {
      if (settled) return
      const elapsed = performance.now() - started
      const nextTop = scrollAnimationFrame(fromTop, target.top, elapsed, durationMs)
      const nextLeft = scrollAnimationFrame(fromLeft, target.left, elapsed, durationMs)
      applyScroll(root, nextTop.value, nextLeft.value)

      if (nextTop.done && nextLeft.done) {
        finish('done')
        return
      }
      frameId = requestAnimationFrame(step)
    }

    frameId = requestAnimationFrame(step)

    // Cửa sổ bị ẩn / thu nhỏ thì trình duyệt ngừng phát rAF — nếu không có lưới
    // này, promise sẽ treo vĩnh viễn và `jumpToHighlight` không bao giờ trả về.
    starvationTimer = setTimeout(() => {
      if (settled) return
      applyScroll(root, target.top, target.left)
      finish('done')
    }, durationMs + STARVATION_GRACE_MS) as unknown as number
  })
}
