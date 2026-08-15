import { describe, expect, it } from 'vitest'

import {
  SCROLL_ANIM_MAX_MS,
  SCROLL_ANIM_MAX_VIEWPORTS,
  SCROLL_ANIM_MIN_MS,
  computeCenterScrollTarget,
  easeOutCubic,
  prepareLongJumpStart,
  scrollAnimationDurationMs,
  scrollAnimationFrame,
} from './annotationScrollMath'

const BASE = {
  scrollTop: 1000,
  scrollLeft: 0,
  scrollHeight: 10000,
  scrollWidth: 800,
  clientHeight: 800,
  clientWidth: 800,
  elementCenterY: 400,
  elementCenterX: 400,
  rootCenterY: 400,
  rootCenterX: 400,
}

describe('easeOutCubic', () => {
  it('bám hai đầu và đơn điệu tăng', () => {
    expect(easeOutCubic(0)).toBe(0)
    expect(easeOutCubic(1)).toBe(1)
    let prev = -1
    for (let t = 0; t <= 1.0001; t += 0.05) {
      const v = easeOutCubic(t)
      expect(v).toBeGreaterThanOrEqual(prev)
      prev = v
    }
  })

  it('chậm dần ở cuối — nửa đầu đi được hơn nửa quãng đường', () => {
    expect(easeOutCubic(0.5)).toBeGreaterThan(0.5)
  })

  it('kẹp giá trị ngoài miền', () => {
    expect(easeOutCubic(-2)).toBe(0)
    expect(easeOutCubic(9)).toBe(1)
  })
})

describe('scrollAnimationDurationMs (J3: 220–400ms)', () => {
  it('luôn nằm trong ngân sách với mọi quãng đường', () => {
    for (const d of [0, 1, 50, 300, 1200, 5000, -4000]) {
      const ms = scrollAnimationDurationMs(d)
      expect(ms).toBeGreaterThanOrEqual(SCROLL_ANIM_MIN_MS)
      expect(ms).toBeLessThanOrEqual(SCROLL_ANIM_MAX_MS)
    }
  })

  it('quãng dài hơn thì lâu hơn', () => {
    expect(scrollAnimationDurationMs(1200)).toBeGreaterThan(
      scrollAnimationDurationMs(100),
    )
  })
})

describe('computeCenterScrollTarget', () => {
  it('đưa ghi chú về giữa khung nhìn', () => {
    const r = computeCenterScrollTarget({ ...BASE, elementCenterY: 700 })
    // Ghi chú đang thấp hơn tâm 300px → phải cuộn xuống thêm 300px.
    expect(r.top).toBe(1300)
    expect(r.deltaY).toBe(300)
  })

  it('kẹp vào đầu tài liệu, không cuộn âm', () => {
    const r = computeCenterScrollTarget({
      ...BASE,
      scrollTop: 50,
      elementCenterY: 100,
    })
    expect(r.top).toBe(0)
    expect(r.top).toBeGreaterThanOrEqual(0)
  })

  it('kẹp vào cuối tài liệu', () => {
    const r = computeCenterScrollTarget({
      ...BASE,
      scrollTop: 9000,
      scrollHeight: 10000,
      clientHeight: 800,
      elementCenterY: 5000,
    })
    expect(r.top).toBe(9200) // scrollHeight - clientHeight
  })

  it('lệch inset chrome làm dời tâm ngắm (QĐ-5 — khỏi phải chờ chrome)', () => {
    const khongInset = computeCenterScrollTarget({ ...BASE, elementCenterY: 700 })
    const coChromeTren = computeCenterScrollTarget({
      ...BASE,
      elementCenterY: 700,
      insetTop: 100,
    })
    // Chrome che 100px phía trên → tâm vùng đọc tụt xuống 50px → cuộn ít hơn 50px.
    expect(coChromeTren.top).toBe(khongInset.top - 50)
  })

  it('inset trên và dưới bằng nhau thì tâm không đổi', () => {
    const a = computeCenterScrollTarget({ ...BASE, elementCenterY: 700 })
    const b = computeCenterScrollTarget({
      ...BASE,
      elementCenterY: 700,
      insetTop: 120,
      insetBottom: 120,
    })
    expect(b.top).toBe(a.top)
  })

  it('canh cả trục ngang cho chế độ cuộn ngang', () => {
    const r = computeCenterScrollTarget({
      ...BASE,
      scrollWidth: 4000,
      elementCenterX: 600,
    })
    expect(r.left).toBe(200)
    expect(r.deltaX).toBe(200)
  })
})

describe('prepareLongJumpStart (QĐ-6: không bay qua hàng chục màn hình)', () => {
  it('quãng ngắn thì giữ nguyên vị trí hiện tại', () => {
    expect(prepareLongJumpStart(1000, 1400, 800)).toBe(1000)
  })

  it('quãng dài xuôi thì đặt trước tới cách đích đúng 1.5 viewport', () => {
    const start = prepareLongJumpStart(0, 20000, 800)
    expect(start).toBe(20000 - 800 * SCROLL_ANIM_MAX_VIEWPORTS)
    expect(20000 - start).toBeLessThanOrEqual(800 * SCROLL_ANIM_MAX_VIEWPORTS)
  })

  it('quãng dài ngược cũng đặt trước đúng phía', () => {
    const start = prepareLongJumpStart(20000, 0, 800)
    expect(start).toBe(800 * SCROLL_ANIM_MAX_VIEWPORTS)
    expect(start).toBeGreaterThan(0)
  })
})

describe('scrollAnimationFrame', () => {
  it('khung đầu ở đúng điểm xuất phát', () => {
    expect(scrollAnimationFrame(100, 900, 0, 280).value).toBe(100)
  })

  it('khung cuối đặt đúng giá trị đích, báo done', () => {
    const r = scrollAnimationFrame(100, 900, 280, 280)
    expect(r.value).toBe(900)
    expect(r.done).toBe(true)
  })

  it('vượt quá thời lượng vẫn kẹp ở đích', () => {
    expect(scrollAnimationFrame(100, 900, 5000, 280)).toEqual({
      value: 900,
      done: true,
    })
  })

  it('tiến đơn điệu về đích, không vọt qua', () => {
    let prev = 100
    for (let t = 0; t <= 280; t += 16) {
      const { value } = scrollAnimationFrame(100, 900, t, 280)
      expect(value).toBeGreaterThanOrEqual(prev)
      expect(value).toBeLessThanOrEqual(900)
      prev = value
    }
  })

  it('thời lượng 0 thì tới đích ngay (đường reduced-motion)', () => {
    expect(scrollAnimationFrame(0, 500, 0, 0)).toEqual({ value: 500, done: true })
  })
})
