# Reading Book App (Readmate) — System Rules

> Ngôn ngữ làm việc: **tiếng Việt** (chat + tài liệu sinh ra). Toàn bộ `docs/` hiện có đều bằng tiếng Việt — giữ nguyên quy ước đó.

---

## Project Overview

Ứng dụng đọc sách/tài liệu "yên tĩnh", ưu tiên trải nghiệm đọc sâu, ghi chú nhẹ nhàng, AI chỉ xuất hiện khi được gọi.

- **Monorepo**: npm workspaces tại `source/` (`apps/*`, `packages/*`)
- **Desktop**: Electron 39 + Vite 8 + React 18 + TypeScript + Tailwind 4 + `better-sqlite3`
- **Mobile**: Expo 57 + Expo Router + React Native 0.86 + NativeWind (Phase 3 / G8)
- **Kiến trúc**: Layered + Ports & Adapters ở biên (SDS §2.3, §2.6)
- **EPUB engine**: `epubjs` ^0.3.93 (chốt spike T3.1, 2026-07-27 — SDS §2.10.1)
- **Identity**: **KHÔNG** có tài khoản app, **KHÔNG** sync đa thiết bị (SRS NFR-11 / BR-08)

Ba nguồn sự thật, theo thứ tự ưu tiên khi có mâu thuẫn:

1. `docs/software/SRS.md` + `docs/software/SDS.md` — yêu cầu & thiết kế
2. `docs/ke-hoach-trien-khai/` — kế hoạch thi công theo giai đoạn G0→G8 + checklist nghiệm thu
3. `docs/mockups/*.html` — nguồn UI; SDS §4 là nguồn IA

---

## Architecture Rules (MUST follow)

### Cấu trúc repo

```
docs/                          # SRS, SDS, kế hoạch giai đoạn, mockup, nghiên cứu UX
_bmad/                         # Config BMAD (không sửa tay trừ _bmad/custom/)
_bmad-output/                  # Artifact BMAD sinh ra (planning / implementation)
source/
├── apps/
│   ├── reading-book-desktop/
│   │   ├── electron/          # Main process
│   │   │   ├── main.ts        # BrowserWindow, lifecycle, flush session
│   │   │   ├── preload.ts     # contextBridge — CHỈ expose allowlist
│   │   │   ├── ipc/           # channels.ts, api-types.ts, *.ipc.ts
│   │   │   ├── adapters/      # epub/pdf/txt/md/docx/doc importer, http url fetcher
│   │   │   ├── files/         # sandbox, file-hash, format-guard, cover-protocol
│   │   │   ├── persistence/   # db.ts, migrate.ts, migrations/, sqlite-*-store.ts
│   │   │   └── theme/         # titlebar-overlay (native caption buttons)
│   │   ├── src/               # Renderer (React)
│   │   │   ├── bridge/        # Wrapper gọi window.api — renderer KHÔNG gọi ipcRenderer
│   │   │   ├── screens/       # Splash, Library, Reader, Settings (components/ + logic/)
│   │   │   ├── reader/        # renderers/epub, overlays, typewriter
│   │   │   ├── theme/         # applyTheme, syncWindowControlsInset
│   │   │   └── styles/theme.css
│   │   └── spikes/            # Harness thử nghiệm (epub-engine, highlight-overlay, ...)
│   └── reading-book-mobile/   # Expo — đọc AGENTS.md trong app trước khi code
└── packages/
    ├── domain/                # models/ + ports/ — KHÔNG phụ thuộc framework
    ├── shared/                # models, hooks, services, repositories dùng chung
    └── config/                # features.ts (feature flags), theme.ts, formats.ts
```

### Quy tắc phụ thuộc (SDS §2.3 — bắt buộc)

- Chỉ phụ thuộc **xuống dưới**: Presentation → Application → Domain. Infrastructure triển khai interface do Application/Domain khai báo.
- **`packages/domain` KHÔNG import** React, Electron, SQLite, `epubjs`, pdf.js. Chỉ entity, value object, port interface.
- **Presentation KHÔNG** mở file, KHÔNG viết SQL, KHÔNG biết CFI vs page-rect — chỉ gọi use case / facade.
- **Application** điều phối; không chứa SQL thô hay DOM reader.
- **Main KHÔNG** import React; **Renderer KHÔNG** import `better-sqlite3` / `fs`.

### Data flow (đúng thứ tự này)

```
React component
  → hook trong screens/*/logic/ hoặc packages/shared/hooks/
    → src/bridge/ (wrapper typed)
      → window.api.* (preload contextBridge)
        → ipcMain.handle trong electron/ipc/*.ipc.ts
          → adapter / store trong electron/adapters | persistence
            → SQLite (overlay) hoặc file sandbox
```

Thêm một IPC mới = sửa **đủ 4 chỗ**, không được thiếu:

1. `electron/ipc/channels.ts` — khai báo tên kênh (không hardcode string ở nơi khác)
2. `electron/ipc/api-types.ts` — type contract của `DesktopApi`
3. `electron/preload.ts` — nối kênh vào `contextBridge`
4. `electron/ipc/<domain>.ipc.ts` — handler + đăng ký trong `ipc/index.ts`

### Ports & Adapters

Mỗi định dạng / mỗi backend là một adapter sau port trong `packages/domain/ports/`:
`DocumentImporter`, `UrlDocumentFetcher`, `DocumentNormalizer`, `DocumentRenderer`, `OverlayPainter`, `LocationCodec`, `LibraryStore`, `CollectionStore`, `OverlayStore`, `AiProvider`, `ExternalLibraryConnector`.

Thêm format mới = thêm adapter + đăng ký vào `importer-registry.ts`. **Không** rải `if (format === 'pdf')` trong Presentation.

### Business rules không được vi phạm

- **BR-01 / BR-02 — File gốc READ-ONLY.** Mọi annotation (highlight, note, bookmark, freehand, typewriter) lưu ở **overlay SQLite**, không bao giờ ghi ngược vào file sách.
- **NFR-02 — Không phá flow đọc.** Không popup, không ads, không toast chen ngang trong vùng đang đọc.
- **Một format trước.** EPUB đủ DoD rồi mới mở rộng PDF/TXT/MD/DOCX/DOC.
- **Shared trước khi nhân đôi.** Model/use case dùng chung phải nằm ở `packages/domain` hoặc `packages/shared` trước khi mobile (G8) dùng lại.

---

## Electron Security (NEVER violate)

Cấu hình hiện tại trong `electron/main.ts` — không được nới lỏng:

```ts
webPreferences: {
  contextIsolation: true,
  nodeIntegration: false,
  sandbox: true,
}
```

- **KHÔNG** bật `nodeIntegration`, **KHÔNG** tắt `contextIsolation` hay `sandbox`.
- **KHÔNG** expose `ipcRenderer` thô qua `contextBridge` — chỉ expose từng method trong allowlist `DesktopApi`.
- **KHÔNG** trả path filesystem thật ra renderer. Nội dung sách đi qua `library:openBookContent` (bytes), ảnh bìa đi qua custom protocol `cover-protocol.ts`.
- File import phải qua `files/format-guard.ts` + copy vào sandbox (`files/sandbox.ts`) trước khi dùng.

---

## Persistence Rules

- Overlay + library metadata: **SQLite** phía Main (`electron/persistence/`), có FTS5.
- **Mọi thay đổi schema = một file migration mới** `electron/persistence/migrations/NNN_<ten>.sql`, đánh số tăng dần. **KHÔNG** sửa migration đã commit.
- **KHÔNG** tạo lại bảng `app_settings` — migration `005_drop_app_settings.sql` đã cố ý gỡ. App prefs dùng key-value store ngoài DB (SDS §2.10: electron-store cho desktop / MMKV cho mobile).
- Repository/store mới đặt trong `electron/persistence/`, implement port từ `packages/domain/ports/`.

---

## Coding Standards

### TypeScript

- `strict: true`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch` — đã bật, không tắt.
- Không dùng `any` — dùng `unknown` + type guard.
- Import cross-package qua alias, không dùng đường dẫn tương đối xuyên package:
  `@reading-book/domain`, `@reading-book/shared`, `@reading-book/config` (khai báo trong `tsconfig.json` + `vite.config.ts`).
- Mọi payload IPC phải có type trong `electron/ipc/api-types.ts`.

### Naming

| Loại | Quy ước | Ví dụ |
|------|---------|-------|
| Component React | PascalCase | `AaSettingsPanel.tsx` |
| Hook | `use` + camelCase | `useReadingSessionAutosave.ts` |
| IPC handler file | `<domain>.ipc.ts` | `overlay.ipc.ts` |
| Adapter | `<format>.adapter.ts` | `epub.adapter.ts` |
| Store SQLite | `sqlite-<port>-store.ts` | `sqlite-overlay-store.ts` |
| Migration | `NNN_<snake_case>.sql` | `012_annotations_v2.sql` |
| Model domain | kebab-case file, PascalCase type | `reading-session-state.ts` |

### Cấu trúc màn hình

Mỗi màn trong `src/screens/<Screen>/` tách hai nhánh:

- `components/` — chỉ render + state UI cục bộ
- `logic/` — hook, mapping, session, selection, prefs (không JSX)

Component trộn logic vào JSX → tách sang `logic/`. (Không có ngưỡng số dòng bắt buộc — thực tế 15 file đang vượt 400 dòng.)

### Theme

3 preset đọc: **Day / Sepia / Night** (`packages/config/theme.ts`, token `--bg` / `--text` / `--accent`).
Đổi theme phải đồng bộ cả native titlebar qua `app:setChromeTheme` → `electron/theme/titlebar-overlay.ts`. Không hardcode màu trong component — dùng CSS var trong `src/styles/theme.css`.

### Feature flags

Tính năng chưa tới giai đoạn phải gate bằng `packages/config/features.ts` (`aiEnabled`, `externalLibrariesEnabled`, ...), không comment code ra.

---

## Lệnh thường dùng

```bash
# Cài đặt — CHỈ ở workspace root, KHÔNG cài trong thư mục app
cd source && npm install

# Desktop
cd source/apps/reading-book-desktop
npm run dev          # Vite + Electron
npm run build        # tsc && vite build && electron-builder
npm run lint         # eslint, --max-warnings 0

# Spike harness
npm run spike:epub:eval
npm run spike:overlay:cfi
npm run spike:session:roundtrip
npm run spike:theme:contrast
npm run spike:perf:library            # bench listAll() trên node:sqlite
npm run spike:perf:library:electron   # bench listAll() trên better-sqlite3 thật (headless)

# Mobile
cd source/apps/reading-book-mobile
npm install && npm run start
```

Chưa có script `typecheck` riêng — dùng `npm run build` (đã chạy `tsc`) hoặc `npx tsc --noEmit`.

### Bẫy môi trường: `ELECTRON_RUN_AS_NODE`

VS Code là app Electron, nên **extension host đặt sẵn `ELECTRON_RUN_AS_NODE=1`** cho mọi tiến trình
con — kể cả terminal tích hợp và agent chạy trong đó. Biến này khiến binary Electron chạy như node
thuần: `require('electron')` trả về **chuỗi đường dẫn** thay vì object, `app` là `undefined`, và
**không cửa sổ nào mở ra**. ABI thì vẫn nguyên, nên `better-sqlite3` vẫn nạp được — lỗi rất dễ chẩn
đoán nhầm thành "treo vì headless".

Repo đã tự khử, không cần làm gì thủ công:

- `vite.config.ts` xoá biến ngay đầu file — `vite-plugin-electron` spawn con **không truyền `env`**
  (`spawn(electronPath, argv, { stdio: 'inherit' })`), nên tiến trình Vite sạch thì Electron cũng sạch.
- `spikes/perf-library/run-electron-bench.mjs` thì **cố ý đặt** `ELECTRON_RUN_AS_NODE=1`: bench chỉ
  cần ABI của Electron cho `better-sqlite3`, không cần GUI → chạy được cả khi không có màn hình.

Khi tự spawn Electron ở chỗ mới, hãy chốt biến trong code (`env: { ...process.env, … }`) thay vì
trông chờ shell sạch.

---

## Documentation Workflow (MUST follow)

Repo này lấy `docs/` làm nguồn sự thật, **không** phải git log.

- **Đổi hành vi / thêm luồng** → cập nhật file giai đoạn tương ứng trong `docs/ke-hoach-trien-khai/` **trong cùng commit**.
- **Đổi thiết kế kỹ thuật** (schema, port, adapter, quyết định engine) → cập nhật `docs/software/SDS.md` (kèm bảng "Quyết định đã chốt" của mục liên quan) và regenerate diagram `.puml` nếu ảnh hưởng.
- **Xong một task giai đoạn** → tick `docs/ke-hoach-trien-khai/10_Checklist_nghiem_thu.md`; nếu để nợ, ghi vào mục "nợ Gx-Nn" của file giai đoạn + `11_Backlog_tu_note_san_pham.md`.
- **Ý tưởng/nợ mới phát sinh** → `11_Backlog_tu_note_san_pham.md`, không để trong đầu.
- Diagram PlantUML nằm ở `docs/diagram/<ten>/<ten>.puml` kèm `.png` export — sửa `.puml` thì phải export lại `.png`.

**Định nghĩa "xong một giai đoạn"** (00 §5):

- [ ] Outcome người dùng đã mô tả trong file giai đoạn đạt được
- [ ] FR / acceptance liên quan pass thủ công
- [ ] Không còn hack "tạm" chặn giai đoạn sau (hoặc đã ghi nợ rõ)
- [ ] Checklist nghiệm thu đã cập nhật

---

## BMAD Workflow Rules

> Cài đặt: **BMAD 6.10.0** (`_bmad/_config/manifest.yaml`), 46 skill `bmad-*` trong `.claude/skills/`.
> Artifact ra `_bmad-output/planning-artifacts` và `_bmad-output/implementation-artifacts`; `project_knowledge` trỏ `docs/`.
> Ngôn ngữ: Vietnamese (pin ở `_bmad/custom/config.toml` — lớp team, sống sót qua lần cài lại installer).

### Feature / epic mới (> 1 ngày)

```
1. /bmad-help                           # Đang ở đâu? Bước tiếp theo?
2. /bmad-prd                            # Yêu cầu (create | update | validate — tự nhận intent)
3. /bmad-architecture                   # Thiết kế kỹ thuật
4. /bmad-create-epics-and-stories       # Bẻ nhỏ thành story
5. /bmad-check-implementation-readiness # Cổng kiểm tra trước khi code
6. /bmad-sprint-planning                # Xếp sprint
7. LẶP mỗi story:
   a. /bmad-create-story                # Chi tiết hóa story
   b. /bmad-dev-story                   # Implement
   c. /bmad-code-review                 # Review trước khi merge
8. /bmad-retrospective                  # Rút kinh nghiệm sau epic
```

### Task nhỏ / bug fix (< 1 ngày)

```
/bmad-quick-dev
```

### Đổi hướng giữa chừng

```
/bmad-correct-course      # Điều chỉnh kế hoạch chính thức
/bmad-prd                 # Cập nhật PRD nếu yêu cầu đổi
```

### Quy tắc BMAD

- **Mỗi lệnh `/bmad-*` = một chat context mới.** Không nhồi nhiều workflow vào một phiên.
- Skill đã DEPRECATED (`bmad-create-prd`, `bmad-edit-prd`, `bmad-validate-prd`, `bmad-create-architecture`) vẫn chạy được nhưng sẽ bị gỡ ở v7 — dùng `/bmad-prd` và `/bmad-architecture`.
- Muốn đổi hành vi skill: **KHÔNG** sửa file trong `.claude/skills/` hay `_bmad/config.toml`. Dùng `/bmad-customize` → ghi override vào `_bmad/custom/`.
- BMAD sinh artifact vào `_bmad-output/`; tài liệu chính thức của sản phẩm vẫn ở `docs/` — khi artifact đã chốt thì kết tinh về `docs/` chứ không để hai nguồn mâu thuẫn.

---

## Git Conventions

- Branch từ `main`; **không** commit thẳng lên `main` khi chưa được yêu cầu.
- Commit message tiếng Việt hoặc tiếng Anh đều được, nhưng phải nêu **giai đoạn / task ID** khi có: `G5-T5.3: lưu highlight qua overlay store`.
- Chỉ commit/push khi người dùng yêu cầu.
- `.claude/settings.local.json` và `_bmad/custom/*.user.toml` là file cá nhân — không commit.

---

## Key Files Reference

| Việc cần làm | File |
|---|---|
| Thêm IPC channel | `source/apps/reading-book-desktop/electron/ipc/channels.ts` |
| Type contract renderer↔main | `source/apps/reading-book-desktop/electron/ipc/api-types.ts` |
| Allowlist preload | `source/apps/reading-book-desktop/electron/preload.ts` |
| Cấu hình cửa sổ / lifecycle | `source/apps/reading-book-desktop/electron/main.ts` |
| Thêm format tài liệu | `source/apps/reading-book-desktop/electron/adapters/importer-registry.ts` |
| Đổi schema DB | `source/apps/reading-book-desktop/electron/persistence/migrations/` |
| Port / interface domain | `source/packages/domain/ports/` |
| Feature flag | `source/packages/config/features.ts` |
| Token theme đọc | `source/packages/config/theme.ts` + `src/styles/theme.css` |
| Kế hoạch giai đoạn | `docs/ke-hoach-trien-khai/00_Tong_quan_va_thu_tu.md` |
| Checklist nghiệm thu | `docs/ke-hoach-trien-khai/10_Checklist_nghiem_thu.md` |
| Thiết kế hệ thống | `docs/software/SDS.md` |

---

## Working Rules

- **Mock design = file HTML CỤC BỘ.** Khi được yêu cầu "tạo mock design", dùng skill `mock-design-local`, ghi ra file HTML trong repo (`docs/mockups/`), **không** publish Claude Artifact.
- **Bám mockup có sẵn.** `docs/mockups/*.html` là nguồn UI đã chốt; muốn lệch phải nêu lý do và cập nhật lại mockup.
- **Đọc trước khi sửa.** Trước khi động vào Reader/Library, đọc file giai đoạn tương ứng trong `docs/ke-hoach-trien-khai/` — phần lớn quyết định đã có sẵn ở đó.
- **Mobile**: đọc `source/apps/reading-book-mobile/AGENTS.md` trước khi viết code Expo (Expo 57 API đã đổi nhiều).
- Không tự ý mở rộng phạm vi sang G7 (AI) / G8 (linked libraries, mobile) khi MVP G0–G6 chưa xong — xem "Phạm vi cố ý không làm sớm" (00 §6).
