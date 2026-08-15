---
project_name: 'Reading Book App'
user_name: 'Admin'
date: '2026-08-15'
sections_completed:
  [
    'technology_stack',
    'version_constraints',
    'language_rules',
    'framework_rules',
    'testing_rules',
    'quality_style_rules',
    'workflow_rules',
    'critical_rules',
  ]
status: 'complete'
rule_count: 103
existing_patterns_found: 8
optimized_for_llm: true
---

# Project Context for AI Agents

_File này chứa các quy tắc và pattern bắt buộc mà AI agent phải tuân theo khi viết code trong project này. Tập trung vào những chi tiết **không hiển nhiên** mà agent dễ bỏ sót._

---

## Technology Stack & Versions

### Monorepo

npm workspaces tại `source/` — `apps/*` + `packages/*`. Root package: `reading-book-workspace` (private).
5 workspace: `apps/reading-book-desktop`, `apps/reading-book-mobile`, `packages/config`, `packages/domain`, `packages/shared`.

> Phiên bản dưới đây ghi theo **`package.json` (khai báo)**. Bản **thực tế được resolve** nằm ở
> `source/package-lock.json` và có chỗ lệch — xem "Ràng buộc phiên bản & cài đặt" bên dưới.

### Desktop — `source/apps/reading-book-desktop`

| Thành phần | Phiên bản |
| :--- | :--- |
| Electron | ^39.8.10 |
| Vite | ^8.1.4 (+ `vite-plugin-electron` ^0.28.6, `vite-plugin-electron-renderer` ^0.14.5) |
| React | ^18.2.0 + `react-router-dom` ^7.18.1 |
| TypeScript | ^5.2.2 |
| Tailwind CSS | ^4.3.3 (qua `@tailwindcss/vite`) |
| SQLite | `better-sqlite3` ^12.11.1 |
| EPUB engine | `epubjs` ^0.3.93 — **đã chốt** ở spike T3.1 (SDS §2.10.1) |
| Phụ trợ | `jszip` ^3.10.1, `fast-xml-parser` ^5.10.1, `@xmldom/xmldom` ^0.9.10 |
| Đóng gói | `electron-builder` ^26.15.3 |
| Lint | ESLint ^8.57.0 + `@typescript-eslint` ^7.1.1 + `react-hooks` + `react-refresh` |

`foliate-js` ^1.0.1 còn trong `dependencies` nhưng **đã bị loại** ở spike T3.1 và bị `optimizeDeps.exclude` — không dùng cho code mới.

### Mobile — `source/apps/reading-book-mobile` (chưa khởi động, thuộc G8)

Expo ~57.0.4 + Expo Router + React Native 0.86.0 + React 19.2.3 + NativeWind ^5.0.0-preview.4 + Reanimated 4.5.0.

### Packages dùng chung

- `@reading-book/domain` — entity, value object, port interface
- `@reading-book/shared` — model, hook, service, repository
- `@reading-book/config` — `features.ts` (feature flag), `theme.ts`, `formats.ts`

### Testing

**Vitest ^3.2.7** cài ở workspace root (`source/package.json` → `devDependencies`), cấu hình ở `source/vitest.config.ts`.

Phạm vi (cập nhật 2026-08-16, đợt tối ưu hiệu năng): `packages/**/*.test.ts` **cộng thêm** ba thư mục **thuần Node/thuần logic** của desktop app:

- `apps/reading-book-desktop/electron/files/**` — băm/copy file, không import Electron
- `apps/reading-book-desktop/electron/adapters/**` — dựng metadata, không import Electron
- `apps/reading-book-desktop/src/reader/**` — toán canh tâm cuộn, easing, huỷ hoạt ảnh

Nguyên tắc không đổi: **KHÔNG** kéo `better-sqlite3` hay `electron` vào phạm vi test. Module nào
phụ thuộc chúng (`electron/ipc`, `electron/persistence`, `electron/main`) vẫn nằm ngoài. Test cho
logic DOM viết bằng cách **tự dựng fake tối thiểu** (`vi.stubGlobal` cho `requestAnimationFrame`,
`performance`, `window.matchMedia`) — cố ý **không** thêm jsdom làm phụ thuộc.

```bash
cd source
npm test          # vitest run
npm run test:watch
npm run typecheck:packages
```

Hiện có **2 file test / 20 test** (`packages/domain/models/location.test.ts`, `document-format.test.ts`) — đều pass.
Bổ trợ: **spike script chạy tay** (`npm run spike:*`) + **checklist nghiệm thu thủ công** (`docs/ke-hoach-trien-khai/10_Checklist_nghiem_thu.md`).

---

## Ràng buộc phiên bản & cài đặt (agent PHẢI biết)

### Cài đặt — CHỈ chạy ở `source/`

- ✅ `cd source && npm install` — đây là workspace root, bao đủ 5 workspace. `README.md` đã được sửa cho đúng (2026-08-15).
- ❌ KHÔNG `npm install` bên trong thư mục app. Làm vậy sẽ sinh lockfile con + `node_modules` riêng, `packages/*` không được link → import `@reading-book/*` fail lúc typecheck.
- ✅ Đã cài (2026-08-15): 1173 package. `tsc` nằm ở `source/node_modules/.bin/`, nhưng **`eslint` nằm lồng trong `apps/reading-book-desktop/node_modules/.bin/`** — gọi sai đường dẫn sẽ ra `MODULE_NOT_FOUND` chứ không phải "sạch".

### Lockfile — chỉ còn 1, giữ nguyên như vậy

`source/package-lock.json` là lockfile duy nhất và đúng (1179 package, đủ 5 workspace).
Hai lockfile tàn dư trong thư mục app **đã bị xoá** (2026-08-15) — chúng lệch với root (khoá `vite` 8.1.4 trong khi root là 8.1.5). **KHÔNG** commit lockfile mới sinh trong thư mục app.

### Hai runtime song song — `packages/shared` phải hợp CẢ HAI

| | desktop | mobile |
| :--- | :--- | :--- |
| React | 18.3.1 | 19.2.3 |
| TypeScript | 5.9.3 | 6.0.3 |

- Mobile alias `@reading-book/shared` (`babel.config.js` + `tsconfig.json`); **KHÔNG** alias `domain` / `config`.
- Trong `packages/shared`: KHÔNG dùng API riêng React 19 (`use()`, `useOptimistic`, form actions) và KHÔNG dùng cú pháp chỉ TS 6 chấp nhận.
- `packages/shared` chưa khai `peerDependencies` react → lệch phiên bản **không có cảnh báo nào**, chỉ nổ lúc runtime.

### `better-sqlite3` 12.11.1 — native module

- Biên dịch theo ABI của **Electron**, không phải Node hệ thống.
- Lỗi `NODE_MODULE_VERSION mismatch` = chạy `npm run rebuild:native` (`electron-builder install-app-deps`). **KHÔNG** phải lỗi trong `db.ts` — đừng sửa code.
- Là `rollupOptions.external` trong `vite.config.ts` — không bundle.

### Không có `engines`

Không package.json nào khai `engines` → không có rào chắn Node version, dù Electron 39 + `better-sqlite3` 12 rất nhạy ABI. Build lỗi lạ → nghi Node version trước.

### `lightningcss` — override đã được GỠ BỎ (2026-08-15)

`source/package.json` từng có `overrides: { lightningcss: "1.30.1" }` (thêm từ commit đầu `5a70b6f`). Nó vô hiệu — mọi lockfile đều resolve `1.32.0`.

Nguyên nhân: **`@tailwindcss/node@4.3.3` phụ thuộc `lightningcss` ở phiên bản chính xác `1.32.0`**, không phải khoảng. Nếu override kia thực sự có hiệu lực, nó sẽ ép `1.30.1` ngược lại yêu cầu chính xác của Tailwind và nhiều khả năng vỡ build. Đã gỡ bỏ — **đừng thêm lại**.

### `foliate-js` ^1.0.1 — còn trong `dependencies` nhưng ĐÃ BỊ LOẠI

Spike T3.1 chọn `epubjs` ^0.3.93 (SDS §2.10.1); `foliate-js` bị `optimizeDeps.exclude`. Code mới dùng `epubjs`, **KHÔNG** dùng `foliate-js`.

---

## Critical Implementation Rules

### Language-Specific Rules (TypeScript)

#### Import tương đối — quy ước NGƯỢC NHAU giữa `packages/*` và app

- Trong `packages/*` (domain, shared, config): **PHẢI có đuôi `.js`**
  → `export * from './models/index.js'` · `import { Book } from './book.js'`
  Đo được: **157/157** import tương đối có `.js`, **0** trường hợp thiếu.
- Trong `apps/reading-book-desktop`: **KHÔNG có đuôi**
  → `import { LibraryChannels } from './channels'`
  Đo được: **0** import có đuôi. App bật `allowImportingTsExtensions`, Vite tự resolve.

> Ghi chú: quy ước `.js` ở `packages/*` nhất quán tuyệt đối nhưng **chưa xác nhận là chủ ý**
> (giả thuyết: để Metro/babel của mobile nạp được dạng ESM thật). Cho tới khi có quyết định
> ngược lại: **bám theo quy ước hiện hành của package đang sửa**, đừng tự ý đổi.

#### tsconfig chia hai tầng — packages strict hơn app

- `packages/*`: `verbatimModuleSyntax`, `noUncheckedIndexedAccess`, `noImplicitOverride`, `declaration`, `isolatedModules`
  - Truy cập mảng / `Record` trả `T | undefined` → PHẢI narrow trước khi dùng.
  - Type-only import PHẢI viết `import type { … }`, không lẫn vào import giá trị.
- `apps/reading-book-desktop`: `strict`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch` — **KHÔNG** có `noUncheckedIndexedAccess`.
  - Code bê từ app sang packages sẽ phát sinh lỗi index mới. Đó là bình thường — narrow, đừng tắt flag.

#### `any` gần như bị cấm

- Toàn repo chỉ **2 chỗ**, cả hai là `(ePubImport as any).default` (interop default export của `epubjs`). Đừng thêm chỗ thứ ba.
- Mặc định dùng `unknown` + type guard (**42** chỗ đang làm vậy).

#### Enum: dùng `export enum` string

- `DocumentFormat`, `AppTheme`, `MultiDocumentDisplayMode`, `InterfaceLanguage`, `DateTimeFormatPreference` đều là `export enum X { A = 'a' }`. **KHÔNG** thay bằng const object / union literal.
- Mỗi enum đi kèm cặp `isX(value): value is X` (type guard) + `parseX(value): X` (throw nếu sai). Thêm enum mới thì thêm đủ cặp này.
- `const enum` **BỊ CẤM** (`isolatedModules: true`).

#### Barrel export — hai kiểu khác nhau, đừng trộn

- `packages/domain/index.ts`: liệt kê tên **tường minh** (`export { Book, Highlight, … }`)
- `packages/shared/index.ts`: `export * from './…/index.js'`
- Giữ đúng kiểu của package đang sửa.

#### Error handling — `throw` chỉ được phép trong domain

- `parseDocumentFormat` throw khi format sai → OK, đó là domain invariant.
- Qua biên IPC thì **KHÔNG BAO GIỜ** throw — xem "Framework-Specific Rules".

### Framework-Specific Rules

#### Electron — biên IPC

**Thêm 1 kênh IPC = sửa ĐỦ 4 file, thiếu 1 là hỏng:**

1. `electron/ipc/channels.ts` — khai tên kênh (`as const`); KHÔNG hardcode string nơi khác
2. `electron/ipc/api-types.ts` — type contract trong `DesktopApi`
3. `electron/preload.ts` — nối vào `contextBridge` (allowlist)
4. `electron/ipc/<domain>.ipc.ts` — handler + đăng ký trong `registerAllIpcHandlers()`

**KHÔNG BAO GIỜ throw qua biên IPC.** Handler luôn trả result object:

- `{ ok: true }` / `{ ok: false }` — thao tác không trả id
- `{ ok: true, id }` / `{ ok: false, id: null }` — thao tác tạo / sửa bản ghi
- Validate thủ công đầu handler: `if (!input || typeof input !== 'object') return { ok: false, id: null }`
- Bọc phần I/O trong `try { … } catch { return { ok: false, … } }` — `catch` trống là **chủ ý**, không phải thiếu sót. Renderer không có cách nào nhận Error object.

**Map domain → DTO ngay tại biên IPC** (`toSummaryDto` trong `library.ipc.ts`):

- Field optional chỉ gán KHI có giá trị: `if (book.coverPath) dto.coverUrl = …`
- KHÔNG gán `undefined` vào field optional (payload IPC bị structured-clone).

**Bảo mật — KHÔNG được nới lỏng** (`electron/main.ts`):

- `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`
- KHÔNG expose `ipcRenderer` thô qua `contextBridge` — chỉ từng method trong `DesktopApi`
- KHÔNG trả path filesystem thật ra renderer: nội dung sách → `library:openBookContent` (bytes) · ảnh bìa → custom protocol `cover-protocol.ts`
- File import phải qua `files/format-guard.ts` rồi copy vào `files/sandbox.ts`

**Handshake đóng cửa sổ (T4.2):** main gửi `app:requestFlushSession` → renderer flush phiên đọc → gửi lại `app:flushSessionDone`. Thêm state cần lưu lúc thoát thì móc vào handshake này, đừng tự tạo cơ chế mới.

#### React — Renderer

**Renderer KHÔNG chạm `window.api` trực tiếp.** Luôn qua `src/bridge/<domain>.ts`, export object phẳng:

```ts
export const libraryApi = {
  listBooks: () => window.api.library.listBooks(),
  getBook: (id: string) => window.api.library.getBook(id),
}
```

**State = React Context. KHÔNG cài Zustand / Redux / Jotai.** Pattern lặp y hệt ở 5/5 provider — giữ đúng:

```ts
const XContext = createContext<XValue | null>(null)   // default LUÔN là null
export function XProvider({ children }: { children: ReactNode }) { … }
export function useX(): XValue {
  const ctx = useContext(XContext)
  if (!ctx) throw new Error('useX must be used within XProvider')
  return ctx
}
```

- Context dùng chung desktop–mobile → `packages/shared/hooks/app/`
- Context riêng desktop → trong `src/` (vd `chrome/ReaderChromeMenuContext.tsx`)

**Router: `HashRouter`, KHÔNG phải `BrowserRouter`.** Electron nạp qua `file://` — `BrowserRouter` sẽ 404 khi refresh / deep-link.

**Cấu trúc màn hình — mỗi màn tách 2 nhánh:**

- `screens/<Screen>/components/` — chỉ render + state UI cục bộ
- `screens/<Screen>/logic/` — hook, mapping, session, selection, prefs (không JSX)

Component trộn logic vào JSX → tách sang `logic/`.

### Testing Rules

> ⚠️ Đây là **chính sách mới chốt (2026-08-15)**, KHÔNG phải quy ước đọc ra từ code.
> Tại thời điểm viết: repo có **0 file test** và Vitest **chưa được cài**.

#### Phạm vi bắt buộc test

| Khu vực | Yêu cầu |
| :--- | :--- |
| `packages/domain` | **BẮT BUỘC** unit test cho code mới / sửa |
| `packages/shared` (logic thuần, không React) | **BẮT BUỘC** unit test |
| `packages/shared` (hook + `.tsx` context) | Khuyến khích, không chặn |
| `apps/reading-book-desktop/electron/` | Không bắt buộc — phụ thuộc native `better-sqlite3` + Electron runtime |
| `apps/reading-book-desktop/src/` | Không bắt buộc — nghiệm thu thủ công theo checklist |

Lý do khoanh vùng: `packages/*` là TypeScript thuần, **không** phụ thuộc Electron/native nên chạy được dưới Node bình thường. Đây cũng đúng chỗ rủi ro cao nhất — `LocationCodec` / CFI, `parseDocumentFormat`, model `Annotation` / `Highlight` — và là nền móng mobile G8 sẽ dùng lại.

#### Ưu tiên test (theo thứ tự)

1. `LocationCodec` + các biến thể `Location` (CFI / PageRect / TextOffset) — round-trip encode↔decode
2. Type guard + parser của enum (`isDocumentFormat` / `parseDocumentFormat`, `AppTheme`, …)
3. Invariant model: `Annotation`, `Highlight`, `ReadingSessionState`
4. Hook logic thuần trong `packages/shared` (autosave debounce, library view filter / sort)

#### Quy ước file

- Đặt cạnh file nguồn: `book.ts` → `book.test.ts` (KHÔNG dùng thư mục `__tests__/`)
- Import trong test theo đúng quy ước package: **có đuôi `.js`** → `import { Book } from './book.js'`
- Tên test mô tả **hành vi**, không mô tả hàm: `it('giữ nguyên CFI sau khi encode rồi decode')`, không phải `it('encode works')`

#### Hạ tầng test (đã dựng 2026-08-15)

- Vitest ^3.2.7 ở **workspace root**, cấu hình `source/vitest.config.ts`. KHÔNG cài thêm trong thư mục app.
- ✅ **Đuôi `.js` KHÔNG phải vấn đề.** Vitest tự resolve `./location.js` → `location.ts` khi file import là TypeScript — đã kiểm chứng bằng 20 test pass, **không cần plugin hay alias phụ**. (Trước đây đây là rủi ro dự đoán; nay đã bác bỏ.)
- KHÔNG kéo `better-sqlite3` hay `electron` vào phạm vi test. Từ 2026-08-16 phạm vi có mở rộng sang
  ba thư mục thuần Node của desktop app (xem mục "Hạ tầng test" ở đầu tài liệu) — nguyên tắc loại
  trừ phụ thuộc native vẫn giữ nguyên.
- Muốn bench thứ **cần** `better-sqlite3` thì dùng `node:sqlite` (dựng sẵn trong Node 22+) và áp
  nguyên các file migration thật — xem `apps/reading-book-desktop/spikes/perf-library/`.
- `packages/*` bật `noUncheckedIndexedAccess`; file test cũng chịu flag này và cũng bị `typecheck:packages` kiểm.

#### Verification — biết trước baseline

Chạy từ `source/`:

| Lệnh | Trạng thái baseline (2026-08-15) |
| :--- | :--- |
| `npm test` | ✅ 20/20 pass |
| `npm run typecheck:packages` | ✅ sạch |
| `apps/reading-book-desktop` → `tsc --noEmit` | ✅ sạch (exit 0) |
| `npm run lint` | ✅ **sạch — 0 lỗi, 0 cảnh báo** (dọn xong 2026-08-15) |

✅ **Baseline lint giờ là XANH TUYỆT ĐỐI.** 11 lỗi + 16 cảnh báo tồn đọng đã được xử lý dứt điểm 2026-08-15 (xem "Nợ lint đã trả" bên dưới). Từ nay: **bất kỳ lỗi/cảnh báo nào xuất hiện đều là do thay đổi của bạn** — sửa, đừng bỏ qua.

⚠️ Vẫn giữ nguyên cảnh báo cũ: **đừng "sửa" `react-hooks/exhaustive-deps` bằng cách thêm dependency** — nó đổi hành vi runtime. 4 chỗ còn lại trong Reader đã được `eslint-disable-next-line` **kèm lý do viết rõ**; đọc lý do đó trước khi định gỡ.

#### Nợ lint đã trả (2026-08-15)

| Nhóm | Cách xử lý |
| :--- | :--- |
| 5 × `no-unused-vars` (tham số `_name`) | Khai `argsIgnorePattern: '^_'` trong `.eslintrc.cjs` — `_name` từ nay là quy ước hợp lệ cho tham số bắt buộc-nhưng-không-dùng |
| 3 × `no-extra-semi` | Xoá `;` thừa. **Chỉ 3 chỗ đứng sau `{` / `}`** mới là empty statement; dấu `;` dẫn đầu ở đầu dòng biểu thức (kiểu `;(el as X).blur()`) là **chống ASI, bắt buộc giữ** — ESLint phân biệt đúng, đừng xoá hàng loạt |
| 1 × `no-control-regex` | `disable` có lý do — regex lọc ký tự điều khiển khỏi tên file tải về, đó là chủ đích |
| 1 × `no-constant-condition` | `while (true)` → `for (;;)` (vòng lặp redirect trong `http-url-fetcher.ts`) |
| 1 × unused disable directive | Gỡ directive thừa ở `TypewriterRichEditor.tsx` |
| 7 × `react-hooks/exhaustive-deps` | 2 chỗ sửa thật (hoisted ref có identity ổn định; thêm `setFreehandStrokes` — setter của `useState` nên inert). 5 chỗ `disable` kèm lý do vì linter **sai**: thêm dep sẽ huỷ pan giữa chừng, flush ghi chú cũ, hoặc làm stale ribbon bookmark |
| 9 × `react-refresh/only-export-components` | Tách helper/hook khỏi 3 file component (`coverGrad.ts`, `shelfList.ts`, hook dời vào `pageLayoutGrid.ts`). 5 file `src/chrome/*Context.tsx` được `overrides` tắt rule — pattern `XProvider` + `useX` cùng file là **quy ước đã chốt**, đánh đổi là mất fast-refresh ở đúng 5 file đó |

#### "Xong một story" (dùng cho `/bmad-dev-story`, `/bmad-code-review`)

- [ ] `npx tsc --noEmit` sạch
- [ ] `npm run lint` **sạch tuyệt đối** — 0 lỗi, 0 cảnh báo (baseline đã xanh từ 2026-08-15)
- [ ] Code mới trong `packages/*` có unit test và `npm test` pass
- [ ] Ô checklist tương ứng trong `docs/ke-hoach-trien-khai/10_Checklist_nghiem_thu.md` được tick, hoặc nợ được ghi vào mục "nợ Gx-Nn" của file giai đoạn

### Code Quality & Style Rules

**Không có Prettier, không có EditorConfig.** Không công cụ nào ép format — đây chính là lý do dấu `;` không nhất quán. Vì vậy: **bám theo style của file đang sửa**, đừng reformat cả file, và đừng "dọn" dấu `;` của file khác trong cùng PR.

**Nháy đơn tuyệt đối** — 411 single / 0 double. Không ngoại lệ.

#### ESLint chỉ phủ app desktop

- Config duy nhất: `apps/reading-book-desktop/.eslintrc.cjs` (`eslint:recommended` + `@typescript-eslint/recommended` + `react-hooks/recommended`, `react-refresh/only-export-components: warn`).
  Hai tuỳ chỉnh thêm 2026-08-15: `@typescript-eslint/no-unused-vars` với `argsIgnorePattern: '^_'`, và `overrides` tắt `react-refresh/only-export-components` cho `src/chrome/*Context.tsx`.
- Chạy: `cd source/apps/reading-book-desktop && npm run lint` — **`--max-warnings 0`**, một warning cũng fail. Hiện đang xanh, nên fail = do bạn.
- ⚠️ `packages/{domain,shared,config}` **KHÔNG** có config lint, **KHÔNG** có script lint. Code trong packages chỉ được `tsc` kiểm. Đừng tưởng `npm run lint` đã phủ hết repo.

#### JSDoc một dòng trích nguồn — quy ước mạnh nhất trong repo (102 chỗ)

Mỗi hàm / module không hiển nhiên mở đầu bằng JSDoc một dòng, trích task ID hoặc mục tài liệu:

```ts
/** Handlers for library:* — list/get from SQLite (T2.8). */
/** Max wait for renderer session flush before closing the window (T4.2). */
/** EPUB DocumentImporter — OPF title/author + cover when present (T2.9). */
/** Supported document formats (SDS §3.5 / MVP). */
```

Mã trích dẫn hợp lệ: `T<giai đoạn>.<task>` · `SDS §x.y` · `FR-nn` · `BR-nn`.
Code mới **PHẢI** theo quy ước này — đây là sợi dây duy nhất nối code về `docs/`.

#### Naming

| Loại | Quy ước | Ví dụ |
| :--- | :--- | :--- |
| Component React | PascalCase | `AaSettingsPanel.tsx` |
| Hook | `use` + camelCase | `useReadingSessionAutosave.ts` |
| IPC handler | `<domain>.ipc.ts` | `overlay.ipc.ts` |
| Adapter | `<format>.adapter.ts` | `epub.adapter.ts` |
| Store SQLite | `sqlite-<port>-store.ts` | `sqlite-overlay-store.ts` |
| Migration | `NNN_<snake_case>.sql` | `012_annotations_v2.sql` |
| Model domain | file kebab-case, type PascalCase | `reading-session-state.ts` → `ReadingSessionState` |

#### Kích thước file — KHÔNG có ngưỡng bắt buộc

- Thực tế: 15 file vượt 400 dòng; lớn nhất `EpubRenderer.tsx` (2696), `useReaderAnnotations.ts` (1567), `openEpubjs.ts` (1544).
- Đừng viện "file quá dài" để tự ý refactor lớn ngoài phạm vi story.
- Ngược lại: khi thêm code mới, ưu tiên đặt vào file mới trong `logic/` thay vì nống thêm mấy file khổng lồ trên.

### Development Workflow Rules

#### Git — chưa có quy trình chính thức, đây là thực trạng cần biết

- Toàn bộ 8 commit nằm thẳng trên `main`; không có branch feature nào.
- Không có `.github/` → không CI, không PR template, không review gate tự động.
- **Không có gì chạy tự động để bắt lỗi.** Mọi verification phải chạy tay: `npx tsc --noEmit` + `npm run lint`.

#### Quy tắc cho agent

- **CHỈ** commit / push khi người dùng yêu cầu rõ ràng. Không tự commit sau khi sửa xong.
- Khi được yêu cầu commit: message nêu **mốc kế hoạch** nếu có → `G5-T5.3: lưu highlight qua overlay store` (bám theo mầm mống đã có: _"thực hiện xong task 3.5"_).
- KHÔNG commit `node_modules/`, lockfile sinh trong thư mục app, `.claude/settings.local.json`, `_bmad/custom/*.user.toml`.

#### Quy trình tài liệu — ĐÂY mới là gate thật của dự án

`docs/` là nguồn sự thật, không phải git log. Mỗi thay đổi phải khép vòng ở đây:

| Loại thay đổi | Phải cập nhật |
| :--- | :--- |
| Đổi hành vi / thêm luồng | file giai đoạn tương ứng trong `docs/ke-hoach-trien-khai/` |
| Đổi thiết kế kỹ thuật (schema, port, adapter, engine) | `docs/software/SDS.md` + bảng "Quyết định đã chốt" của mục liên quan |
| Xong một task | tick ô trong `docs/ke-hoach-trien-khai/10_Checklist_nghiem_thu.md` |
| Để lại nợ | mục "nợ Gx-Nn" trong file giai đoạn + `11_Backlog_tu_note_san_pham.md` |
| Ý tưởng mới phát sinh | `11_Backlog_tu_note_san_pham.md` |

- Sửa `docs/diagram/<ten>/<ten>.puml` thì phải export lại `<ten>.png` cùng lúc.
- Cập nhật doc trong **cùng commit** với code. Doc cũ nguy hiểm hơn doc thiếu.

#### "Xong một giai đoạn" (theo `00_Tong_quan_va_thu_tu.md` §5)

- [ ] Outcome người dùng mô tả trong file giai đoạn đã đạt
- [ ] FR / acceptance liên quan pass thủ công
- [ ] Không còn hack "tạm" chặn giai đoạn sau (hoặc đã ghi nợ rõ)
- [ ] Checklist nghiệm thu đã cập nhật

#### Quan hệ `docs/` ↔ `_bmad-output/`

- `_bmad-output/` = nơi BMAD làm việc (PRD, story, sprint, chính file context này).
- `docs/` = tài liệu chính thức của sản phẩm.
- Khi artifact BMAD đã chốt, **kết tinh về `docs/`**. Không để hai nguồn nói khác nhau.

#### Phạm vi — đừng vượt rào giai đoạn

Không tự mở rộng sang G7 (AI) / G8 (linked libraries, mobile) khi G0–G6 chưa xong. Danh sách "cố ý không làm sớm" ở `00_Tong_quan_va_thu_tu.md` §6, gồm: AI Chat, sync account đa thiết bị (**đã loại khỏi sản phẩm**), marketplace / DRM, MOBI / AZW3 / PPTX, màn Highlights toàn cục (đã gỡ khỏi SDS 1.7).

### Critical Don't-Miss Rules

#### Bất biến sản phẩm — vi phạm là SAI SẢN PHẨM, không phải sai code

- **BR-01 + BR-02 — file gốc BẤT BIẾN.** Mọi file sách (EPUB / PDF / TXT / MD / DOCX / DOC) ở trạng thái Read-Only; hệ thống **cấm mọi thao tác ghi đè lên file gốc**. Highlight / note / bookmark / typewriter / freehand / theme đều là **overlay lưu SQLite, áp dụng lúc runtime**. Không bao giờ ghi ngược vào file sách, kể cả "để tiện".
- **BR-08 + NFR-11 — KHÔNG có tài khoản app.** Cấm đăng nhập email/password, cấm OAuth2 (Sign in with Google / Apple) làm identity. **Không** dựng màn Sign in / Log out. Phase 3 (G8) chỉ _liên kết thư viện ngoài_ (FR-30); unlink connector **không** xóa thư viện / overlay local đã import.
- **Sync account đa thiết bị ĐÃ BỊ LOẠI khỏi sản phẩm.** Không thêm lại dưới bất kỳ tên nào.
- **NFR-02 — không phá flow đọc.** Không popup giữa phiên (rate app, promo, ads trong vùng đọc). Ads chỉ nằm ngoài vùng đọc và chỉ ở gói Free.
- **BR-05 — contrast tự động.** Đổi background thì hệ thống tự chỉnh màu chữ theo bảng màu định sẵn. Không cho người dùng chọn tổ hợp nền/chữ phá contrast tối thiểu.
- **Màn Highlights toàn cục (SCR-04) đã bị gỡ khỏi SDS 1.7.** Note / Highlight chỉ hiện trong sidebar Reader **theo từng `bookId`**. Đừng dựng lại màn tổng hợp toàn cục.

#### 10 bẫy kỹ thuật hay vấp nhất (xếp theo mức độ)

1. `npm install` trong thư mục app thay vì `source/` → vỡ workspace, `@reading-book/*` fail
2. `NODE_MODULE_VERSION mismatch` → chạy `npm run rebuild:native`. **KHÔNG** sửa `db.ts`
3. Sửa migration đã commit → luôn **thêm** file `NNN_<ten>.sql` mới, số tăng dần
4. Tái tạo bảng `app_settings` → migration `005_drop_app_settings.sql` đã **cố ý** gỡ. App prefs nằm ngoài DB (electron-store desktop / MMKV mobile — SDS §2.10)
5. Quên đuôi `.js` khi import tương đối trong `packages/*` (157/157 file đang có)
6. `throw` qua biên IPC → phải trả `{ ok: false }`, renderer không nhận được Error
7. Dùng `BrowserRouter` → Electron chạy `file://`, phải là `HashRouter`
8. Dùng `foliate-js` → đã bị loại ở spike T3.1, dùng `epubjs`
9. Dùng API riêng React 19 trong `packages/shared` → desktop chạy React 18.3.1
10. Thêm kênh IPC mà không sửa đủ 4 file (`channels` → `api-types` → `preload` → `*.ipc.ts`)

#### Bảo mật (Electron) — không có ngoại lệ

`contextIsolation: true` · `nodeIntegration: false` · `sandbox: true` — không bao giờ nới lỏng.
Chi tiết 3 rule còn lại (allowlist `contextBridge`, không trả path filesystem, `format-guard` → `sandbox`) ở **Framework-Specific Rules → Electron — biên IPC**.

#### Hiệu năng — 2 con số phải giữ

- **North star: mở app → đọc lại < ~3s** (local). Mọi thứ thêm vào đường boot phải cân với ngân sách này.
- **Đổi theme KHÔNG được reload cả document** — đã đạt ở G4, đừng làm hồi quy. Theme inject qua `rendition.themes` của epubjs + CSS var, không dựng lại renderer.

#### Nguồn UI

- `docs/mockups/*.html` là **nguồn UI đã chốt**; SDS §4 là nguồn IA. Lệch khỏi mockup thì phải nêu lý do và cập nhật lại mockup.
- Mock design mới = **file HTML cục bộ** trong `docs/mockups/`. KHÔNG publish ra artifact.

---

## Usage Guidelines

### Dành cho AI agent

- Đọc file này **trước khi** viết bất kỳ dòng code nào.
- Tuân thủ đúng như đã ghi. Khi phân vân giữa hai cách, chọn cách **hạn chế hơn**.
- Rule ở đây là **quan sát đo được từ code**, trừ mục "Testing Rules" (chính sách mới chốt) — mục nào là chính sách đều được đánh dấu rõ.
- Nếu phát hiện code thật đã lệch khỏi rule ở đây: **báo lại, đừng im lặng làm theo code**. File này có thể cũ.

### Dành cho người

- Giữ file này gọn, chỉ chứa thứ **không hiển nhiên**. Cái gì agent tự biết thì bỏ ra.
- Cập nhật khi stack đổi, khi thêm quy ước mới, hoặc khi một "bẫy" đã được sửa dứt điểm.
- 3 mục dưới đây là **nợ đã biết**, cập nhật lại file khi xử lý xong:
  1. `README.md` hướng dẫn `npm install` sai chỗ → sửa README rồi gỡ cảnh báo tương ứng
  2. `overrides.lightningcss` không có hiệu lực → regenerate lockfile hoặc bỏ override
  3. 2 lockfile tàn dư trong thư mục app → xoá rồi gỡ bảng "3 lockfile"
- Quy ước `.js` trong `packages/*` **chưa xác nhận là chủ ý** — cần một quyết định chính thức.

Last Updated: 2026-08-15
