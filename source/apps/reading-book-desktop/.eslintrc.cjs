module.exports = {
  root: true,
  env: { browser: true, es2020: true },
  extends: [
    'eslint:recommended',
    'plugin:@typescript-eslint/recommended',
    'plugin:react-hooks/recommended',
  ],
  ignorePatterns: ['dist', '.eslintrc.cjs'],
  parser: '@typescript-eslint/parser',
  plugins: ['react-refresh'],
  overrides: [
    {
      // Quy ước đã chốt (project-context.md → React — Renderer): mỗi context
      // giữ `XProvider` + `useX` trong CÙNG một file, lặp y hệt ở 5/5 provider.
      // Đánh đổi có ý thức: sửa các file này thì Vite full-reload thay vì fast
      // refresh. Rule vẫn bật cho mọi file khác.
      files: ['src/chrome/*Context.tsx'],
      rules: { 'react-refresh/only-export-components': 'off' },
    },
  ],
  rules: {
    'react-refresh/only-export-components': [
      'warn',
      { allowConstantExport: true },
    ],
    // `_name` = cố ý không dùng (chữ ký callback / IPC handler bắt buộc có tham số).
    '@typescript-eslint/no-unused-vars': [
      'error',
      {
        args: 'after-used',
        argsIgnorePattern: '^_',
        varsIgnorePattern: '^_',
        caughtErrorsIgnorePattern: '^_',
      },
    ],
  },
}
