import { describe, expect, it } from 'vitest'
import { CfiLocation, Location, PageRectLocation } from '@reading-book/domain'

import {
  decodePdfPage,
  encodePdfLocation,
  parsePdfResumePage,
} from './page-rect-codec'

describe('encodePdfLocation', () => {
  it('dựng vị trí chỉ có số trang', () => {
    const location = encodePdfLocation(7)
    expect(location).toBeInstanceOf(PageRectLocation)
    expect(location.page).toBe(7)
    expect(location.rect).toBeUndefined()
  })

  it('giữ rect theo tỉ lệ 0..1', () => {
    const location = encodePdfLocation(3, {
      x: 0.1,
      y: 0.2,
      width: 0.3,
      height: 0.4,
    })
    expect(location.rect?.x).toBe(0.1)
    expect(location.rect?.height).toBe(0.4)
  })

  it('từ chối số trang không hợp lệ (domain tự canh)', () => {
    expect(() => encodePdfLocation(0)).toThrow()
    expect(() => encodePdfLocation(Number.NaN)).toThrow()
  })
})

describe('decodePdfPage', () => {
  it('đọc được số trang từ vị trí PDF', () => {
    expect(decodePdfPage(new PageRectLocation(12))).toBe(12)
  })

  it('vị trí của EPUB thì trả undefined, không nhận nhầm', () => {
    expect(decodePdfPage(new CfiLocation('epubcfi(/6/4!/4/2)'))).toBeUndefined()
  })
})

describe('parsePdfResumePage', () => {
  it('đi trọn vòng qua chuỗi lưu trong DB', () => {
    const raw = encodePdfLocation(42).toString()
    expect(parsePdfResumePage(raw)).toBe(42)
  })

  it('chuỗi rỗng / thiếu → undefined', () => {
    expect(parsePdfResumePage(undefined)).toBeUndefined()
    expect(parsePdfResumePage('   ')).toBeUndefined()
  })

  it('CFI của EPUB trong cùng cột DB → undefined, không nổ', () => {
    const raw = new CfiLocation('epubcfi(/6/4!/4/2)').toString()
    expect(parsePdfResumePage(raw)).toBeUndefined()
  })

  it('dữ liệu hỏng → undefined chứ không ném (mở sách vẫn phải chạy)', () => {
    expect(parsePdfResumePage('{ khong phai json')).toBeUndefined()
    expect(parsePdfResumePage('{"kind":"khong-biet"}')).toBeUndefined()
    expect(parsePdfResumePage('{"kind":"page-rect","page":0}')).toBeUndefined()
  })

  it('vị trí PDF vẫn revive được bằng Location.parse chung', () => {
    const raw = encodePdfLocation(5).toString()
    expect(Location.parse(raw)).toBeInstanceOf(PageRectLocation)
  })
})
