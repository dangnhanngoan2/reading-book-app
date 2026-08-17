import { describe, expect, it } from 'vitest'

import { findPagesWithText, normalizeForSearch } from './pdf-find'
import type { PDFDocumentProxy } from './openPdfjs'

/** Tài liệu giả chỉ cần đủ phần `findPagesWithText` dùng tới. */
function fakeDoc(pages: string[]): PDFDocumentProxy {
  return {
    numPages: pages.length,
    getPage: async (pageNumber: number) => ({
      getTextContent: async () => ({
        items: (pages[pageNumber - 1] ?? '').split(' ').map((str) => ({ str })),
      }),
    }),
  } as unknown as PDFDocumentProxy
}

describe('normalizeForSearch', () => {
  it('bỏ dấu và hạ chữ thường', () => {
    expect(normalizeForSearch('Giao Tiếp')).toBe('giao tiep')
  })

  it('gõ không dấu vẫn khớp chữ có dấu', () => {
    expect(normalizeForSearch('nguyên tắc')).toContain(normalizeForSearch('nguyen tac'))
  })
})

describe('findPagesWithText', () => {
  const doc = fakeDoc([
    'Chương một nói về giao tiếp',
    'Không có gì ở đây',
    'giao tiếp lại xuất hiện và giao tiếp thêm lần nữa',
  ])

  it('trả đúng trang có khớp, theo thứ tự tăng dần', async () => {
    const hits = await findPagesWithText(doc, 'giao tiếp')
    expect(hits.map((h) => h.page)).toEqual([1, 3])
  })

  it('đếm đúng số lần khớp trên mỗi trang', async () => {
    const hits = await findPagesWithText(doc, 'giao tiếp')
    expect(hits.find((h) => h.page === 3)?.count).toBe(2)
  })

  it('tìm không dấu vẫn ra chữ có dấu', async () => {
    const hits = await findPagesWithText(doc, 'giao tiep')
    expect(hits.map((h) => h.page)).toEqual([1, 3])
  })

  it('không phân biệt hoa thường', async () => {
    const hits = await findPagesWithText(doc, 'GIAO TIẾP')
    expect(hits).toHaveLength(2)
  })

  it('truy vấn rỗng → không quét gì', async () => {
    expect(await findPagesWithText(doc, '   ')).toEqual([])
  })

  it('không có kết quả thì trả mảng rỗng', async () => {
    expect(await findPagesWithText(doc, 'chuỗi không tồn tại')).toEqual([])
  })

  it('dừng giữa chừng khi `shouldStop` bật — trả phần đã tìm được', async () => {
    let seen = 0
    const hits = await findPagesWithText(doc, 'giao tiếp', {
      shouldStop: () => {
        seen += 1
        return seen > 2 // cho quét trang 1–2 rồi dừng
      },
    })
    expect(hits.map((h) => h.page)).toEqual([1])
  })

  it('trang lỗi không làm hỏng cả lần tìm', async () => {
    const brokenDoc = {
      numPages: 2,
      getPage: async (pageNumber: number) => {
        if (pageNumber === 1) throw new Error('trang hỏng')
        return {
          getTextContent: async () => ({ items: [{ str: 'giao tiếp' }] }),
        }
      },
    } as unknown as PDFDocumentProxy

    const hits = await findPagesWithText(brokenDoc, 'giao tiếp')
    expect(hits.map((h) => h.page)).toEqual([2])
  })
})
