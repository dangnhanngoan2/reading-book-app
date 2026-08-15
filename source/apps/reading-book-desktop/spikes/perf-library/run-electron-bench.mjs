/**
 * Launcher cho `electron-bench.cjs`.
 *
 * Vì sao cần launcher riêng thay vì `npx electron electron-bench.cjs`:
 *
 *  - `better-sqlite3` được `electron-builder install-app-deps` build theo ABI của Electron
 *    (39.8.10 → ABI 140), nên phải nạp bằng chính binary Electron.
 *  - Nhưng bench chỉ đụng SQLite, không cần cửa sổ nào. Mở GUI thật thì trên máy/phiên
 *    không có màn hình sẽ treo. Đặt `ELECTRON_RUN_AS_NODE=1` giữ đúng ABI mà chạy như
 *    node thuần → headless, thoát sạch.
 *  - Đặt biến ở đây (không phụ thuộc shell) nên chạy giống nhau ở Terminal, VS Code hay CI.
 *
 * Dùng:
 *   npm run spike:perf:library:electron
 *   npm run spike:perf:library:electron -- --books=1000 --runs=5
 */

import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const require = createRequire(import.meta.url)

/** Package `electron` export thẳng đường dẫn binary — không phụ thuộc biến môi trường. */
function resolveElectronBinary() {
  const resolved = require('electron')
  if (typeof resolved !== 'string' || resolved.length === 0) {
    throw new Error(
      `Không lấy được đường dẫn Electron (nhận: ${typeof resolved}). Chạy \`npm install\` ở source/ trước.`,
    )
  }
  return resolved
}

let electronBinary
try {
  electronBinary = resolveElectronBinary()
} catch (error) {
  console.error(`[spike:perf:library:electron] ${error.message}`)
  process.exit(1)
}

const child = spawn(electronBinary, [path.join(here, 'electron-bench.cjs'), ...process.argv.slice(2)], {
  stdio: 'inherit',
  // Chốt biến tại đây: shell gọi vào có đặt sẵn hay không đều ra cùng một kết quả.
  env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
})

child.on('error', (error) => {
  console.error(`[spike:perf:library:electron] Không chạy được ${electronBinary}: ${error.message}`)
  process.exit(1)
})

child.on('exit', (code, signal) => {
  if (signal) {
    console.error(`[spike:perf:library:electron] Bị kết thúc bởi tín hiệu ${signal}`)
    process.exit(1)
  }
  process.exit(code ?? 0)
})
