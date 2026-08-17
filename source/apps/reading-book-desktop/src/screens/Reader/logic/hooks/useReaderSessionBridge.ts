import { useCallback, useEffect, type MutableRefObject, type RefObject } from 'react'
import { useNavigate } from 'react-router-dom'
import type { CfiLocation, PageRectLocation } from '@reading-book/domain'
import type { EpubRendererApi } from '../../../../reader/renderers/epub'
import {
  encodePdfLocation,
  type PdfRendererApi,
} from '../../../../reader/renderers/pdf'
import type { ReadingPrefs } from '../../components'
import {
  useReadingSessionAutosave,
  type SessionLatestSnapshot,
} from '../session/useReadingSessionAutosave'

type UseReaderSessionBridgeOptions = {
  bookId: string | undefined
  epubApiRef: RefObject<EpubRendererApi | null>
  /** API của `PdfRenderer`; `null` khi bề mặt không phải PDF. */
  pdfApiRef: RefObject<PdfRendererApi | null>
  prefsRef: MutableRefObject<ReadingPrefs>
  prefsDirtyRef: MutableRefObject<boolean>
  clearHighlightHandlesRef: MutableRefObject<() => void>
  prefs: ReadingPrefs
  sessionLoadStatus: 'loading' | 'ready'
}

export function useReaderSessionBridge({
  bookId,
  epubApiRef,
  pdfApiRef,
  prefsRef,
  prefsDirtyRef,
  clearHighlightHandlesRef,
  prefs,
  sessionLoadStatus,
}: UseReaderSessionBridgeOptions) {
  const navigate = useNavigate()

  /**
   * Vị trí + nhãn + typography ngay tại thời điểm gọi.
   *
   * Phải hỏi **đúng engine đang dựng**: `flush()` (rời Reader / ẩn cửa sổ / thoát app)
   * lấy ảnh chụp này đè lên bản đang chờ ghi. Chỉ đọc `epubApiRef` thì với PDF nó trả
   * về ảnh chụp rỗng và nuốt mất trang vừa đọc trong khoảng debounce.
   */
  const getLatestSessionSnapshot = useCallback((): SessionLatestSnapshot | null => {
    const readingPrefs = prefsRef.current
    const theme = prefsDirtyRef.current
      ? {
          fontSize: readingPrefs.fontSize,
          fontFamily: readingPrefs.fontFamily,
          fontWeight: String(readingPrefs.fontWeight),
          lineHeight: readingPrefs.lineHeight,
          textAlign: readingPrefs.textAlign,
          layoutMode: readingPrefs.layout,
          pageTurnMode: readingPrefs.pageMode,
          marginsEnabled: readingPrefs.marginEnabled,
          marginPreset: readingPrefs.margin,
          isLandscape: readingPrefs.layout !== 'single',
        }
      : {}

    const pdf = pdfApiRef.current
    if (pdf) {
      const nav = pdf.getNavState()
      return {
        location: nav ? encodePdfLocation(nav.pageCurrent) : undefined,
        meta: {
          label: nav?.label,
          percent: Math.round((nav?.progress ?? 0) * 100),
        },
        theme,
      }
    }

    const api = epubApiRef.current
    const nav = api?.getNavState()
    return {
      location: api?.getCurrentLocation(),
      meta: {
        label: nav?.label,
        percent: Math.round((nav?.progress ?? 0) * 100),
      },
      theme,
    }
  }, [epubApiRef, pdfApiRef, prefsDirtyRef, prefsRef])

  const { noteLocation, noteSettingsChange, flush: flushSession } =
    useReadingSessionAutosave({
      bookId,
      getLatest: getLatestSessionSnapshot,
    })

  const handleEpubLocationChange = useCallback(
    (location: CfiLocation) => {
      clearHighlightHandlesRef.current()
      const latest = getLatestSessionSnapshot()
      const readingPrefs = prefsRef.current
      const nav = epubApiRef.current?.getNavState()
      noteLocation(
        location,
        {
          label: latest?.meta.label ?? nav?.label,
          percent:
            latest?.meta.percent ??
            Math.round((nav?.progress ?? 0) * 100),
        },
        latest?.theme ?? {
          fontSize: readingPrefs.fontSize,
          fontFamily: readingPrefs.fontFamily,
          fontWeight: String(readingPrefs.fontWeight),
          lineHeight: readingPrefs.lineHeight,
          textAlign: readingPrefs.textAlign,
          layoutMode: readingPrefs.layout,
          pageTurnMode: readingPrefs.pageMode,
          marginsEnabled: readingPrefs.marginEnabled,
          marginPreset: readingPrefs.margin,
          isLandscape: readingPrefs.layout !== 'single',
        },
      )
    },
    [
      clearHighlightHandlesRef,
      epubApiRef,
      getLatestSessionSnapshot,
      noteLocation,
      prefsRef,
    ],
  )

  /**
   * `PdfRenderer` báo trang sau khi ngừng cuộn — cùng đường ghi với EPUB, chỉ khác
   * dạng `Location`. Nhãn lấy thẳng từ `location.page` chứ không từ nav state, để
   * nhãn và vị trí không bao giờ lệch nhau một nhịp.
   */
  const handlePdfLocationChange = useCallback(
    (location: PageRectLocation) => {
      clearHighlightHandlesRef.current()
      const latest = getLatestSessionSnapshot()
      noteLocation(
        location,
        {
          label: `Page ${location.page}`,
          percent: latest?.meta.percent ?? 0,
        },
        latest?.theme ?? {},
      )
    },
    [clearHighlightHandlesRef, getLatestSessionSnapshot, noteLocation],
  )

  const leaveToLibrary = useCallback(async () => {
    await flushSession()
    navigate('/library')
  }, [flushSession, navigate])

  useEffect(() => {
    if (sessionLoadStatus !== 'ready' || !prefsDirtyRef.current) return
    noteSettingsChange()
  }, [noteSettingsChange, prefs, prefsDirtyRef, sessionLoadStatus])

  return {
    getLatestSessionSnapshot,
    noteLocation,
    noteSettingsChange,
    flushSession,
    handleEpubLocationChange,
    handlePdfLocationChange,
    leaveToLibrary,
  }
}
