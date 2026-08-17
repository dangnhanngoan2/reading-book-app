import { describe, expect, it } from 'vitest'

import {
  annotationDtoToReaderHighlight,
  packPdfHighlightLocation,
  packReaderHighlightLocation,
  readerHighlightPageNumber,
  readerHighlightToAnnotationInput,
  unpackPdfHighlightLocation,
} from './highlight-persistence.js'
import { findOverlappingHighlight } from './selection-overlap.js'
import type {
  PdfPendingSelection,
  PdfReaderHighlight,
  ReaderHighlight,
} from './reader-session.js'

function makeHighlight(
  overrides: Partial<PdfReaderHighlight> = {},
): PdfReaderHighlight {
  return {
    source: 'pdf',
    id: 'hl-1',
    page: 4,
    rects: [{ x: 0.1, y: 0.2, width: 0.3, height: 0.04 }],
    selectedText: 'nguyên tắc giao tiếp',
    color: 'yellow',
    colorHex: '#f59e0b',
    chapterIndex: 3,
    status: 'None',
    isChecked: false,
    createdAt: '2026-08-17T00:00:00.000Z',
    updatedAt: '2026-08-17T00:00:00.000Z',
    ...overrides,
  }
}

describe('gói / mở vị trí highlight PDF', () => {
  it('đi trọn vòng, giữ đủ mọi rect của vùng chọn nhiều dòng', () => {
    const highlight = makeHighlight({
      rects: [
        { x: 0.1, y: 0.2, width: 0.8, height: 0.02 },
        { x: 0.1, y: 0.23, width: 0.8, height: 0.02 },
        { x: 0.1, y: 0.26, width: 0.35, height: 0.02 },
      ],
    })
    const packed = packPdfHighlightLocation(highlight)
    const unpacked = unpackPdfHighlightLocation(packed)

    expect(unpacked?.page).toBe(4)
    // Đây là lý do không dùng `Highlight.packLocation` (chỉ gói được hai đầu).
    expect(unpacked?.rects).toHaveLength(3)
    expect(unpacked?.rects[2]?.width).toBeCloseTo(0.35, 5)
  })

  it('làm tròn 5 chữ số để hàng DB không phình vì đuôi số thực', () => {
    const packed = packPdfHighlightLocation(
      makeHighlight({ rects: [{ x: 1 / 3, y: 0, width: 0.5, height: 0.1 }] }),
    )
    expect(packed).toContain('0.33333')
    expect(packed).not.toContain('0.3333333')
  })

  it('trả null với chuỗi của engine khác, không nhận nhầm', () => {
    expect(unpackPdfHighlightLocation('{"kind":"cfi"}')).toBeNull()
    expect(unpackPdfHighlightLocation('khong phai json')).toBeNull()
  })

  it('trả null khi dữ liệu hỏng — trang không hợp lệ hoặc không còn rect nào', () => {
    expect(
      unpackPdfHighlightLocation('{"kind":"pdf-highlight","v":1,"page":0,"rects":[]}'),
    ).toBeNull()
    expect(
      unpackPdfHighlightLocation(
        '{"kind":"pdf-highlight","v":1,"page":2,"rects":[[1,2,"x",4]]}',
      ),
    ).toBeNull()
  })

  it('`packReaderHighlightLocation` chọn đúng dạng cho nguồn pdf', () => {
    expect(packReaderHighlightLocation(makeHighlight())).toContain('pdf-highlight')
  })
})

describe('số trang khi lưu', () => {
  it('lấy thẳng từ `page`, không suy ra từ chapterIndex', () => {
    // chapterIndex cố tình lệch để lộ ra nếu code quay về suy diễn.
    expect(readerHighlightPageNumber(makeHighlight({ page: 9, chapterIndex: 0 }))).toBe(9)
  })
})

describe('đọc ngược từ hàng annotations', () => {
  it('khôi phục đúng highlight PDF, giữ màu và ghi chú', () => {
    const original = makeHighlight({ note: 'xem lại chỗ này' })
    const input = readerHighlightToAnnotationInput('book-1', original)

    const revived = annotationDtoToReaderHighlight({
      id: input.id,
      type: input.type,
      pageNumber: input.pageNumber,
      locationData: input.locationData,
      content: input.content,
      style: input.style,
      status: input.status,
      isChecked: input.isChecked,
      createdAt: input.createdAt,
      updatedAt: input.updatedAt,
    })

    expect(revived?.source).toBe('pdf')
    const pdf = revived as PdfReaderHighlight
    expect(pdf.page).toBe(4)
    expect(pdf.chapterIndex).toBe(3)
    expect(pdf.colorHex).toBe('#f59e0b')
    expect(pdf.note).toBe('xem lại chỗ này')
    expect(pdf.selectedText).toBe('nguyên tắc giao tiếp')
  })
})

describe('phát hiện chồng lấn trên PDF', () => {
  const selection: PdfPendingSelection = {
    source: 'pdf',
    page: 4,
    rects: [{ x: 0.15, y: 0.21, width: 0.2, height: 0.03 }],
    selectedText: 'giao tiếp',
    rect: {
      top: 0,
      left: 0,
      width: 10,
      height: 10,
      start: { top: 0, left: 0, lineHeight: 10 },
      end: { top: 0, left: 10, lineHeight: 10 },
    },
    chapterIndex: 3,
  }

  it('nhận ra khi giao nhau trên cùng trang', () => {
    const list: ReaderHighlight[] = [makeHighlight()]
    expect(findOverlappingHighlight(selection, list)?.id).toBe('hl-1')
  })

  it('cùng toạ độ nhưng KHÁC trang thì không tính là chồng', () => {
    const list: ReaderHighlight[] = [makeHighlight({ page: 5 })]
    expect(findOverlappingHighlight(selection, list)).toBeUndefined()
  })

  it('cùng trang nhưng rời nhau thì không tính là chồng', () => {
    const list: ReaderHighlight[] = [
      makeHighlight({ rects: [{ x: 0.6, y: 0.7, width: 0.2, height: 0.03 }] }),
    ]
    expect(findOverlappingHighlight(selection, list)).toBeUndefined()
  })

  it('không nhận nhầm highlight của EPUB', () => {
    const list: ReaderHighlight[] = [
      {
        source: 'epub',
        id: 'hl-epub',
        cfiRange: 'epubcfi(/6/4!/4/2)',
        locationStart: 'epubcfi(/6/4!/4/2)',
        locationEnd: 'epubcfi(/6/4!/4/2)',
        selectedText: 'x',
        color: 'yellow',
        colorHex: '#f59e0b',
        chapterIndex: 3,
        createdAt: '',
        updatedAt: '',
      },
    ]
    expect(findOverlappingHighlight(selection, list)).toBeUndefined()
  })
})
