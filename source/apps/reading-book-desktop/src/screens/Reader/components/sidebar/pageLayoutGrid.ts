import { useCallback, useState } from 'react'

/** Column counts from zoomed-out (dense) to zoomed-in (large thumbnails). */
export const PAGE_LAYOUT_COLUMN_STEPS = [6, 4, 2, 1] as const

export type PageLayoutColumnCount = (typeof PAGE_LAYOUT_COLUMN_STEPS)[number]

export const PAGE_LAYOUT_DEFAULT_STEP = 2 // 2 columns

export function columnsForStep(step: number): PageLayoutColumnCount {
  const clamped = Math.min(
    Math.max(step, 0),
    PAGE_LAYOUT_COLUMN_STEPS.length - 1,
  )
  return PAGE_LAYOUT_COLUMN_STEPS[clamped]!
}

export type PageLayoutGridState = {
  columns: PageLayoutColumnCount
  step: number
  zoomIn: () => void
  zoomOut: () => void
  canZoomIn: boolean
  canZoomOut: boolean
}

/** Thumbnail grid zoom state — lives beside the grid math, not in the panel. */
export function usePageLayoutGrid(
  initialStep = PAGE_LAYOUT_DEFAULT_STEP,
): PageLayoutGridState {
  const [step, setStep] = useState(initialStep)

  const zoomIn = useCallback(() => {
    setStep((current) => Math.max(0, current - 1))
  }, [])

  const zoomOut = useCallback(() => {
    setStep((current) =>
      Math.min(PAGE_LAYOUT_COLUMN_STEPS.length - 1, current + 1),
    )
  }, [])

  const columns = columnsForStep(step)

  return {
    columns,
    step,
    zoomIn,
    zoomOut,
    canZoomIn: step > 0,
    canZoomOut: step < PAGE_LAYOUT_COLUMN_STEPS.length - 1,
  }
}
