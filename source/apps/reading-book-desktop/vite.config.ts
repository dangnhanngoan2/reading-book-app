import { defineConfig } from 'vite'
import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import electron from 'vite-plugin-electron/simple'
import react from '@vitejs/plugin-react'

/**
 * VS Code (và Claude Code chạy trong nó) là app Electron, nên extension host đặt sẵn
 * `ELECTRON_RUN_AS_NODE=1` cho mọi tiến trình con. `vite-plugin-electron` spawn Electron
 * bằng `spawn(electronPath, argv, { stdio: 'inherit' })` — không truyền `env`, nên biến này
 * rơi thẳng xuống app: Electron khởi động như node thuần, `require('electron')` chỉ trả về
 * chuỗi đường dẫn và KHÔNG có cửa sổ nào mở ra.
 *
 * Xoá ở đây là điểm sớm nhất mà repo kiểm soát được: tiến trình Vite sạch thì mọi tiến
 * trình con nó spawn cũng sạch. Không ảnh hưởng gì khi chạy từ terminal thường (biến vốn
 * không tồn tại).
 */
delete process.env.ELECTRON_RUN_AS_NODE

// https://vitejs.dev/config/
export default defineConfig({
  resolve: {
    alias: {
      '@reading-book/shared': path.resolve(__dirname, '../../packages/shared'),
      '@reading-book/config': path.resolve(__dirname, '../../packages/config'),
      '@reading-book/domain': path.resolve(__dirname, '../../packages/domain'),
    },
  },
  optimizeDeps: {
    include: ['epubjs', 'jszip'],
    exclude: ['foliate-js'],
  },
  plugins: [
    tailwindcss(),
    react(),
    electron({
      main: {
        // Shortcut of `build.lib.entry`.
        entry: 'electron/main.ts',
        vite: {
          resolve: {
            alias: {
              '@reading-book/shared': path.resolve(__dirname, '../../packages/shared'),
              '@reading-book/config': path.resolve(__dirname, '../../packages/config'),
              '@reading-book/domain': path.resolve(__dirname, '../../packages/domain'),
            },
          },
          build: {
            rollupOptions: {
              external: ['better-sqlite3'],
            },
          },
        },
      },
      preload: {
        // Shortcut of `build.rollupOptions.input`.
        // Preload scripts may contain Web assets, so use the `build.rollupOptions.input` instead `build.lib.entry`.
        input: path.join(__dirname, 'electron/preload.ts'),
      },
      // Ployfill the Electron and Node.js API for Renderer process.
      // If you want use Node.js in Renderer process, the `nodeIntegration` needs to be enabled in the Main process.
      // See 👉 https://github.com/electron-vite/vite-plugin-electron-renderer
        // renderer: process.env.NODE_ENV === 'test'
        //   // https://github.com/electron-vite/vite-plugin-electron-renderer/issues/78#issuecomment-2053600808
        //   ? undefined
        //   : {},
    }),
  ],
})
