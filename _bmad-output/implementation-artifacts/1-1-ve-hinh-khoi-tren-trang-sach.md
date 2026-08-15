---
baseline_commit: ac018130181a8182e5f38577594ad3c1ecbdf80f
---

# Story 1.1: Vẽ hình khối trên trang sách

Status: review

Epic: 1 — Hoàn tất bộ công cụ chú thích trên EPUB
Task ID kế hoạch: **T5.11c** (`docs/ke-hoach-trien-khai/06_Giai_doan_5_Highlight_Note_Bookmark.md` §T5.11)
FR: FR-09 · BR: BR-01, BR-02 · AR: AR-02, AR-05, AR-06

---

## Story

As a **người đọc**,
I want **vẽ khung chữ nhật hoặc ellipse quanh một vùng trên trang**,
so that **tôi khoanh được sơ đồ, bảng biểu hay cụm nội dung mà bôi chọn văn bản không bao được**.

---

## Acceptance Criteria

**AC1 — Kéo thả tạo hình, thả là xong**
Given tool Shape đang bật và người đọc đã chọn màu / độ dày trong popover,
When kéo thả trên bề mặt đọc,
Then hình hiện ra bám theo con trỏ trong lúc kéo,
And khi thả thì hình được lưu ngay, không cần thao tác xác nhận thêm.

**AC2 — Bền vững qua phiên**
Given một hình vừa được vẽ,
When đóng sách rồi mở lại,
Then hình hiện đúng vị trí tương đối cũ trên đúng chapter.

**AC3 — Không thêm migration**
Given kiến trúc lưu trữ hiện có (AR-05),
When implement persistence cho hình khối,
Then dùng lại `annotations.type = 'freehand'` với `location_data` mở rộng `kind: 'rect' | 'ellipse'`,
And **KHÔNG** thêm migration mới, vì `location_data` là JSON đục.

**AC4 — Bám nội dung khi layout đổi**
Given một hình đã vẽ,
When người đọc đổi cỡ cửa sổ, đổi font size hoặc đổi layout cột,
Then hình vẫn bám đúng vùng nội dung — dùng toạ độ chuẩn hoá như stroke bút chì (`iframeClientToNormalizedInkPoint`).

**AC5 — Không sinh bản ghi rác**
Given tool Shape đang bật,
When người đọc click mà không kéo, hoặc bấm Esc giữa chừng,
Then không tạo bản ghi hình rỗng nào.

**AC6 — Không thêm kênh IPC**
Given biên IPC hiện có (AR-06),
When lưu hình khối,
Then dùng lại `overlay:saveAnnotation`, không thêm kênh mới.

---

## Tasks / Subtasks

- [x] **Task 1 — Mở rộng geometry model + persistence ở `packages/shared`** (AC: 2, 3)
  - [x] `packages/shared/models/reader-session.ts`: thêm `FreehandShapeKind = 'rect' | 'ellipse'`; thêm `FreehandShapeLocation = { v: 1; kind: FreehandShapeKind; points: FreehandPoint[] }`; thêm union `FreehandGeometryLocation = FreehandPathLocation | FreehandShapeLocation`. **Giữ nguyên** `FreehandPathLocation` (bản ghi cũ phải parse y như trước).
  - [x] `ReaderShapeAnnotation` + `FreehandDraftStroke`: thêm `shapeKind?: FreehandShapeKind` (optional — `undefined` = stroke bút chì, tương thích ngược 100%).
  - [x] `packages/shared/models/freehand-persistence.ts`: `parseFreehandLocation` chấp nhận thêm `kind === 'rect' | 'ellipse'` (đúng 2 điểm), trả về union; thêm `serializeFreehandShape(kind, start, end)` chuẩn hoá về `[topLeft, bottomRight]` bằng min/max trước khi ghi; `annotationDtoToReaderFreehand` map `loc.kind` → `shapeKind` (bỏ qua khi `'path'`).
  - [x] `packages/shared/models/index.ts`: export type + hàm mới (barrel `export { … } from './….js'` — giữ đúng kiểu liệt kê tường minh của package `shared`).
  - [x] **Unit test bắt buộc** — xem mục Testing bên dưới.

- [x] **Task 2 — Vẽ hình khối vào ink layer** (AC: 1, 4)
  - [x] `src/reader/overlays/ink-iframe-layer.ts`: `InkPaintableStroke` thêm `shapeKind?: FreehandShapeKind`; trong `paintStrokePath`, khi có `shapeKind` thì sinh `d` hình khối thay vì polyline — **vẫn dùng element `<path>`** (xem "Quyết định kỹ thuật" #2).
  - [x] `readerShapeToInkStroke` + `draftToInkStroke`: chuyển tiếp `shapeKind`.
  - [x] Không đụng CSS `.rb-ink-svg path` và không thêm element SVG loại mới.

- [x] **Task 3 — Chọn rect / ellipse trong popover** (AC: 1)
  - [x] `packages/shared/models/reader-session.ts`: `DrawToolSettings` thêm `shapeKind: FreehandShapeKind` (**bắt buộc, không optional**); `DEFAULT_DRAW_SETTINGS` thêm `shapeKind: 'rect'`.
    → Đã kiểm: `DEFAULT_DRAW_SETTINGS` là **nơi duy nhất** tạo object literal đủ field; 6 call site còn lại đều là `Partial<DrawToolSettings>` patch hoặc pass-through. Thêm field bắt buộc không phá chỗ nào — đừng làm optional để "cho an toàn".
  - [x] `src/screens/Reader/components/chrome/DrawingToolOptionsPopover.tsx`: thêm hàng chọn Rectangle / Ellipse, **chỉ render khi `tool === 'shape'`** (popover dùng chung với Pencil — Pencil không được mọc thêm option).
  - [x] Giữ nguyên pattern nút hiện có: `aria-pressed`, `aria-label`, class token `lib-*`, `onChange({ shapeKind })`.

- [x] **Task 4 — Gesture kéo thả trong `EpubRenderer`** (AC: 1, 5)
  - [x] `EpubRenderer.tsx` dòng ~199: đổi prop `drawingTool?: 'pencil' | null` → `'pencil' | 'shape' | null`; cập nhật JSDoc (đang ghi "shape/eraser stay inert until T5.11c/d").
  - [x] `inkDraftRef` (dòng ~816): thêm `shapeKind?: FreehandShapeKind`.
  - [x] pointerdown (dòng ~1477, nhánh `tool === 'annotate'`): bỏ điều kiện `!== 'pencil'`; khi `drawingTool === 'shape'` khởi tạo draft `points: [point, point]` + `shapeKind` từ `drawSettingsRef.current`.
  - [x] `appendInkDraftPoint`: khi draft là shape thì **thay thế** `points[1]` (không dùng `appendFreehandPoint` — hàm đó dedupe + append, sai với shape).
  - [x] `endInkDraftStroke`: khi commit shape, chỉ gọi `onFreehandStrokeComplete` nếu bbox đủ lớn (`MIN_SHAPE_SIZE_NORMALIZED = 0.01`, xem #4); ngược lại huỷ im lặng, repaint sạch, không toast.
  - [x] Esc trong lúc kéo: đăng ký `keydown` trên `session.doc` của iframe khi draft mở, huỷ draft khi `key === 'Escape'`; gỡ listener khi kết thúc. **Bắt buộc** — Escape toàn cục ở `useReaderChromeUi.ts:273` gắn trên `window` của top document, sự kiện bàn phím trong iframe EPUB không nổi lên đó.

- [x] **Task 5 — Persist + hydrate** (AC: 2, 3, 6)
  - [x] `useReaderAnnotations.ts` (`handleFreehandStrokeComplete`, dòng ~1446): nhận `shapeKind` từ input; khi có thì `locationData = serializeFreehandShape(...)`, khi không thì giữ `serializeFreehandPoints(points)`; gán `shapeKind` vào `ReaderShapeAnnotation`.
  - [x] Giữ nguyên `persistFreehand` → `overlayApi.saveAnnotation(readerFreehandToAnnotationInput(...))`. Không thêm hàm persist mới, không thêm kênh IPC.
  - [x] `ReaderScreen.tsx` dòng ~592: `drawingTool={annotations.activeTool === 'pencil' ? 'pencil' : annotations.activeTool === 'shape' ? 'shape' : null}`.
  - [x] Hydrate (`useReaderBookOpen.ts` dòng ~222): **không sửa** — `listAnnotations({ types: ['freehand'] })` đã bao hình khối; chỉ cần `annotationDtoToReaderFreehand` ở Task 1 map đúng `shapeKind`. Xác minh bằng tay: vẽ → đóng sách → mở lại.

- [x] **Task 6 — Verification + tài liệu**
  - [x] `cd source && npm test` (test mới pass) · `npm run typecheck:packages` sạch
  - [x] `cd source/apps/reading-book-desktop && npx tsc --noEmit` sạch · `npm run lint` **không tệ hơn baseline** (11 lỗi + 16 cảnh báo có sẵn)
  - [x] Cập nhật `docs/ke-hoach-trien-khai/06_Giai_doan_5_Highlight_Note_Bookmark.md` — đánh dấu T5.11c xong, ghi rõ quyết định "shape dùng lại `type=freehand`, `kind: rect|ellipse`, không migration".
  - [x] Thêm ô nghiệm thu Pencil/Shape vào `docs/ke-hoach-trien-khai/10_Checklist_nghiem_thu.md` §G5 — ô **cố ý để trống** vì nghiệm thu tay trên GUI chưa chạy (xem Completion Notes).

---

## Dev Notes

### 1. Trạng thái code hiện tại — đọc trước khi sửa

Toàn bộ đường ống Pencil **đã chạy end-to-end**. Story này chèn nhánh `shape` vào đúng đường ống đó, **không** dựng đường ống thứ hai.

| File | Trạng thái | Story này làm gì |
| :--- | :--- | :--- |
| `packages/shared/models/reader-session.ts` | `FreehandPathLocation.kind` là literal `'path'` cứng | **UPDATE** — thêm union shape |
| `packages/shared/models/freehand-persistence.ts` | `parseFreehandLocation` **reject** mọi `kind !== 'path'` (dòng 169) | **UPDATE** — nới parse, thêm serializer shape |
| `src/reader/overlays/ink-iframe-layer.ts` | Chỉ vẽ polyline `<path>` trong SVG unit viewBox `0 0 1 1` | **UPDATE** — sinh `d` cho rect/ellipse |
| `src/reader/renderers/epub/EpubRenderer.tsx` | `drawingTool?: 'pencil' \| null`; pointerdown `if (drawingToolRef.current !== 'pencil') return` (dòng 1479) | **UPDATE** — nhận `'shape'`, gesture 2 điểm |
| `src/screens/Reader/logic/hooks/useReaderAnnotations.ts` | `handleFreehandStrokeComplete` luôn serialize path | **UPDATE** — rẽ nhánh theo `shapeKind` |
| `src/screens/Reader/ReaderScreen.tsx` | Ép cứng `activeTool === 'pencil' ? 'pencil' : null` (dòng 592) | **UPDATE** — 1 dòng |
| `src/screens/Reader/components/chrome/DrawingToolOptionsPopover.tsx` | Chỉ có Stroke + Color, dùng chung Pencil/Shape | **UPDATE** — thêm chọn kind (chỉ khi `tool === 'shape'`) |
| `src/screens/Reader/components/chrome/ToolsMenu.tsx` | Tool Shape đã có icon, đã chọn được, double-click đã mở popover | **KHÔNG SỬA** |
| `src/screens/Reader/logic/hooks/useReaderBookOpen.ts` | Hydrate `types: ['freehand']` — đã bao shape | **KHÔNG SỬA** |
| `electron/ipc/overlay.ipc.ts` · `channels.ts` · `api-types.ts` · `preload.ts` | `saveAnnotation` validate `Annotation.isType(type)` + `locationData` là string non-empty, **không** soi nội dung JSON | **KHÔNG SỬA** (AC6) |
| `electron/persistence/migrations/` | Đã tới `012_annotations_v2.sql` | **KHÔNG THÊM FILE** (AC3) |

**Hành vi phải giữ nguyên (regression):**
- Pencil vẽ / lưu / hydrate y như cũ — `shapeKind` là optional, bản ghi cũ không có `kind` shape vẫn parse thành path.
- Tool Shape hiện đã set `interactionTool = 'annotate'` qua `isCrosshairAnnotateTool` → đã chặn bôi chọn văn bản và đã có crosshair cursor. Không đổi logic này.
- `DrawingToolOptionsPopover` vẫn phải dùng được cho Pencil, không thấy option shape.

### 2. Quyết định kỹ thuật bắt buộc

**#1 — Geometry: 2 điểm bbox, không phải 4 điểm.**
`points: [topLeft, bottomRight]` chuẩn hoá 0..1, sắp min/max **lúc serialize** để renderer không phải xử lý kéo ngược chiều. Tái dùng nguyên `FreehandPoint` + `clamp01`.

```jsonc
// annotations.location_data cho hình khối
{ "v": 1, "kind": "rect", "points": [{ "x": 0.12, "y": 0.30 }, { "x": 0.48, "y": 0.55 }] }
```

**#2 — Vẫn dùng element `<path>`, KHÔNG thêm `<rect>` / `<ellipse>`.**
Lý do (ba cái, tất cả đều thật):
- CSS `.rb-ink-svg path { fill: none; vector-effect: non-scaling-stroke }` (ink-iframe-layer.ts:303) chỉ khớp `path`; thêm element mới là phải sửa CSS + nhớ set `vector-effect` thủ công.
- `INK_STROKE_ATTR` gắn trên `path` là seam mà **Story 1.2 (Eraser)** sẽ hit-test — giữ một loại element làm 1.2 rẻ đi hẳn.
- `preserveAspectRatio="none"` + viewBox unit đã lo phần scale; `d` sinh trong không gian 0..1 là đủ.

```ts
// rect
`M ${x0} ${y0} L ${x1} ${y0} L ${x1} ${y1} L ${x0} ${y1} Z`
// ellipse (hai cung nửa vòng)
`M ${cx - rx} ${cy} A ${rx} ${ry} 0 1 0 ${cx + rx} ${cy} A ${rx} ${ry} 0 1 0 ${cx - rx} ${cy} Z`
```
Đặt `fill="none"` trên element (như `paintStrokePath` đang làm) — AC yêu cầu **khung**, không phải khối đặc.

**#3 — Neo toạ độ: dùng đúng `iframeClientToNormalizedInkPoint`, cấm phát minh cơ chế mới.**
AC4 nói rõ "dùng toạ độ chuẩn hoá như stroke bút chì". **Không** thêm neo CFI (kiểu `typewriter-cfi-anchor.ts`) trong story này. Hệ quả trung thực: hình khối bám nội dung **chính xác bằng đúng mức pencil đang bám** — cùng cơ chế, cùng sai số khi reflow đổi `scrollWidth`. Nếu phát hiện lệch, đó là hạn chế có sẵn của T5.11b, **không** phải hồi quy của story này → ghi vào `docs/ke-hoach-trien-khai/11_Backlog_tu_note_san_pham.md`, đừng sửa trong story này.

**#4 — Ngưỡng chống bản ghi rác (AC5).**
```ts
const MIN_SHAPE_SIZE_NORMALIZED = 0.01 // 1% cạnh khung nội dung
// huỷ khi CẢ HAI chiều đều nhỏ hơn ngưỡng (đó là click, không phải kéo)
const tooSmall = width < MIN && height < MIN
```
Dùng `&&` chứ không `||`: người đọc có thể cố ý khoanh một dải rất dẹt quanh một dòng chữ — chặn bằng `||` sẽ giết thao tác hợp lệ đó.

**#5 — Esc phải bắt trong iframe.**
`useReaderChromeUi.ts:273` gắn `keydown` trên `window` của top document; iframe EPUB là document khác, sự kiện không nổi lên. Trong lúc draft shape mở, đăng ký listener trên chính `session.doc` (giống cách `endInkDraftStroke` thao tác trên `session.doc.documentElement`). Huỷ = clear `inkDraftRef` + `setInkDraft(null)` + `paintInkLayerNowRef.current(null)`, **không** gọi `onFreehandStrokeComplete`.

**#6 — `content` của bản ghi.**
`readerFreehandToAnnotationInput` đang hard-code `content: 'Freehand'`. Đặt theo kind (`'Rectangle'` / `'Ellipse'` / `'Freehand'`) — Story 1.3 cần nhãn nhận diện được trong sidebar. Không bắt buộc bởi AC nào của story này, nhưng làm ở đây thì 1.3 không phải quay lại sửa `packages/shared`.

### 3. Ranh giới phạm vi — KHÔNG làm trong story này

- ❌ **Eraser** — Story 1.2. Đừng đụng `activeTool === 'eraser'`.
- ❌ **Sidebar / danh sách chú thích** — Story 1.3. `NotesListPanel.tsx` giữ nguyên (bộ lọc `freehand` đang luôn rỗng là **đúng hiện trạng**, 1.3 mới sửa).
- ❌ **`ReadingCanvas.tsx`** (surface fallback cho sách không phải EPUB, đang chạy `FAKE_CHAPTERS`) — epic này là "trên EPUB". Nếu thấy nên đồng bộ thì ghi nợ vào `11_Backlog_tu_note_san_pham.md`, đừng làm kèm.
- ❌ **Di chuyển / resize hình đã vẽ**, chọn hình, đổi màu sau khi vẽ — không có trong AC nào.
- ❌ **Undo cho hình khối** — AC không yêu cầu; `annotation-undo.ts` là seam của Story 1.2.
- ❌ **Migration mới, kênh IPC mới, dependency mới** — AC3 + AC6.
- ❌ Refactor `EpubRenderer.tsx` (2696 dòng) hay `useReaderAnnotations.ts` (1567 dòng). Chèn tối thiểu vào chỗ đã có.

### 4. Ràng buộc kiến trúc & convention (project-context.md)

- **Import tương đối trong `packages/*` PHẢI có đuôi `.js`** (157/157 file đang vậy) — kể cả trong file test. Trong `apps/reading-book-desktop` thì **không** đuôi.
- **`packages/*` bật `noUncheckedIndexedAccess`** — `points[0]` / `points[1]` trả `FreehandPoint | undefined`, phải narrow trước khi dùng. `apps/*` không có flag này; code bê qua lại sẽ phát sinh lỗi index mới → narrow, đừng tắt flag.
- **`packages/shared` phải hợp cả React 18.3.1 (desktop) lẫn 19.2.3 (mobile)** — file trong story này là TS thuần, không import React. Giữ vậy.
- **`verbatimModuleSyntax`** ở `packages/*`: type-only import phải viết `import type { … }`.
- **Cấm `any`** (toàn repo chỉ 2 chỗ, đều là interop `epubjs`). Dùng `unknown` + type guard.
- **Nháy đơn tuyệt đối** (411 single / 0 double).
- **JSDoc một dòng trích nguồn** cho mọi hàm/module mới — quy ước mạnh nhất repo (102 chỗ). Mã hợp lệ: `T5.11c`, `SDS §x.y`, `FR-09`, `BR-01`.
  ```ts
  /** Shape geometry (rect/ellipse) ↔ opaque `annotations.location_data` (T5.11c). */
  ```
- **Không có Prettier/EditorConfig** — bám style của file đang sửa, đừng reformat cả file.
  ⚠️ `freehand-persistence.ts` và `ink-iframe-layer.ts` hiện có **một dòng trống chèn giữa mỗi dòng code** (dị thường thật của repo, không phải lỗi hiển thị). Giữ nguyên style file khi chèn code vào đó; **đừng** dọn lại toàn file — nhiễu diff sẽ nuốt mất phần thay đổi thật.
- **BR-01 / BR-02**: hình khối là overlay SQLite, không bao giờ ghi vào file EPUB gốc.
- **NFR-02**: không popup / toast chen ngang trong vùng đọc. Click hụt (AC5) im lặng tuyệt đối. Chỉ dùng `setToast` khi persist thất bại — đúng như `persistFreehand` đang làm.

### 5. Testing

Chính sách (project-context.md → Testing Rules): **`packages/*` bắt buộc unit test**; `apps/*` nghiệm thu thủ công.

**Bắt buộc — file mới `source/packages/shared/models/freehand-persistence.test.ts`:**
- `parseFreehandLocation` giữ nguyên hành vi với `kind: 'path'` (chống hồi quy pencil)
- `parseFreehandLocation` đọc được `kind: 'rect'` và `kind: 'ellipse'`
- `parseFreehandLocation` trả `null` khi kind lạ, khi thiếu điểm, khi JSON hỏng
- `serializeFreehandShape` chuẩn hoá kéo ngược chiều (điểm cuối nằm trên-trái điểm đầu) về `[topLeft, bottomRight]`
- `serializeFreehandShape` clamp về 0..1 khi điểm ngoài khung
- round-trip: `serializeFreehandShape` → `parseFreehandLocation` giữ nguyên kind + toạ độ
- `annotationDtoToReaderFreehand` map `kind` → `shapeKind`, và **không** gán `shapeKind` cho bản ghi path cũ

Quy ước: đặt cạnh file nguồn (không dùng `__tests__/`), import `'./freehand-persistence.js'`, tên test mô tả **hành vi** tiếng Việt — mẫu có sẵn ở `packages/domain/models/location.test.ts`.
Vitest tự resolve đuôi `.js` → `.ts`, **không** cần plugin hay alias phụ (đã kiểm chứng, 20/20 test pass).

**Nghiệm thu thủ công (`npm run dev`) — không thay được bằng test:**
1. Bật Shape → double-click tool → popover có Rectangle/Ellipse + màu + độ dày
2. Kéo trên trang → khung hiện bám con trỏ theo thời gian thực (AC1)
3. Thả → khung ở lại, không hộp thoại xác nhận (AC1)
4. Đóng sách → mở lại → khung đúng chỗ, đúng chapter (AC2)
5. Đổi font size / bật-tắt cột / resize cửa sổ → khung vẫn bao đúng vùng (AC4)
6. Click không kéo → không có gì; Esc giữa lúc kéo → không có gì (AC5)
7. Chuyển sang Pencil vẽ → vẫn hoạt động y như trước (regression)
8. Kiểm DB: `annotations` có row `type='freehand'`, `location_data` chứa `"kind":"rect"`; số file trong `electron/persistence/migrations/` **không đổi** (AC3)

**Baseline verification — biết trước để khỏi hoảng:**

| Lệnh | Baseline 2026-08-15 |
| :--- | :--- |
| `cd source && npm test` | ✅ 20/20 pass |
| `cd source && npm run typecheck:packages` | ✅ sạch |
| `cd source/apps/reading-book-desktop && npx tsc --noEmit` | ✅ sạch |
| `cd source/apps/reading-book-desktop && npm run lint` | 🔴 **ĐỎ SẴN — 11 lỗi + 16 cảnh báo** |

`npm run lint` đang fail trên code có sẵn (`--max-warnings 0`). Yêu cầu: **không làm tệ hơn baseline**. Đừng "sửa" `react-hooks/exhaustive-deps` ngoài phạm vi story — nó đổi hành vi runtime của `EpubRenderer`.

### 6. Bối cảnh từ git

Commit gần nhất `ac01813 "app"` là commit lớn dựng chính đường ống này: `ink-iframe-layer.ts`, `freehand-persistence.ts`, `EpubRenderer.tsx`, `useReaderAnnotations.ts`, `reader-session.ts` được tạo/sửa **cùng lúc**. Đọc theo cụm đó để thấy pattern; story này lặp lại đúng pattern cho shape.

Pattern lặp đi lặp lại trong `EpubRenderer` mà bạn phải theo:
- Mọi callback/state cần đọc trong event handler đều có bản `xxxRef.current = xxx` gán thẳng khi render (`drawingToolRef`, `drawSettingsRef`, `freehandStrokesRef`…). Handler đăng ký một lần với `[]` deps rồi đọc qua ref. **Đừng** thêm deps vào `useCallback`/`useEffect` đang có — sẽ re-register listener trong iframe và làm rơi pointer capture.
- Thao tác DOM iframe luôn bọc `try { … } catch { /* ignore */ }` (pointer capture có thể throw). Giữ nguyên.

Lưu ý repo: **chưa có CI, chưa có PR gate** — 8 commit đều nằm thẳng trên `main`. Mọi verification chạy tay. Chỉ commit khi người dùng yêu cầu; message nêu task ID: `G5-T5.11c: vẽ hình khối rect/ellipse trên EPUB`.

### 7. Thư viện / phiên bản

**Không thêm dependency nào.** Story dùng SVG path thuần trong iframe do `epubjs` ^0.3.93 tạo — không chạm API epubjs, không cần nghiên cứu phiên bản.

Nhắc lại hai bẫy stack đã biết: `foliate-js` ^1.0.1 còn trong `dependencies` nhưng **đã bị loại** (spike T3.1, SDS §2.10.1) — không import. `npm install` chỉ chạy ở `source/`, không bao giờ trong thư mục app.

### 8. Nợ tài liệu phát sinh từ story này

- `docs/mockups/reading.html` **không** mô tả toolbar Pencil / Shape / Eraser hay popover tuỳ chọn — UI đã đi trước mockup từ T5.11a. Việc thêm ô chọn Rectangle/Ellipse vào popover vì vậy không lệch mockup nào đang có. Ghi vào `11_Backlog_tu_note_san_pham.md`: "mockup reading.html chưa có nhóm tool vẽ — cần cập nhật cho khớp code".
- Sau Epic 1 cần đồng bộ `06_Giai_doan_5_Highlight_Note_Bookmark.md` §2.5 về sidebar 5 tab (ghi chú của Epic 1, không thuộc story này).

---

## Project Context Reference

Đọc **trước khi viết dòng code đầu tiên**: `_bmad-output/project-context.md` (103 rule bắt buộc). Các mục sát story này: "Import tương đối", "tsconfig chia hai tầng", "Electron — biên IPC", "Testing Rules", "JSDoc một dòng trích nguồn", "Bất biến sản phẩm".
Khi phân vân giữa hai cách, chọn cách **hạn chế hơn**. Nếu code thật lệch khỏi rule trong file đó: **báo lại, đừng im lặng làm theo code**.

---

## References

- [Source: `_bmad-output/planning-artifacts/epics.md#Story 1.1: Vẽ hình khối trên trang sách`] — AC gốc
- [Source: `_bmad-output/planning-artifacts/epics.md#Epic 1`] — trạng thái nền, xác minh code 2026-08-15
- [Source: `docs/ke-hoach-trien-khai/06_Giai_doan_5_Highlight_Note_Bookmark.md` §T5.11c] — "Vẽ shape cơ bản (rect / ellipse) — kéo thả"
- [Source: `docs/ke-hoach-trien-khai/10_Checklist_nghiem_thu.md` §G5] — ô nghiệm thu cần tick
- [Source: `docs/software/SDS.md` §2.3, §2.6, §2.10] — Layered + Ports & Adapters, persistence
- [Source: `docs/software/SRS.md` §2.8 BR-01/BR-02] — file gốc read-only
- [Source: `_bmad-output/project-context.md`] — quy tắc code bắt buộc
- Code: `packages/shared/models/reader-session.ts:238-276` · `packages/shared/models/freehand-persistence.ts:155-193, 311-429` · `src/reader/overlays/ink-iframe-layer.ts:285-355, 393-505` · `src/reader/renderers/epub/EpubRenderer.tsx:196-203, 806-934, 1475-1514, 2346-2381` · `src/screens/Reader/logic/hooks/useReaderAnnotations.ts:1433-1478` · `src/screens/Reader/ReaderScreen.tsx:592-597` · `src/screens/Reader/logic/hooks/useReaderBookOpen.ts:222-236` · `electron/ipc/overlay.ipc.ts:150-189`

---

## Dev Agent Record

### Agent Model Used

claude-opus-5[1m] (Claude Code — `/bmad-dev-story`), 2026-08-15

### Debug Log References

- `npm` / `npx` không chạy được trong shell của phiên này (`_nvm_lazy_load` lỗi → `FUNCNEST`). Đã chạy trực tiếp binary: `source/node_modules/.bin/vitest`, `source/node_modules/.bin/tsc`, `apps/reading-book-desktop/node_modules/.bin/eslint`. Đây là vấn đề môi trường shell, **không** phải cấu hình repo.

### Completion Notes List

**Đã làm (theo AC):**

- **AC1 / AC4** — Shape kéo thả trên EPUB: pointerdown mở draft 2 điểm `[anchor, corner]`, pointermove thay điểm thứ hai (không `appendFreehandPoint`), pointerup commit ngay, không hộp thoại. Toạ độ đi qua đúng `iframeClientToNormalizedInkPoint` như pencil — không thêm cơ chế neo mới.
- **AC2** — Hydrate chạy qua đường có sẵn `listAnnotations({ types: ['freehand'] })` → `annotationDtoToReaderFreehand`; hàm này giờ map `loc.kind` → `shapeKind`. `useReaderBookOpen.ts` **không sửa một dòng nào**.
- **AC3** — Không thêm migration. Thư mục `electron/persistence/migrations/` vẫn đúng 12 file. `location_data` mở rộng trong JSON đục.
- **AC5** — Ngưỡng `MIN_SHAPE_SIZE_NORMALIZED = 0.01`, huỷ khi **cả hai** chiều nhỏ hơn ngưỡng (`&&`) → dải dẹt quanh một dòng chữ vẫn hợp lệ. Huỷ im lặng, repaint sạch, không toast (NFR-02).
- **AC6** — Không thêm kênh IPC. `persistFreehand` → `overlay:saveAnnotation` giữ nguyên; 4 file biên IPC không đụng tới.

**Hai quyết định vượt ngoài mô tả từng chữ của task, đều phục vụ AC5 — cần review kỹ:**

1. **Lớp bảo vệ thứ hai cho Esc.** Task 4 chỉ yêu cầu listener `keydown` trong iframe. Nhưng nếu iframe **không** giữ focus, Esc rơi vào handler toàn cục ở `useReaderChromeUi.ts:242-254` → `leaveAnnotateToolViaEscape()` đổi tool sang `hand`, còn draft vẫn nằm trong `inkDraftRef` và sẽ **commit lúc thả chuột** — đúng thứ AC5 cấm. Đã thêm một `useEffect` phụ thuộc `drawingTool`: khi tool rời khỏi `'shape'` mà draft shape đang mở thì huỷ draft. Cũng bao luôn trường hợp đổi tool trên toolbar giữa lúc kéo.
2. **Dọn listener Esc khi đổi chapter.** Effect "drop in-progress ink when the rendered section changes" có sẵn không gọi cleanup nào; thêm 2 dòng gỡ listener để listener mới không rò rỉ.

**Chi tiết triển khai đáng chú ý:**

- Hình khối **vẫn là `<path>`** trong SVG unit viewBox (quyết định #2 của story). Rect = 4 đoạn `L` + `Z`; ellipse = hai cung `A` nửa vòng. CSS `.rb-ink-svg path` và seam `INK_STROKE_ATTR` cho Eraser (Story 1.2) giữ nguyên.
- `serializeFreehandShape` clamp về 0..1 **trước** rồi mới sắp min/max — là **nơi duy nhất** chuẩn hoá bbox. `handleFreehandStrokeComplete` parse lại chuỗi vừa serialize để state trong phiên trùng khít với thứ sẽ hydrate lần sau (thay vì tự sắp lại lần hai).
- `readerFreehandToAnnotationInput.content` giờ theo kind (`Rectangle` / `Ellipse` / `Freehand`) qua `freehandContentLabel` — chuẩn bị sẵn cho Story 1.3, bản ghi pencil cũ vẫn ra `'Freehand'`.
- `DrawToolSettings.shapeKind` để **bắt buộc** đúng như story chỉ định. Đã truy vết: `drawSettings` là state React thuần seed từ `DEFAULT_DRAW_SETTINGS`, **không** persist ra electron-store, không parse từ JSON → không có lỗ hydration khi thêm field bắt buộc.

**⚠️ Còn nợ — nghiệm thu tay chưa chạy:**

8 bước nghiệm thu GUI ở mục Testing của story (kéo thả thật, đóng/mở sách, đổi font size, kiểm row trong SQLite) **chưa được thực hiện** — cần chạy `npm run dev` trên máy có màn hình. Vì vậy ô nghiệm thu vừa thêm ở `10_Checklist_nghiem_thu.md` §G5 và ô T5.11c ở `06_Giai_doan_5` §4 **cố ý để trống**, không tick khống. Phần tự động (39/39 unit test, tsc, lint) đã xanh.

**Nợ tài liệu đã ghi** vào `11_Backlog_tu_note_san_pham.md`: `DOC-DRAW1` (mockup `reading.html` chưa có nhóm tool vẽ) và `DOC-DRAW2` (T5.11b/T5.11e trong doc giai đoạn chưa in đậm dù code đã chạy).

**Ranh giới đã giữ:** không đụng Eraser, `NotesListPanel.tsx`, `ReadingCanvas.tsx`, `annotation-undo.ts`; không refactor `EpubRenderer.tsx` / `useReaderAnnotations.ts`; không thêm dependency.

### File List

**Thêm mới:**

- `source/packages/shared/models/freehand-persistence.test.ts`

**Sửa — `packages/shared`:**

- `source/packages/shared/models/reader-session.ts`
- `source/packages/shared/models/freehand-persistence.ts`
- `source/packages/shared/models/index.ts`

**Sửa — `apps/reading-book-desktop`:**

- `source/apps/reading-book-desktop/src/reader/overlays/ink-iframe-layer.ts`
- `source/apps/reading-book-desktop/src/reader/renderers/epub/EpubRenderer.tsx`
- `source/apps/reading-book-desktop/src/screens/Reader/ReaderScreen.tsx`
- `source/apps/reading-book-desktop/src/screens/Reader/components/chrome/DrawingToolOptionsPopover.tsx`
- `source/apps/reading-book-desktop/src/screens/Reader/logic/hooks/useReaderAnnotations.ts`

**Sửa — tài liệu:**

- `docs/ke-hoach-trien-khai/06_Giai_doan_5_Highlight_Note_Bookmark.md`
- `docs/ke-hoach-trien-khai/10_Checklist_nghiem_thu.md`
- `docs/ke-hoach-trien-khai/11_Backlog_tu_note_san_pham.md`
- `_bmad-output/implementation-artifacts/sprint-status.yaml`
- `_bmad-output/implementation-artifacts/1-1-ve-hinh-khoi-tren-trang-sach.md`

### Change Log

| Ngày | Thay đổi |
| :--- | :--- |
| 2026-08-15 | **(NGOÀI STORY — Admin yêu cầu riêng sau khi story xong)** Dọn sạch nợ lint tồn đọng: 11 lỗi + 16 cảnh báo → **0/0**. Đụng 15 file không thuộc story này (`.eslintrc.cjs`, `http-url-fetcher.ts`, `openEpubjs.ts`, `TypewriterRichEditor.tsx`, `useReaderNavigation.ts`, 3 file tách khỏi component, …). Xem `project-context.md` → "Nợ lint đã trả" để biết từng nhóm xử lý ra sao. **Review tách riêng khỏi phần T5.11c.** |
| 2026-08-15 | T5.11c — vẽ hình khối rect / ellipse trên EPUB: mở rộng geometry `location_data` (`kind: rect \| ellipse`), gesture kéo thả 2 điểm, popover chọn loại hình, persist qua `overlay:saveAnnotation` có sẵn. Thêm 19 unit test cho `freehand-persistence`. Không migration mới, không kênh IPC mới, không dependency mới. |
