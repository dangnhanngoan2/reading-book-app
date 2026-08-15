import { describe, expect, it } from 'vitest'

import { readerChromeInsets, type ChromeInsetRect } from './annotationJump'

/**
 * `readerChromeInsets` đo **phần giao** giữa chrome và vùng cuộn, không phải
 * chiều cao thanh chrome.
 *
 * Vì sao quan trọng: `ReaderShell` đã đặt `paddingTop` bằng chiều cao topbar khi
 * chrome hiện, nên vùng đọc **đã nằm dưới** topbar — nếu trừ thêm chiều cao
 * topbar thì thành đếm hai lần và ghi chú bị canh lệch xuống dưới. `ReaderFooter`
 * (`fixed bottom-0`) thì không có padding-bottom tương ứng nên nó che thật.
 *
 * Đo giao khiến cả hai trường hợp tự đúng mà không cần giả định thanh nằm ở đâu —
 * điều này quan trọng vì topbar `absolute top-0` có gốc toạ độ là `ReaderShell`,
 * nằm dưới AppTitlebar + AppMenubar, nên `rect.top` của nó **không** bằng 0.
 */

const TOPBAR_HEIGHT = 68
const FOOTER_HEIGHT = 40
/** ReaderShell bắt đầu dưới AppTitlebar (36px) + AppMenubar (~38px). */
const SHELL_TOP = 74
const VIEWPORT_BOTTOM = 800

type FakeChromeElement = {
  dataset: { readerChrome: string }
  getBoundingClientRect: () => { top: number; bottom: number; height: number }
}

function chromeEl(
  position: 'top' | 'bottom',
  rect: { top: number; height: number },
): FakeChromeElement {
  return {
    dataset: { readerChrome: position },
    getBoundingClientRect: () => ({
      top: rect.top,
      bottom: rect.top + rect.height,
      height: rect.height,
    }),
  }
}

function fakeDoc(elements: FakeChromeElement[]): Document {
  return {
    documentElement: { clientHeight: VIEWPORT_BOTTOM },
    querySelectorAll: () => elements,
  } as unknown as Document
}

const topbarShown = chromeEl('top', { top: SHELL_TOP, height: TOPBAR_HEIGHT })
/** Ẩn = `-translate-y-full` ⇒ dịch lên đúng một chiều cao. */
const topbarHidden = chromeEl('top', {
  top: SHELL_TOP - TOPBAR_HEIGHT,
  height: TOPBAR_HEIGHT,
})
const footer = chromeEl('bottom', {
  top: VIEWPORT_BOTTOM - FOOTER_HEIGHT,
  height: FOOTER_HEIGHT,
})

/** Vùng cuộn khi chrome hiện: ReaderShell đã đẩy nó xuống dưới topbar. */
const rootWithChromeShown: ChromeInsetRect = {
  top: SHELL_TOP + TOPBAR_HEIGHT,
  bottom: VIEWPORT_BOTTOM,
}
/** Vùng cuộn khi chrome ẩn: padding về 0, nội dung bắt đầu ngay dưới menubar. */
const rootWithChromeHidden: ChromeInsetRect = {
  top: SHELL_TOP,
  bottom: VIEWPORT_BOTTOM,
}

describe('readerChromeInsets', () => {
  it('không có chrome nào → inset bằng 0', () => {
    expect(readerChromeInsets(fakeDoc([]), rootWithChromeShown)).toEqual({
      insetTop: 0,
      insetBottom: 0,
    })
  })

  it('topbar HIỆN: vùng đọc đã được padding đẩy xuống → không trừ thêm (chống đếm hai lần)', () => {
    const insets = readerChromeInsets(fakeDoc([topbarShown]), rootWithChromeShown)
    expect(insets.insetTop).toBe(0)
  })

  it('topbar ẨN: đã dịch lên khỏi vùng đọc → cũng không trừ gì', () => {
    const insets = readerChromeInsets(fakeDoc([topbarHidden]), rootWithChromeHidden)
    expect(insets.insetTop).toBe(0)
  })

  it('footer `fixed bottom-0` che thật vùng đọc → trừ đúng chiều cao của nó', () => {
    const insets = readerChromeInsets(fakeDoc([footer]), rootWithChromeShown)
    expect(insets.insetBottom).toBe(FOOTER_HEIGHT)
  })

  it('layout thật (topbar hiện + footer) → chỉ trừ footer', () => {
    const insets = readerChromeInsets(
      fakeDoc([topbarShown, footer]),
      rootWithChromeShown,
    )
    expect(insets).toEqual({ insetTop: 0, insetBottom: FOOTER_HEIGHT })
  })

  it('nếu chrome THẬT SỰ chồng lên vùng cuộn thì mới trừ đúng phần chồng', () => {
    // Vùng cuộn bắt đầu ngay dưới menubar trong khi topbar vẫn đang hiện.
    const insets = readerChromeInsets(fakeDoc([topbarShown]), rootWithChromeHidden)
    expect(insets.insetTop).toBe(TOPBAR_HEIGHT)
  })

  it('không bao giờ trừ quá chiều cao vùng cuộn', () => {
    const tinyRoot: ChromeInsetRect = { top: 100, bottom: 130 }
    const insets = readerChromeInsets(
      fakeDoc([
        chromeEl('top', { top: 0, height: 500 }),
        chromeEl('bottom', { top: 0, height: 500 }),
      ]),
      tinyRoot,
    )
    expect(insets.insetTop).toBeLessThanOrEqual(30)
    expect(insets.insetBottom).toBeLessThanOrEqual(30)
  })

  it('bỏ qua thanh có chiều cao 0 (chưa layout)', () => {
    const insets = readerChromeInsets(
      fakeDoc([chromeEl('top', { top: 0, height: 0 })]),
      rootWithChromeHidden,
    )
    expect(insets.insetTop).toBe(0)
  })
})
