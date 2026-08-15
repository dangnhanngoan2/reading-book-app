import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  animateAnnotationScroll,
  cancelActiveAnnotationScroll,
  prefersReducedMotion,
} from './annotationScrollAnimation'
import { SCROLL_ANIM_MAX_VIEWPORTS } from './annotationScrollMath'

/**
 * Test chạy ở môi trường node: dựng sẵn các API DOM tối thiểu mà module cần,
 * thay vì kéo thêm jsdom làm phụ thuộc.
 */

type Listener = () => void

class FakeEventTarget {
  listeners = new Map<string, Set<Listener>>()

  addEventListener(type: string, listener: Listener): void {
    const set = this.listeners.get(type) ?? new Set()
    set.add(listener)
    this.listeners.set(type, set)
  }

  removeEventListener(type: string, listener: Listener): void {
    this.listeners.get(type)?.delete(listener)
  }

  emit(type: string, event: unknown = {}): void {
    for (const listener of [...(this.listeners.get(type) ?? [])]) {
      const handler = listener as (e: unknown) => void
      handler(event)
    }
  }

  activeListenerCount(): number {
    let total = 0
    for (const set of this.listeners.values()) total += set.size
    return total
  }
}

class FakeScrollRoot extends FakeEventTarget {
  scrollTop = 0
  scrollLeft = 0
  clientHeight = 800
  clientWidth = 800
  ownerDocument = new FakeEventTarget()
}

function asRoot(root: FakeScrollRoot): HTMLElement {
  return root as unknown as HTMLElement
}

let now = 0
let pendingFrames: ((t: number) => void)[] = []

/** Chạy tay từng khung hình để test tất định, không phụ thuộc đồng hồ thật. */
function flushFrame(advanceMs: number): void {
  now += advanceMs
  const frames = pendingFrames
  pendingFrames = []
  for (const frame of frames) frame(now)
}

async function flushFrames(steps: number, advanceMs = 16): Promise<void> {
  for (let i = 0; i < steps; i += 1) {
    flushFrame(advanceMs)
    await Promise.resolve()
  }
}

beforeEach(() => {
  now = 0
  pendingFrames = []
  vi.stubGlobal('performance', { now: () => now })
  vi.stubGlobal('requestAnimationFrame', (cb: (t: number) => void) => {
    pendingFrames.push(cb)
    return pendingFrames.length
  })
  vi.stubGlobal('cancelAnimationFrame', () => {})
  vi.stubGlobal('window', {
    matchMedia: () => ({ matches: false }),
    setTimeout: globalThis.setTimeout,
    clearTimeout: globalThis.clearTimeout,
  })
})

afterEach(() => {
  cancelActiveAnnotationScroll()
  vi.unstubAllGlobals()
})

describe('prefersReducedMotion', () => {
  it('trả false khi media query không khớp', () => {
    expect(prefersReducedMotion()).toBe(false)
  })

  it('trả true khi người dùng bật giảm chuyển động (J5)', () => {
    vi.stubGlobal('window', { matchMedia: () => ({ matches: true }) })
    expect(prefersReducedMotion()).toBe(true)
  })

  it('không nổ khi thiếu matchMedia', () => {
    vi.stubGlobal('window', {})
    expect(prefersReducedMotion()).toBe(false)
  })
})

describe('animateAnnotationScroll', () => {
  it('reducedMotion → đặt vị trí tức thì, không dùng khung hình nào (J5)', async () => {
    const root = new FakeScrollRoot()
    const outcome = await animateAnnotationScroll(
      asRoot(root),
      { top: 5000, left: 0 },
      { reducedMotion: true },
    )

    expect(outcome).toBe('instant')
    expect(root.scrollTop).toBe(5000)
    expect(pendingFrames).toHaveLength(0)
  })

  it('dịch dưới ngưỡng thì đặt thẳng, không animate', async () => {
    const root = new FakeScrollRoot()
    root.scrollTop = 100
    const outcome = await animateAnnotationScroll(asRoot(root), { top: 104, left: 0 })

    expect(outcome).toBe('instant')
    expect(root.scrollTop).toBe(104)
  })

  it('cuộn dần tới đích rồi kết thúc đúng giá trị đích', async () => {
    const root = new FakeScrollRoot()
    const promise = animateAnnotationScroll(asRoot(root), { top: 600, left: 0 })

    flushFrame(0)
    await Promise.resolve()
    expect(root.scrollTop).toBeGreaterThanOrEqual(0)
    expect(root.scrollTop).toBeLessThan(600)

    await flushFrames(40, 16)
    await expect(promise).resolves.toBe('done')
    expect(root.scrollTop).toBe(600)
  })

  it('quãng quá dài thì đặt trước tới gần đích rồi mới animate (QĐ-6)', async () => {
    const root = new FakeScrollRoot()
    const promise = animateAnnotationScroll(asRoot(root), { top: 40000, left: 0 })

    // Ngay trước khung đầu tiên, vị trí đã nhảy tới cách đích 1.5 viewport.
    const maxDistance = root.clientHeight * SCROLL_ANIM_MAX_VIEWPORTS
    expect(40000 - root.scrollTop).toBeLessThanOrEqual(maxDistance)

    await flushFrames(40, 16)
    await expect(promise).resolves.toBe('done')
    expect(root.scrollTop).toBe(40000)
  })

  it('lần nhảy mới huỷ sạch lần cũ, không cộng dồn (J6)', async () => {
    const root = new FakeScrollRoot()
    const first = animateAnnotationScroll(asRoot(root), { top: 3000, left: 0 })

    await flushFrames(2, 16)
    const second = animateAnnotationScroll(asRoot(root), { top: 500, left: 0 })

    await expect(first).resolves.toBe('cancelled')
    await flushFrames(40, 16)
    await expect(second).resolves.toBe('done')
    // Đích cuối là của lần nhảy thứ hai, không phải tổng hai quãng.
    expect(root.scrollTop).toBe(500)
  })

  it('người dùng cuộn tay thì dừng ngay, không giành quyền điều khiển', async () => {
    const root = new FakeScrollRoot()
    const promise = animateAnnotationScroll(asRoot(root), { top: 3000, left: 0 })

    await flushFrames(2, 16)
    const midway = root.scrollTop
    root.emit('wheel')

    await expect(promise).resolves.toBe('cancelled')
    expect(root.scrollTop).toBe(midway) // dừng tại chỗ, không nhảy tới đích
  })

  it('huỷ qua cancelActiveAnnotationScroll', async () => {
    const root = new FakeScrollRoot()
    const promise = animateAnnotationScroll(asRoot(root), { top: 3000, left: 0 })

    await flushFrames(1, 16)
    cancelActiveAnnotationScroll()

    await expect(promise).resolves.toBe('cancelled')
  })

  it('gỡ sạch listener sau khi xong — không rò rỉ', async () => {
    const root = new FakeScrollRoot()
    const promise = animateAnnotationScroll(asRoot(root), { top: 600, left: 0 })

    expect(root.activeListenerCount()).toBeGreaterThan(0)
    await flushFrames(40, 16)
    await promise

    expect(root.activeListenerCount()).toBe(0)
    expect(root.ownerDocument.activeListenerCount()).toBe(0)
  })

  it('gỡ sạch listener cả khi bị huỷ', async () => {
    const root = new FakeScrollRoot()
    const promise = animateAnnotationScroll(asRoot(root), { top: 3000, left: 0 })

    await flushFrames(1, 16)
    cancelActiveAnnotationScroll()
    await promise

    expect(root.activeListenerCount()).toBe(0)
    expect(root.ownerDocument.activeListenerCount()).toBe(0)
  })

  it('kéo thanh cuộn (mousedown) cũng huỷ được hoạt ảnh', async () => {
    const root = new FakeScrollRoot()
    const promise = animateAnnotationScroll(asRoot(root), { top: 3000, left: 0 })

    await flushFrames(2, 16)
    root.emit('mousedown')

    await expect(promise).resolves.toBe('cancelled')
  })

  it('autoscroll chuột giữa (pointerdown) cũng huỷ được hoạt ảnh', async () => {
    const root = new FakeScrollRoot()
    const promise = animateAnnotationScroll(asRoot(root), { top: 3000, left: 0 })

    await flushFrames(2, 16)
    root.ownerDocument.emit('pointerdown')

    await expect(promise).resolves.toBe('cancelled')
  })

  it('key auto-repeat KHÔNG huỷ hoạt ảnh (giữ Enter để nhảy là chuyện thường)', async () => {
    const root = new FakeScrollRoot()
    const promise = animateAnnotationScroll(asRoot(root), { top: 600, left: 0 })

    await flushFrames(2, 16)
    root.ownerDocument.emit('keydown', { key: 'Enter', repeat: true })

    await flushFrames(40, 16)
    await expect(promise).resolves.toBe('done')
    expect(root.scrollTop).toBe(600)
  })

  it('phím bổ trợ KHÔNG huỷ hoạt ảnh (Shift/Ctrl không cuộn đi đâu)', async () => {
    const root = new FakeScrollRoot()
    const promise = animateAnnotationScroll(asRoot(root), { top: 600, left: 0 })

    await flushFrames(2, 16)
    root.ownerDocument.emit('keydown', { key: 'Shift', repeat: false })
    root.ownerDocument.emit('keydown', { key: 'Control', repeat: false })

    await flushFrames(40, 16)
    await expect(promise).resolves.toBe('done')
  })

  it('phím điều hướng thật thì vẫn huỷ — kể cả sau khi đã bỏ qua phím bị lọc', async () => {
    const root = new FakeScrollRoot()
    const promise = animateAnnotationScroll(asRoot(root), { top: 3000, left: 0 })

    await flushFrames(2, 16)
    // Bị lọc — không được tiêu mất listener (đây là lý do bỏ `once: true`).
    root.ownerDocument.emit('keydown', { key: 'Shift', repeat: false })
    root.ownerDocument.emit('keydown', { key: 'PageDown', repeat: false })

    await expect(promise).resolves.toBe('cancelled')
  })

  it('rAF chết đói (cửa sổ bị ẩn) vẫn về đích, không treo vĩnh viễn', async () => {
    // Không flush khung hình nào — mô phỏng trình duyệt ngừng phát rAF.
    const root = new FakeScrollRoot()
    let settled = false
    const promise = animateAnnotationScroll(
      asRoot(root),
      { top: 1200, left: 0 },
      { durationMs: 300 },
    ).then((outcome) => {
      settled = true
      return outcome
    })

    await Promise.resolve()
    expect(settled).toBe(false)

    // Lưới an toàn = durationMs + ân hạn.
    await new Promise((resolve) => globalThis.setTimeout(resolve, 300 + 400 + 60))

    await expect(promise).resolves.toBe('done')
    expect(root.scrollTop).toBe(1200)
    expect(root.activeListenerCount()).toBe(0)
  })

  it('lắng nghe cả interruptTargets (document của iframe EPUB)', async () => {
    const root = new FakeScrollRoot()
    const frameDoc = new FakeEventTarget()
    const promise = animateAnnotationScroll(
      asRoot(root),
      { top: 3000, left: 0 },
      { interruptTargets: [frameDoc as unknown as EventTarget] },
    )

    await flushFrames(2, 16)
    frameDoc.emit('wheel')

    await expect(promise).resolves.toBe('cancelled')
    expect(frameDoc.activeListenerCount()).toBe(0)
  })
})
