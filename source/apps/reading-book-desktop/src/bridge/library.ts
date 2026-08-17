/** Typed wrappers for library:* IPC via window.api. */

export const libraryApi = {
  listBooks: () => window.api.library.listBooks(),
  getBook: (id: string) => window.api.library.getBook(id),
  openBookContent: (id: string) => window.api.library.openBookContent(id),
  markAsReading: (id: string) => window.api.library.markAsReading(id),
  setPageCount: (id: string, pageCount: number) =>
    window.api.library.setPageCount(id, pageCount),
  deleteBook: (id: string) => window.api.library.deleteBook(id),
}
