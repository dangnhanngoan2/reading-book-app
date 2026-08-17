import { describe, expect, it } from 'vitest'

import { CfiLocation, PageRectLocation, TextOffsetLocation } from '@reading-book/domain'
import {
  bookmarkDtoToReaderBookmark,
  isReaderBookmarkAtLocation,
  packReaderBookmarkLocation,
  readerBookmarkJumpLocation,
  resolveCurrentReaderBookmarkLocation,
} from './bookmark-persistence.js'
import type { ReaderBookmark } from './reader-session.js'

/** Đúng đường đi thật khi bấm nút đánh dấu: resolve → pack → lưu → đọc lại. */
function bookmarkAtCurrentPlace(options: {
  isEpubSurface: boolean
  chapterIndex: number
  pdfPage?: number
}): ReaderBookmark {
  const location = resolveCurrentReaderBookmarkLocation(options)
  if (!location) throw new Error('no location for current place')
  const dto = {
    id: 'bm-1',
    locationRef: packReaderBookmarkLocation(location, options.chapterIndex),
    label: 'Page 4',
    createdAt: '2026-08-17T00:00:00.000Z',
  }
  const bookmark = bookmarkDtoToReaderBookmark(dto)
  if (!bookmark) throw new Error('bookmark did not survive the round trip')
  return bookmark
}

describe('resolveCurrentReaderBookmarkLocation', () => {
  it('trả vị trí theo trang khi bề mặt là PDF', () => {
    const location = resolveCurrentReaderBookmarkLocation({
      isEpubSurface: false,
      chapterIndex: 0,
      pdfPage: 4,
    })
    expect(location).toBeInstanceOf(PageRectLocation)
    expect((location as PageRectLocation).page).toBe(4)
    // Không kèm rect: bookmark là "chỗ này", không phải một vùng chữ cụ thể.
    expect((location as PageRectLocation).rect).toBeUndefined()
  })

  it('ưu tiên vị trí EPUB, không đụng tới `pdfPage`', () => {
    const epubLocation = new CfiLocation('epubcfi(/6/4!/4/2/2)')
    const location = resolveCurrentReaderBookmarkLocation({
      isEpubSurface: true,
      chapterIndex: 3,
      epubLocation,
      pdfPage: 4,
    })
    expect(location).toBe(epubLocation)
  })

  it('giữ nguyên vị trí bề mặt giả khi không có trang PDF', () => {
    const location = resolveCurrentReaderBookmarkLocation({
      isEpubSurface: false,
      chapterIndex: 2,
    })
    expect(location).toBeInstanceOf(TextOffsetLocation)
    expect((location as TextOffsetLocation).blockId).toBe('fake:2')
  })
})

describe('bookmark PDF — lưu và so khớp phải cùng một dạng vị trí', () => {
  it('nhận ra chính trang vừa đánh dấu', () => {
    const bookmark = bookmarkAtCurrentPlace({
      isEpubSurface: false,
      chapterIndex: 3,
      pdfPage: 4,
    })
    const samePlace = resolveCurrentReaderBookmarkLocation({
      isEpubSurface: false,
      chapterIndex: 3,
      pdfPage: 4,
    })
    expect(samePlace).toBeDefined()
    expect(isReaderBookmarkAtLocation([bookmark], samePlace!)).toBe(true)
  })

  it('không nhận nhầm sang trang khác', () => {
    const bookmark = bookmarkAtCurrentPlace({
      isEpubSurface: false,
      chapterIndex: 3,
      pdfPage: 4,
    })
    const otherPage = resolveCurrentReaderBookmarkLocation({
      isEpubSurface: false,
      chapterIndex: 4,
      pdfPage: 5,
    })
    expect(isReaderBookmarkAtLocation([bookmark], otherPage!)).toBe(false)
  })

  /**
   * Lỗi thật đã gặp: chỗ LƯU truyền `pdfPage`, chỗ SO thì quên — thành ra so
   * `PageRectLocation` với `TextOffsetLocation` giả, không bao giờ khớp, và nút
   * đánh dấu trên PDF luôn hiện "chưa đánh dấu".
   */
  it('không khớp với vị trí bề mặt giả — đây chính là lỗi chỉ báo bookmark PDF', () => {
    const bookmark = bookmarkAtCurrentPlace({
      isEpubSurface: false,
      chapterIndex: 3,
      pdfPage: 4,
    })
    const fakeSurfacePlace = resolveCurrentReaderBookmarkLocation({
      isEpubSurface: false,
      chapterIndex: 3,
    })
    expect(isReaderBookmarkAtLocation([bookmark], fakeSurfacePlace!)).toBe(false)
  })

  it('nhảy tới bookmark trả về đúng số trang', () => {
    const bookmark = bookmarkAtCurrentPlace({
      isEpubSurface: false,
      chapterIndex: 3,
      pdfPage: 4,
    })
    const jump = readerBookmarkJumpLocation(bookmark)
    expect(jump).toBeInstanceOf(PageRectLocation)
    expect((jump as PageRectLocation).page).toBe(4)
  })
})
