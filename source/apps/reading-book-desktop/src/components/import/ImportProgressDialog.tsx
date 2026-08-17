export type ImportProgressDialogProps = {
  open: boolean
  /** e.g. "Importing…" / "Downloading…" */
  status: string
  filename?: string
  /** 0–100 khi main báo được tổng số byte; bỏ trống → thanh vô định. */
  percent?: number
}

/**
 * UX-IMP progress — Importing / Downloading overlay (T2.10).
 *
 * Thanh tiến trình chạy theo số byte thật khi main gửi `import:progress`
 * (ngân sách P3), tự lùi về thanh vô định khi chưa biết tổng.
 * No Cancel: Main does not support abort in G2.
 */
export function ImportProgressDialog({
  open,
  status,
  filename,
  percent,
}: ImportProgressDialogProps) {
  if (!open) return null

  const determinate = typeof percent === 'number' && Number.isFinite(percent)
  const clamped = determinate ? Math.max(0, Math.min(100, percent)) : 0

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-busy="true"
        aria-live="polite"
        aria-label={status}
        className="w-full max-w-[420px] overflow-hidden rounded-xl border border-lib-border bg-lib-surface-strong shadow-[0_20px_48px_rgba(0,0,0,0.45)]"
      >
        {/*
          Chỉ MỘT chỉ báo động tại một thời điểm. Trước đây có cả vòng xoay lẫn thanh
          chạy — hai hoạt ảnh cùng lúc, và vòng xoay không mang thông tin gì mà thanh
          chưa nói. Giữ lại thanh vì nó chở được cả tiến độ thật lẫn trạng thái
          "đang làm, chưa biết bao lâu".
        */}
        <div className="flex items-center px-6 py-6">
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <div className="flex items-baseline justify-between gap-3">
              <p className="m-0 truncate text-sm font-semibold text-lib-text-strong">
                {status}
              </p>
              {/* `tabular-nums` để con số không giật ngang khi đổi chữ số. */}
              {determinate ? (
                <span className="shrink-0 font-mono text-xs tabular-nums text-lib-faint">
                  {clamped}%
                </span>
              ) : null}
            </div>
            {filename ? (
              <p className="m-0 truncate font-mono text-[11px] text-lib-faint">
                {filename}
              </p>
            ) : null}
            <div
              className="mt-1 h-1 w-full overflow-hidden rounded-sm bg-[rgba(51,65,85,0.3)]"
              role="progressbar"
              aria-label={status}
              {...(determinate
                ? { 'aria-valuenow': clamped, 'aria-valuemin': 0, 'aria-valuemax': 100 }
                : {})}
            >
              {determinate ? (
                <div
                  className="h-full rounded-sm bg-lib-accent shadow-[0_0_8px_rgba(245,158,11,0.45)] transition-[width] duration-150 ease-out"
                  style={{ width: `${clamped}%` }}
                />
              ) : (
                <div className="h-full w-1/3 rounded-sm bg-lib-accent shadow-[0_0_8px_rgba(245,158,11,0.45)] animate-import-indeterminate" />
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
