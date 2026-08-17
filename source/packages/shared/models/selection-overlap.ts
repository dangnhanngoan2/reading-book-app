import { cfiRangesOverlap } from '../utils/epub-cfi.js'
import type {
  PdfFractionRect,
  PdfPendingSelection,
  PendingSelection,
  ReaderHighlight,
} from './reader-session.js'

/** Hai hình chữ nhật (tỉ lệ 0..1) có giao nhau không — chạm mép không tính. */
function rectsIntersect(a: PdfFractionRect, b: PdfFractionRect): boolean {
  return (
    a.x < b.x + b.width &&
    b.x < a.x + a.width &&
    a.y < b.y + b.height &&
    b.y < a.y + a.height
  )
}

/**
 * PDF không có CFI để so trùng, cũng không có chỉ số đoạn văn như bề mặt giả — chỉ có
 * hình học. Coi là chồng nhau khi **cùng trang** và có ít nhất một cặp rect giao nhau.
 */
function pdfSelectionOverlaps(
  selection: PdfPendingSelection,
  highlight: ReaderHighlight,
): boolean {
  if (highlight.source !== 'pdf') return false
  if (highlight.page !== selection.page) return false
  return highlight.rects.some((existing) =>
    selection.rects.some((candidate) => rectsIntersect(existing, candidate)),
  )
}

export function selectionHasHighlight(
  selection: PendingSelection,
  highlights: ReaderHighlight[],
): boolean {
  return findOverlappingHighlight(selection, highlights) !== undefined
}

export function findOverlappingHighlight(
  selection: PendingSelection,
  highlights: ReaderHighlight[],
): ReaderHighlight | undefined {
  if (selection.source === 'epub') {
    return highlights.find(
      (h) =>
        h.source === 'epub' && cfiRangesOverlap(h.cfiRange, selection.cfiRange),
    )
  }
  if (selection.source === 'pdf') {
    return highlights.find((h) => pdfSelectionOverlaps(selection, h))
  }
  return highlights.find(
    (h) =>
      h.source === 'fake' &&
      h.chapterIndex === selection.chapterIndex &&
      h.paragraphIndex === selection.paragraphIndex,
  )
}
