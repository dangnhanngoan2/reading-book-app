import type { ShelfId } from './ShelfSection'

/** Fixed SCR-01 order: Reading → Completed → Not started. */
export const LIBRARY_SHELVES: ReadonlyArray<{ id: ShelfId; title: string }> = [
  { id: 'reading', title: 'Reading' },
  { id: 'completed', title: 'Completed' },
  { id: 'not-started', title: 'Not started' },
]
