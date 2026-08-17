export type ReaderOpenStatusKind = 'idle' | 'loading' | 'error' | 'unsupported'

/** Loading / error / unsupported-format surface while opening a book from the library. */
export function ReaderOpenStatus({
  status,
  message,
  format,
  onRetry,
  onBack,
}: {
  status: ReaderOpenStatusKind
  message?: string | null
  /** Định dạng của cuốn đang mở — chỉ dùng cho `status="unsupported"`. */
  format?: string | null
  onRetry: () => void
  onBack: () => void
}) {
  const isError = status === 'error'
  const isUnsupported = status === 'unsupported'
  const isBusy = !isError && !isUnsupported

  // `unsupported` KHÔNG phải lỗi: file vẫn nguyên vẹn, chỉ là app chưa dựng được
  // renderer cho định dạng đó. Dùng giọng trung tính, không dùng màu cảnh báo đỏ.
  // Chuỗi UI của app là tiếng Anh — giữ nguyên quy ước đó ở cả nhánh không biết format.
  const unsupportedHeading = format
    ? `${format.toUpperCase()} reading is not available yet`
    : 'This format is not supported yet'

  return (
    <main className="flex min-h-0 flex-1 items-center justify-center px-6 py-10">
      <div className="flex max-w-md flex-col items-center gap-4 text-center">
        {isBusy ? (
          <div
            className="size-10 shrink-0 animate-spin rounded-full border-[3px] border-current/20 border-t-current text-lib-accent"
            aria-hidden
          />
        ) : isUnsupported ? (
          <div
            className="flex size-11 items-center justify-center rounded-full border border-lib-border bg-lib-surface text-lg font-bold text-lib-muted"
            aria-hidden
          >
            ?
          </div>
        ) : (
          <div
            className="flex size-11 items-center justify-center rounded-full border border-rose-400/35 bg-rose-500/10 text-lg font-bold text-rose-300"
            aria-hidden
          >
            !
          </div>
        )}
        <div>
          <h2 className="m-0 text-base font-semibold text-lib-text-strong">
            {isError
              ? 'Could not open this book'
              : isUnsupported
                ? unsupportedHeading
                : 'Opening book...'}
          </h2>
          <p className="mt-2 mb-0 text-sm leading-relaxed text-lib-muted">
            {isError
              ? (message ??
                'The file may be missing, damaged, or not readable. Try again or re-import the book.')
              : isUnsupported
                ? (message ??
                  'The file is safely stored in your library — only EPUB can be displayed for now. Support for other formats is coming.')
                : 'Preparing the reader and loading the local file.'}
          </p>
        </div>
        {isError || isUnsupported ? (
          <div className="flex flex-wrap items-center justify-center gap-2">
            {/* Thử lại chỉ có nghĩa với lỗi đọc — định dạng chưa hỗ trợ thì bấm bao
                nhiêu lần cũng vậy, nên không bày nút đó ra. */}
            {isError ? (
              <button
                className="h-10 cursor-pointer rounded-lg border border-lib-accent-ring bg-lib-accent-soft px-4 text-sm font-semibold text-lib-accent"
                type="button"
                onClick={onRetry}
              >
                Try again
              </button>
            ) : null}
            <button
              className="h-10 cursor-pointer rounded-lg border border-lib-border bg-lib-surface px-4 text-sm font-semibold text-lib-text"
              type="button"
              onClick={onBack}
            >
              Back to Library
            </button>
          </div>
        ) : null}
      </div>
    </main>
  )
}
