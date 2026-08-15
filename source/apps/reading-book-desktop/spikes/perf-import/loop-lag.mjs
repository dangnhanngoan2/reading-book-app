/**
 * Đo độ trễ event loop để lượng hoá P2 (§4): "main process bị chặn liên tục bao lâu".
 *
 * Cách đo: hẹn `setTimeout(fn, TICK_MS)` lặp lại; nếu vòng lặp bị chặn bởi CPU
 * đồng bộ (ví dụ `hash.update`), thời gian thực tế sẽ vượt TICK_MS — phần vượt
 * chính là khoảng thời gian event loop không phản hồi.
 */

const TICK_MS = 5

export function startLoopLagProbe() {
  const samples = []
  let last = process.hrtime.bigint()
  let stopped = false

  const tick = () => {
    if (stopped) return
    const now = process.hrtime.bigint()
    const elapsedMs = Number(now - last) / 1e6
    const blockedMs = Math.max(0, elapsedMs - TICK_MS)
    samples.push(blockedMs)
    last = now
    timer = setTimeout(tick, TICK_MS)
  }

  let timer = setTimeout(tick, TICK_MS)
  if (typeof timer.unref === 'function') timer.unref()

  return () => {
    stopped = true
    clearTimeout(timer)
    const sorted = [...samples].sort((a, b) => a - b)
    const p = (q) => (sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))] : 0)
    return {
      samples: samples.length,
      maxBlockMs: sorted.length ? sorted[sorted.length - 1] : 0,
      p95BlockMs: p(0.95),
      blocksOver50ms: samples.filter((s) => s > 50).length,
      blocksOver100ms: samples.filter((s) => s > 100).length,
      totalBlockedMs: samples.reduce((a, b) => a + b, 0),
    }
  }
}
