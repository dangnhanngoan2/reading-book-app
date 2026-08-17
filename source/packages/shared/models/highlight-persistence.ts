/**

 * Map reader highlights ↔ generic `annotations` rows (T5.2).

 */



import {

  CfiLocation,

  Highlight,

  TextOffsetLocation,

} from '@reading-book/domain'

import {

  cfiChapterSignature,

  spineIndexFromCfiPath,

  splitCfiRange,

} from '../utils/epub-cfi.js'

import {

  highlightColorFromHex,

  type EpubReaderHighlight,

  type FakeReaderHighlight,

  type PdfFractionRect,

  type PdfReaderHighlight,

  type ReaderAnnotationStatus,

  type ReaderHighlight,

} from './reader-session.js'



const FAKE_BLOCK_RE = /^fake:(\d+):(\d+)$/



const DEFAULT_HIGHLIGHT_COLOR_HEX = '#f59e0b'



type AnnotationStyleLike = Record<string, unknown>



type AnnotationDtoLike = {

  id: string

  type: string

  /** 1-based UI / spine page from `annotations.page_number`. */

  pageNumber?: number

  locationData: string

  content?: string

  style: AnnotationStyleLike

  status: string

  isChecked: boolean

  createdAt: string

  updatedAt: string

}



export type HighlightAnnotationInput = {

  bookId: string

  id: string

  type: 'highlight'

  pageNumber: number

  locationData: string

  content: string

  style: { colorHex: string; note?: string }

  status: ReaderAnnotationStatus

  isChecked: boolean

  createdAt: string

  updatedAt: string

}



/** Persist / list grouping page — 1-based from reader `chapterIndex`. */

export function readerHighlightPageNumber(h: ReaderHighlight): number {

  // PDF có số trang thật, không phải suy ra từ `chapterIndex`.

  if (h.source === 'pdf') return Math.max(1, Math.floor(h.page))


  return Math.max(1, Math.floor(h.chapterIndex) + 1)

}



/**

 * Hydrate list/group page from DB `page_number`, with CFI spine fallback when

 * older rows were incorrectly saved as page 1.

 */

export function chapterIndexFromAnnotationDto(

  pageNumber: number | undefined,

  cfi?: string,

): number {

  const fromPage =

    typeof pageNumber === 'number' && Number.isFinite(pageNumber)

      ? Math.max(0, Math.floor(pageNumber) - 1)

      : 0

  if (fromPage > 0) return fromPage

  if (cfi) {

    const fromCfi = spineIndexFromCfiPath(cfi)

    if (fromCfi != null && fromCfi > 0) return fromCfi

  }

  return fromPage

}



/**

 * Phong bì `locationData` cho highlight PDF.

 *

 * Không dùng `Highlight.packLocation` như EPUB vì cách đó chỉ gói được **hai** đầu

 * `Location`, trong khi một vùng chọn PDF trải nhiều dòng = nhiều rect; gói hai đầu là

 * mất các rect ở giữa. `AnnotationDto.locationData` vốn được đặc tả là "packed

 * start|end Location, CFI, **hoặc JSON geometry**" nên dạng này hợp lệ.

 *

 * Toạ độ là **tỉ lệ 0..1 của khổ trang**, làm tròn 5 chữ số — đủ chính xác dưới một

 * pixel ở khổ A4 phóng 400%, mà hàng DB không phình vì đuôi số thực.

 */

const PDF_HIGHLIGHT_KIND = 'pdf-highlight'

const PDF_RECT_PRECISION = 1e5



type PackedPdfRect = [x: number, y: number, width: number, height: number]



type PdfHighlightLocationPlain = {

  kind: typeof PDF_HIGHLIGHT_KIND

  v: 1

  page: number

  rects: PackedPdfRect[]

}



function roundFraction(value: number): number {

  return Math.round(value * PDF_RECT_PRECISION) / PDF_RECT_PRECISION

}



export function packPdfHighlightLocation(h: PdfReaderHighlight): string {

  const plain: PdfHighlightLocationPlain = {

    kind: PDF_HIGHLIGHT_KIND,

    v: 1,

    page: h.page,

    rects: h.rects.map((r) => [

      roundFraction(r.x),

      roundFraction(r.y),

      roundFraction(r.width),

      roundFraction(r.height),

    ]),

  }

  return JSON.stringify(plain)

}



function isPackedPdfRect(value: unknown): value is PackedPdfRect {

  return (

    Array.isArray(value) &&

    value.length === 4 &&

    value.every((n) => typeof n === 'number' && Number.isFinite(n))

  )

}



/** `null` khi chuỗi không phải highlight PDF — caller sẽ thử các dạng còn lại. */

export function unpackPdfHighlightLocation(

  raw: string,

): { page: number; rects: PdfFractionRect[] } | null {

  if (!raw.includes(PDF_HIGHLIGHT_KIND)) return null

  let parsed: unknown

  try {

    parsed = JSON.parse(raw)

  } catch {

    return null

  }

  if (typeof parsed !== 'object' || parsed === null) return null

  const data = parsed as Partial<PdfHighlightLocationPlain>

  if (data.kind !== PDF_HIGHLIGHT_KIND) return null

  if (typeof data.page !== 'number' || !Number.isFinite(data.page) || data.page < 1) {

    return null

  }

  if (!Array.isArray(data.rects)) return null



  const rects = data.rects

    .filter(isPackedPdfRect)

    .map(([x, y, width, height]) => ({ x, y, width, height }))

  if (rects.length === 0) return null

  return { page: Math.floor(data.page), rects }

}



export function packReaderHighlightLocation(h: ReaderHighlight): string {

  if (h.source === 'epub') {

    return Highlight.packLocation(

      new CfiLocation(h.cfiRange || h.locationStart),

      new CfiLocation(h.locationEnd || h.locationStart || h.cfiRange),

    )

  }

  if (h.source === 'pdf') {

    return packPdfHighlightLocation(h)

  }

  const blockId = `fake:${h.chapterIndex}:${h.paragraphIndex}`

  return Highlight.packLocation(

    new TextOffsetLocation(0, blockId),

    new TextOffsetLocation(Math.max(0, h.selectedText.length), blockId),

  )

}



export function readerHighlightToAnnotationInput(

  bookId: string,

  h: ReaderHighlight,

): HighlightAnnotationInput {

  return {

    bookId,

    id: h.id,

    type: 'highlight',

    pageNumber: readerHighlightPageNumber(h),

    locationData: packReaderHighlightLocation(h),

    content: h.selectedText,

    style: {

      colorHex: h.colorHex,

      ...(h.note?.trim() ? { note: h.note.trim() } : {}),

    },

    status: h.status ?? 'None',

    isChecked: h.isChecked ?? false,

    createdAt: h.createdAt,

    updatedAt: h.updatedAt,

  }

}



function styleString(style: AnnotationStyleLike, key: string): string | undefined {

  const value = style[key]

  return typeof value === 'string' && value.trim() ? value.trim() : undefined

}



function readerStatus(value: string): ReaderAnnotationStatus {

  return value === 'Review' || value === 'Done' ? value : 'None'

}



export function annotationDtoToReaderHighlight(

  dto: AnnotationDtoLike,

): ReaderHighlight | null {

  if (dto.type !== 'highlight') return null

  try {

    // Thử dạng PDF trước: `Highlight.unpackLocation` không hiểu JSON geometry và sẽ

    // ném, rơi vào nhánh catch trả `null` — highlight PDF sẽ biến mất khỏi danh sách.

    const pdfLocation = unpackPdfHighlightLocation(dto.locationData)

    if (pdfLocation) {

      const style = dto.style ?? {}

      const colorHex =

        styleString(style, 'colorHex')?.toLowerCase() ?? DEFAULT_HIGHLIGHT_COLOR_HEX

      const hl: PdfReaderHighlight = {

        source: 'pdf',

        id: dto.id,

        page: pdfLocation.page,

        rects: pdfLocation.rects,

        selectedText: dto.content ?? '',

        color: highlightColorFromHex(colorHex),

        colorHex,

        chapterIndex: Math.max(0, pdfLocation.page - 1),

        status: readerStatus(dto.status),

        isChecked: dto.isChecked,

        createdAt: dto.createdAt,

        updatedAt: dto.updatedAt,

      }

      const note = styleString(style, 'note')

      if (note) hl.note = note

      return hl

    }



    const { start, end } = Highlight.unpackLocation(dto.locationData)

    const style = dto.style ?? {}

    const colorHex =

      styleString(style, 'colorHex')?.toLowerCase() ?? DEFAULT_HIGHLIGHT_COLOR_HEX

    const color = highlightColorFromHex(colorHex)

    const note = styleString(style, 'note')

    const selectedText = dto.content ?? ''

    const status = readerStatus(dto.status)

    const isChecked = dto.isChecked

    const createdAt = dto.createdAt

    const updatedAt = dto.updatedAt



    if (start instanceof CfiLocation && end instanceof CfiLocation) {

      const cfiRange = start.cfi.trim()

      if (!cfiRange || !cfiChapterSignature(cfiRange)) return null

      const split = splitCfiRange(cfiRange)

      const hl: EpubReaderHighlight = {

        source: 'epub',

        id: dto.id,

        cfiRange,

        locationStart: split.locationStart || cfiRange,

        locationEnd: split.locationEnd || end.cfi || cfiRange,

        selectedText,

        color,

        colorHex,

        chapterIndex: chapterIndexFromAnnotationDto(dto.pageNumber, cfiRange),

        note,

        status,

        isChecked,

        createdAt,

        updatedAt,

      }

      return hl

    }



    if (start instanceof TextOffsetLocation) {

      const match = start.blockId?.match(FAKE_BLOCK_RE)

      const fromBlock = match ? Number(match[1]) : NaN

      const chapterIndex = Number.isFinite(fromBlock)

        ? fromBlock

        : chapterIndexFromAnnotationDto(dto.pageNumber)

      const paragraphIndex = match ? Number(match[2]) : 0

      const hl: FakeReaderHighlight = {

        source: 'fake',

        id: dto.id,

        chapterIndex,

        paragraphIndex,

        selectedText,

        color,

        colorHex,

        note,

        status,

        isChecked,

        createdAt,

        updatedAt,

      }

      return hl

    }



    return null

  } catch {

    return null

  }

}



/** Prefer a jumpable CFI: locationStart, else cfiRange. */

export function epubJumpCfi(h: EpubReaderHighlight): string {

  return h.locationStart?.trim() || h.cfiRange.trim()

}


