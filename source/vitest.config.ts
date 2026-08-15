import path from 'node:path'
import { defineConfig } from 'vitest/config'

/**
 * Unit test cho `packages/*` — TypeScript thuần, không phụ thuộc Electron/native.
 *
 * Có bao gồm thêm một số module **thuần Node** của desktop app (`electron/files`,
 * `electron/adapters`, `src/reader`): đây là logic thuần (băm/copy, canh tâm cuộn,
 * easing animation) không import Electron/better-sqlite3 nên chạy được ngoài runtime
 * Electron. Các module *có* phụ thuộc Electron/native (ipc, persistence, main) vẫn
 * nằm ngoài phạm vi test theo chính sách trong `_bmad-output/project-context.md`.
 */
export default defineConfig({
  resolve: {
    alias: {
      '@reading-book/domain': path.resolve(__dirname, 'packages/domain'),
      '@reading-book/shared': path.resolve(__dirname, 'packages/shared'),
      '@reading-book/config': path.resolve(__dirname, 'packages/config'),
    },
  },
  test: {
    include: [
      'packages/**/*.test.ts',
      'apps/reading-book-desktop/electron/files/**/*.test.ts',
      'apps/reading-book-desktop/electron/adapters/**/*.test.ts',
      'apps/reading-book-desktop/src/reader/**/*.test.ts',
    ],
    exclude: ['**/node_modules/**'],
    environment: 'node',
  },
})
