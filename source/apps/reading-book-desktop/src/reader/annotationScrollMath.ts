/**
 * Toán canh tâm + easing cho hoạt ảnh cuộn tới ghi chú.
 *
 * Cố ý tách khỏi DOM: chỉ nhận số, trả số. Nhờ vậy test được ngoài trình duyệt
 * (vitest môi trường node) và không phải dựng jsdom.
 */

/** Ngân sách J3: thời lượng hoạt ảnh phải nằm trong 220–400ms. */
export const SCROLL_ANIM_MIN_MS = 220
export const SCROLL_ANIM_MAX_MS = 400

/** Dịch nhỏ hơn ngưỡng này thì đặt thẳng — chỉnh khung, không phải chuyển động. */
export const SCROLL_ANIM_MIN_DELTA_PX = 8

/**
 * Quãng animate tối đa tính theo chiều cao viewport (QĐ-6): xa hơn thì nhảy tới
 * gần đích trước rồi mới animate đoạn cuối, tránh "bay" qua hàng chục màn hình.
 */
export const SCROLL_ANIM_MAX_VIEWPORTS = 1.5

/** Quãng ứng với thời lượng dài nhất (px). */
const FULL_DURATION_DISTANCE_PX = 1200

export function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n))
}

/** Ease-out cubic — chậm dần ở cuối để mắt bắt được đích (QĐ-7). */
export function easeOutCubic(t: number): number {
  const clamped = clamp(t, 0, 1)
  return 1 - Math.pow(1 - clamped, 3)
}

/**
 * Thời lượng theo quãng đường: quãng ngắn ngắn hơn, nhưng luôn trong 220–400ms.
 */
export function scrollAnimationDurationMs(distancePx: number): number {
  const distance = Math.abs(distancePx)
  const ratio = clamp(distance / FULL_DURATION_DISTANCE_PX, 0, 1)
  return Math.round(
    SCROLL_ANIM_MIN_MS + (SCROLL_ANIM_MAX_MS - SCROLL_ANIM_MIN_MS) * ratio,
  )
}

export interface CenterTargetInput {
  /** Vị trí cuộn hiện tại của scroll root. */
  scrollTop: number
  scrollLeft: number
  /** Kích thước nội dung và khung nhìn của scroll root. */
  scrollHeight: number
  scrollWidth: number
  clientHeight: number
  clientWidth: number
  /**
   * Tâm của phần tử ghi chú, tính theo hệ toạ độ **viewport** (đã cộng offset
   * iframe nếu có) — tức `rect.top + rect.height / 2`.
   */
  elementCenterY: number
  elementCenterX: number
  /** Tâm khung nhìn của scroll root, cũng theo hệ toạ độ viewport. */
  rootCenterY: number
  rootCenterX: number
  /**
   * Phần chrome che mất ở trên / dưới vùng đọc (px). Dùng để canh tâm theo
   * **vùng đọc đang thấy** thay vì phải chờ chrome co lại (QĐ-5).
   */
  insetTop?: number
  insetBottom?: number
}

export interface CenterTarget {
  top: number
  left: number
  /** Quãng dịch thực tế sau khi đã kẹp vào biên cuộn. */
  deltaY: number
  deltaX: number
}

/**
 * Vị trí cuộn để đưa ghi chú vào giữa **vùng đọc đang thấy**, đã kẹp vào biên.
 *
 * `insetTop`/`insetBottom` lệch nhau sẽ dời tâm ngắm xuống/lên tương ứng, nên
 * không cần chờ chrome chạy xong transition mới tính được toạ độ.
 */
export function computeCenterScrollTarget(input: CenterTargetInput): CenterTarget {
  const insetTop = input.insetTop ?? 0
  const insetBottom = input.insetBottom ?? 0

  // Tâm vùng đọc thấy được = tâm khung nhìn dịch xuống nửa phần chênh lệch inset.
  const visibleCenterY = input.rootCenterY + (insetTop - insetBottom) / 2

  const desiredDeltaY = input.elementCenterY - visibleCenterY
  const desiredDeltaX = input.elementCenterX - input.rootCenterX

  const maxTop = Math.max(0, input.scrollHeight - input.clientHeight)
  const maxLeft = Math.max(0, input.scrollWidth - input.clientWidth)

  const top = clamp(input.scrollTop + desiredDeltaY, 0, maxTop)
  const left = clamp(input.scrollLeft + desiredDeltaX, 0, maxLeft)

  return {
    top,
    left,
    deltaY: top - input.scrollTop,
    deltaX: left - input.scrollLeft,
  }
}

/**
 * Điểm xuất phát của hoạt ảnh khi quãng quá dài (QĐ-6).
 *
 * Trả về vị trí nên **đặt tức thì** trước khi animate, sao cho đoạn animate còn
 * lại không quá `SCROLL_ANIM_MAX_VIEWPORTS` lần chiều cao khung nhìn.
 * Quãng đủ ngắn thì trả nguyên vị trí hiện tại (không cần đặt trước).
 */
export function prepareLongJumpStart(
  currentTop: number,
  targetTop: number,
  clientHeight: number,
): number {
  const maxDistance = clientHeight * SCROLL_ANIM_MAX_VIEWPORTS
  const distance = targetTop - currentTop
  if (Math.abs(distance) <= maxDistance) return currentTop
  return targetTop - Math.sign(distance) * maxDistance
}

/**
 * Vị trí tại thời điểm `elapsedMs` của một hoạt ảnh cuộn.
 * `done = true` khi đã tới đích (khung cuối luôn đặt đúng giá trị đích).
 */
export function scrollAnimationFrame(
  from: number,
  to: number,
  elapsedMs: number,
  durationMs: number,
): { value: number; done: boolean } {
  if (durationMs <= 0 || elapsedMs >= durationMs) {
    return { value: to, done: true }
  }
  const progress = easeOutCubic(elapsedMs / durationMs)
  return { value: from + (to - from) * progress, done: false }
}
