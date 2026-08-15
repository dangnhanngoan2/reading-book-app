---
stepsCompleted:
  [
    'step-01-validate-prerequisites',
    'step-02-design-epics',
    'step-03-create-stories',
    'step-04-final-validation',
  ]
status: 'complete'
epicCount: 5
storyCount: 27
acceptanceCriteriaCount: 129
inputDocuments:
  - docs/software/SRS.md
  - docs/software/SDS.md
  - docs/ke-hoach-trien-khai/06_Giai_doan_5_Highlight_Note_Bookmark.md
  - docs/ke-hoach-trien-khai/07_Giai_doan_6_PDF_TXT_MD_va_App_Settings.md
  - docs/ke-hoach-trien-khai/10_Checklist_nghiem_thu.md
  - docs/ke-hoach-trien-khai/00_Tong_quan_va_thu_tu.md
  - docs/mockups/reading.html
  - docs/mockups/library.html
  - docs/mockups/setting.html
  - docs/mockups/import.html
  - docs/reading-habbit/Reading_App_Design_System.md
  - _bmad-output/project-context.md
scope: 'G5 (còn lại) + G6 — tới cổng ra MVP Desktop'
codeVerified: '2026-08-15'
---

# Reading Book App - Epic Breakdown

## Overview

Tài liệu này phân rã yêu cầu thành epic và story thực thi được cho **phạm vi G5 (phần còn lại) + G6**, tức chặng cuối trước **cổng ra MVP Desktop**.

Khác với dự án BMAD thông thường, đầu vào ở đây **không** phải PRD/Architecture do BMAD sinh, mà là bộ tài liệu có sẵn của dự án: `SRS.md` (vai trò PRD), `SDS.md` (vai trò Architecture), `docs/ke-hoach-trien-khai/` (kế hoạch thi công có task ID), `docs/mockups/` + Design System (vai trò UX contract).

Trạng thái thực tế đã được **xác minh bằng cách đọc code** ngày 2026-08-15, không dựa vào checklist — vì code đang đi trước tài liệu.

---

## Requirements Inventory

### Functional Requirements

Trích từ `docs/software/SRS.md` §3.1. FR-01…FR-14 là MVP (P0); FR-30 thuộc Phase 3 (G8, ngoài phạm vi).

| ID | Yêu cầu | Acceptance chi tiết trong SRS | Trong phạm vi G5+G6 |
| :--- | :--- | :--- | :--- |
| FR-01 | Import từ file máy vào thư viện local | ✅ có | Một phần — T6.7 (đủ 6 format) |
| FR-02 | Mở sách và render nội dung | ✅ có | ✅ T6.1, T6.4, T6.5, T6.5a, T6.5b |
| FR-03 | Lật trang / cuộn mượt, UI ẩn mặc định | ✅ có | — (đã đạt ở G3) |
| FR-04 | Theme light / sepia / dark + font / size / line-height | ✅ có | — (đã đạt ở G4) |
| FR-05 | Lưu & khôi phục vị trí đọc | ✅ có | ✅ T6.3, T6.4 (codec cho format mới) |
| FR-06 | Highlight selection (≤ 2 thao tác) | ✅ có | ✅ T6.2 (overlay PDF) |
| FR-07 | Thêm / sửa / xóa note gắn đoạn | ✅ có | — (đã xong ở G5) |
| FR-08 | Danh sách thư viện + Continue Reading | ✅ có | ✅ T6.11, T6.12 |
| FR-09 | Trang tổng hợp highlight & note theo sách | ✅ có | ✅ T5.7b (lệch spec) |
| FR-10 | Last-read location (không dùng % hoàn thành) | ✅ có | — (đã đạt ở G4) |
| FR-11 | Đánh dấu trang (bookmark) | ❌ **chỉ có 1 dòng bảng, KHÔNG có acceptance** | — (code đã xong) |
| FR-12 | Xóa sách kèm cascade dữ liệu liên quan | ❌ **chỉ có 1 dòng bảng, KHÔNG có acceptance** | ✅ T6.10 — **ưu tiên cao** |
| FR-13 | Import từ URL (direct file → sandbox local) | ✅ có | Một phần — T6.7 |
| FR-14 | Collections — tạo tập sách do user gom | ❌ **chỉ có 1 dòng bảng, KHÔNG có acceptance** | ✅ T6.11a |

> ⚠️ **Nợ tài liệu:** FR-11, FR-12, FR-14 chưa có Given/When/Then trong SRS. Acceptance criteria cho story tương ứng sẽ phải **viết mới** ở step 3, lấy nguồn từ SDS + mockup + BR liên quan, rồi nên bổ sung ngược lại vào SRS.

### NonFunctional Requirements

> ⚠️ **SRS không có mục NFR riêng.** File kết thúc ở FR-10 (dòng 736); không tồn tại §3.2. Các NFR dưới đây được trích từ vị trí chúng xuất hiện rải rác trong acceptance của FR khác, trong Business Rules §2.8, và trong checklist nghiệm thu.

| ID | Yêu cầu | Nguồn trích |
| :--- | :--- | :--- |
| NFR-02 | Không popup giữa phiên đọc (rate app, promo, ads trong vùng đọc) | SRS §2.7 WF-03, FR-03 acceptance |
| NFR-03 | Đổi theme / font / size / line-height **không** reload toàn bộ document | SRS FR-04 acceptance, §2.7 |
| NFR-07 | Contrast tối thiểu — không cho chọn tổ hợp nền/chữ phá độ đọc | SRS §2.8 BR-05 |
| NFR-11 | Không identity app — không email/password, không OAuth2 đăng nhập | SRS §2.8 BR-08 |
| NFR-NS | **North star:** mở app → đọc lại < ~3s (thư viện local) | `10_Checklist_nghiem_thu.md` — Cổng MVP Desktop |

### Additional Requirements

Trích từ `docs/software/SDS.md`. **Không có starter template** — đây là brownfield, codebase đã tồn tại và `SDS §2.10` đã ratify kiến trúc hiện hữu.

- **AR-01** — Kiến trúc Layered + Ports & Adapters ở biên (SDS §2.3, §2.6). Domain không import React / Electron / SQLite / epubjs.
- **AR-02** — Mỗi định dạng mới = một bộ adapter sau port: `DocumentImporter` + `DocumentRenderer` + `OverlayPainter` + `LocationCodec`, đăng ký qua registry (SDS §2.6). Cấm rải `if (format === 'pdf')` trong Presentation.
- **AR-03** — Hai họ Overlay đã chốt: `DomCssOverlay` (reflow: EPUB/TXT/MD/DOCX) và `PdfCanvasOverlay` (fixed-layout: PDF) — SDS §1.2, §2.6.
- **AR-04** — Persistence: SQLite (+FTS5) phía Main cho overlay + library metadata. **App prefs nằm ngoài SQLite** — `electron-store` (desktop) / MMKV (mobile), SDS §2.10.
- **AR-05** — Mọi thay đổi schema = migration mới `NNN_<ten>.sql`, không sửa file đã commit. Hiện tại đã tới `012_annotations_v2.sql`.
- **AR-06** — Biên IPC: thêm kênh phải sửa đủ 4 file (`channels.ts` → `api-types.ts` → `preload.ts` → `<domain>.ipc.ts`); handler **không bao giờ throw**, trả `{ ok }` result object.
- **AR-07** — Bảo mật Electron cố định: `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`; không trả path filesystem ra renderer.
- **AR-08** — EPUB engine đã chốt `epubjs` ^0.3.93 (SDS §2.10.1). `foliate-js` đã bị loại.
- **AR-09** — AI (`AiProvider`) và Linked libraries (`ExternalLibraryConnector`) giữ ở mức NoOp trong MVP; không implement trong G5/G6.

### UX Design Requirements

Trích từ `docs/mockups/*.html`, SDS §4 (Screen Design) và `docs/reading-habbit/Reading_App_Design_System.md`.

- **UX-DR1** — SCR-06 App Settings: dựng full-page đúng `docs/mockups/setting.html`, gồm mục **Linked libraries** ở dạng stub. **Cấm** mọi phần tử Account / Sign in / Log out (BR-08).
- **UX-DR2** — Phân biệt rõ hai tầng cài đặt: SCR-05 Reading Settings (per-book, lưu SQLite `reading_session_states`) và SCR-06 App Settings (app-level, lưu platform store). Người dùng phải hiểu được cái nào ảnh hưởng cái gì.
- **UX-DR3** — Empty state cho toàn app: thư viện trống, shelf trống, collection trống, sidebar Note trống, kết quả tìm kiếm trống.
- **UX-DR4** — Error state cho toàn app: import thất bại, URL hỏng, format không hỗ trợ, file mất trên đĩa, DB lỗi.
- **UX-DR5** — Overlay cho PDF phải giữ nguyên trải nghiệm highlight của EPUB (bôi chọn ≤ 2 thao tác) dù cơ chế vẽ khác (canvas thay vì DOM/CSS).
- **UX-DR6** — Ba theme đọc Day / Sepia / Night giữ nguyên token `--bg` / `--text` / `--accent`; format mới (PDF/TXT/MD/DOCX) phải áp theme nhất quán với EPUB.
- **UX-DR7** — Xóa sách phải có xác nhận rõ ràng nêu hệ quả (mất highlight / note / bookmark của sách đó) — hiện đã có `TrashConfirmDialog.tsx`, cần nối vào luồng thật.
- **UX-DR8** — Feature flag chỗ đặt ads gói Free: chừa vị trí trong layout nhưng **không** hiện ad trong vùng đọc (NFR-02).

### FR Coverage Map

| FR | Epic | Ghi chú |
| :--- | :--- | :--- |
| FR-01 Import từ file | **2, 3** | T6.7 — metadata thật cho 5 format còn lại (nay là filename stub) |
| FR-02 Mở & render | **2, 3** | PDF fixed-layout · TXT/MD/DOCX/DOC reflow |
| FR-03 Lật / cuộn mượt | **5** | Xong ở G3; Epic 5 regression cho format mới |
| FR-04 Theme + typography | **5** | Xong ở G4; UX-DR6 — format mới phải áp theme nhất quán |
| FR-05 Resume vị trí | **2, 3** | `PageRectCodec` (PDF) · `TextOffsetCodec` (text) |
| FR-06 Highlight | **2, 3** | `PdfCanvasOverlay` mới · `DomCssOverlay` tái dùng |
| FR-07 Note gắn đoạn | **5** | Xong ở G5; regression trên format mới |
| FR-08 Library + Continue Reading | **4** | Kệ Favorites / Completed / To read, drag reorder |
| FR-09 Tổng hợp highlight & note | **1** | Đồng bộ sidebar 5 tab với tài liệu |
| FR-10 Last-read location | **5** | Xong ở G4; regression |
| FR-11 Bookmark | **2, 3** | Xong ở G5 cho EPUB; mở rộng sang format mới |
| FR-12 Xoá sách cascade | **4** | 🔴 Hiện là stub trả thành công giả |
| FR-13 Import từ URL | **2, 3** | Whitelist đủ 6 format |
| FR-14 Collections | **4** | Thay `useCollections` in-memory bằng `CollectionStore` thật |

**14/14 FR đã được map.** NFR và UX-DR gom về Epic 5, trừ UX-DR5 (overlay PDF → Epic 2), UX-DR6 (theme format mới → Epic 2 + 3), UX-DR7 (xác nhận xoá sách → Epic 4).

### Quyết định đã chốt khi thiết kế epic

1. **Sidebar 5 tab là cải tiến được chấp nhận**, không phải sai lệch cần nắn. Code đã đi xa hơn kế hoạch (5 tab + bộ lọc thay vì 3 tab; `NotesListPanel` gộp mọi loại annotation). Epic 1 có story **đồng bộ tài liệu về code**, không phải ngược lại.
2. **FR-11, FR-12, FR-14 thiếu acceptance criteria trong SRS** → viết mới ở step 3, nguồn từ SDS + mockup + BR-06. Sau khi chốt nên bổ sung ngược vào `docs/software/SRS.md`.
3. **Tách PDF khỏi TXT/MD/DOCX/DOC** vì ranh giới rủi ro thật (fixed-layout + canvas overlay vs reflow + DomCssOverlay đã chứng minh), không phải tách theo tầng kỹ thuật.
4. **Gộp App Settings với polish** thành Epic 5 vì cùng phục vụ một mục tiêu duy nhất: đưa app qua cổng MVP.

## Epic List

### Epic 1: Hoàn tất bộ công cụ chú thích trên EPUB

Người đọc dùng được **trọn bộ** công cụ đánh dấu trên EPUB — không chỉ bút chì mà cả hình khối và tẩy — và danh sách chú thích trong sidebar khớp với tài liệu thiết kế.

**FRs covered:** FR-09
**Đóng lại:** G5 (T5.11c, T5.11d, đồng bộ spec T5.7a/b)
**Standalone:** Chỉ dựa vào G5 đã xong. Không epic nào sau cần nó để chạy.

### Epic 2: Đọc PDF

Người đọc mở file PDF, lật trang, zoom, **highlight ngay trên trang**, và mở lại đúng trang cũ.

**FRs covered:** FR-01, FR-02, FR-05, FR-06, FR-11, FR-13
**Tasks:** T6.1, T6.2, T6.3, T6.6 (dựng registry), T6.7 (metadata PDF), phần PDF của T5.6d / T5.11f
**Standalone:** Dựng luôn seam registry format → renderer / overlay / codec, nên tự đứng được.
**Rủi ro:** Cao nhất trong 5 epic — overlay canvas và neo toạ độ trang là thứ chưa từng làm.

### Epic 3: Đọc tài liệu văn bản — TXT · Markdown · DOCX · DOC

Người đọc mở 4 định dạng văn bản còn lại với cùng trải nghiệm đọc như EPUB: reflow, theme, highlight, note, resume.

**FRs covered:** FR-01, FR-02, FR-05, FR-06, FR-13
**Tasks:** T6.4, T6.5, T6.5a, T6.5b, T6.7 (metadata 4 format)
**Standalone:** Cắm vào registry Epic 2 đã dựng; nếu làm trước Epic 2 thì tự dựng registry.
**Rủi ro:** Thấp — tái dùng `DomCssOverlay` + `ReflowHtmlRenderer` đã chứng minh với EPUB.

### Epic 4: Quản lý thư viện thật sự

Người dùng xoá sách và dữ liệu **thật sự biến mất**, gom sách vào collection mà **còn nguyên sau khi tắt app**, và phân loại được kệ Favorites / Completed / To read.

**FRs covered:** FR-08, FR-12, FR-14
**Tasks:** T6.10 🔴, T6.10a, T6.11, T6.11a, T6.12
**Standalone:** Hoàn toàn nằm ở Library + persistence, không đụng Reader.
**Ưu tiên:** Chứa bug `deleteBook` trả `{ ok: true }` giả — nên cân nhắc đẩy lên trước.

### Epic 5: App Settings và cổng ra MVP

Người dùng chỉnh được cài đặt cấp ứng dụng và app **nhớ** giữa các phiên; mọi màn hình có empty / error state tử tế; mở app → đọc lại dưới 3 giây.

**FRs covered:** FR-03, FR-04, FR-07, FR-10 (regression toàn bộ FR-01…14 P0)
**Tasks:** T6.8, T6.9, T6.13, T6.14, T6.15, T6.16, T6.17
**NFRs:** NFR-02, NFR-03, NFR-07, NFR-11, North star < 3s
**Standalone:** Được, nhưng **phải chạy cuối** — T6.16 nghiệm thu toàn bộ FR P0 chỉ có nghĩa khi Epic 1–4 đã xong.

### Thứ tự đề xuất

```text
Epic 1 (nhỏ, đóng G5)
  → Epic 4 (chứa bug thật, độc lập hoàn toàn với Reader)
    → Epic 2 (rủi ro cao nhất — làm sớm để lộ vấn đề)
      → Epic 3 (tái dùng thành quả Epic 2)
        → Epic 5 (cổng ra MVP)
```

Epic 4 xếp trước Epic 2 vì nó chứa bug `deleteBook` và không đụng Reader — chạy song song được nếu có 2 người.

---

## Epic 1: Hoàn tất bộ công cụ chú thích trên EPUB

Người đọc dùng được trọn bộ công cụ đánh dấu trên EPUB — bút chì, hình khối, tẩy — và mọi thứ đã tạo ra đều tìm lại được trong danh sách chú thích.

**FRs covered:** FR-09 · **UX-DR:** — · **Tasks:** T5.11c, T5.11d, phần còn thiếu của T5.7a/b

**Trạng thái nền (xác minh code 2026-08-15):** Pencil đã chạy (`ink-iframe-layer.ts`, `freehand-persistence.ts`). Tool Shape đã có trên toolbar và có popover chọn màu / độ dày (`DrawingToolOptionsPopover` xử lý cả `pencil` và `shape`), nhưng `EpubRenderer` chỉ nhận `drawingTool?: 'pencil' | null` — chưa có đường vẽ và lưu cho hình khối. Eraser mới chỉ có trạng thái `activeTool`.

> **Ghi chú tài liệu (không phải story):** sidebar thực tế có 5 tab (Contents · Bookmark · Note · Page layout · Attachment) + bộ lọc theo loại, khác spec T5.7a (3 tab). Đây là cải tiến được chấp nhận — sau epic này cần cập nhật `06_Giai_doan_5_Highlight_Note_Bookmark.md` §2.5 cho khớp code.

### Story 1.1: Vẽ hình khối trên trang sách

As a người đọc,
I want vẽ khung chữ nhật hoặc ellipse quanh một vùng trên trang,
So that tôi khoanh được sơ đồ, bảng biểu hay cụm nội dung mà bôi chọn văn bản không bao được.

**Acceptance Criteria:**

**Given** tool Shape đang bật và người đọc đã chọn màu / độ dày trong popover,
**When** kéo thả trên bề mặt đọc,
**Then** hình hiện ra bám theo con trỏ trong lúc kéo,
**And** khi thả thì hình được lưu ngay, không cần thao tác xác nhận thêm.

**Given** một hình vừa được vẽ,
**When** đóng sách rồi mở lại,
**Then** hình hiện đúng vị trí tương đối cũ trên đúng chapter.

**Given** kiến trúc lưu trữ hiện có (AR-05),
**When** implement persistence cho hình khối,
**Then** dùng lại `annotations.type = 'freehand'` với `location_data` mở rộng `kind: 'rect' | 'ellipse'` — `FreehandPathLocation` đã có sẵn trường `kind`,
**And** **KHÔNG** thêm migration mới, vì `location_data` là JSON đục.

**Given** một hình đã vẽ,
**When** người đọc đổi cỡ cửa sổ, đổi font size hoặc đổi layout cột,
**Then** hình vẫn bám đúng vùng nội dung — dùng toạ độ chuẩn hoá như stroke bút chì (`iframeClientToNormalizedInkPoint`).

**Given** tool Shape đang bật,
**When** người đọc click mà không kéo, hoặc bấm Esc giữa chừng,
**Then** không tạo bản ghi hình rỗng nào.

**Given** biên IPC hiện có (AR-06),
**When** lưu hình khối,
**Then** dùng lại `overlay:saveAnnotation`, không thêm kênh mới.

### Story 1.2: Tẩy nét vẽ và hình khối

As a người đọc,
I want xoá nét bút chì hoặc hình tôi vẽ nhầm,
So that trang sách không bị bẩn vĩnh viễn chỉ vì một lần tay trượt.

**Acceptance Criteria:**

**Given** tool Eraser đang bật và trên trang có nét vẽ hoặc hình khối,
**When** người đọc click trúng một nét / hình,
**Then** đối tượng đó biến mất khỏi overlay,
**And** bản ghi tương ứng bị xoá khỏi SQLite qua `overlay:deleteAnnotation`.

**Given** vừa tẩy một đối tượng,
**When** người đọc bấm Ctrl/Cmd + Z,
**Then** đối tượng được khôi phục cả trên overlay lẫn DB — dùng lại undo stack đã có ở T5.10 (`annotation-undo.ts`).

**Given** tool Eraser đang bật,
**When** người đọc click vào vùng trống không có nét vẽ nào,
**Then** không có gì bị xoá và không có lỗi nào hiện ra.

**Given** tool Eraser đang bật,
**When** người đọc rê chuột qua văn bản,
**Then** không kích hoạt bôi chọn / tooltip highlight — tẩy và highlight không được tranh nhau cùng một thao tác.

**Given** nhiều nét vẽ chồng lên nhau,
**When** click vào vùng chồng lấn,
**Then** chỉ đối tượng trên cùng bị xoá, mỗi lần click xoá đúng một đối tượng.

### Story 1.3: Nét vẽ và hình khối xuất hiện trong danh sách chú thích

As a người đọc,
I want thấy nét vẽ và hình khối của mình trong sidebar chú thích cùng với highlight và ghi chú,
So that tôi tìm lại được mọi thứ đã đánh dấu trong sách mà không phải lật từng trang.

**Acceptance Criteria:**

**Given** sách có ít nhất một nét vẽ bút chì hoặc hình khối,
**When** người đọc mở tab Note ở sidebar,
**Then** các đối tượng đó xuất hiện trong danh sách, nhóm theo trang giống highlight và textbox.

**Given** bộ lọc theo loại trong sidebar,
**When** người đọc chọn lọc **Freehand**,
**Then** danh sách trả về đúng các nét vẽ / hình khối — hiện tại mục lọc này tồn tại trong `TYPE_META` nhưng **luôn rỗng** vì `allItems` chỉ dựng từ `highlights` + `typewriterNotes`.

**Given** một nét vẽ trong danh sách,
**When** người đọc click vào nó,
**Then** Reader nhảy tới đúng trang / vị trí chứa nét vẽ đó — dùng lại `annotationJump.ts` (T5.8).

**Given** một mục nét vẽ không có nội dung văn bản,
**When** hiển thị trong danh sách,
**Then** hiện nhãn nhận diện được (loại + màu + số trang) thay vì chuỗi rỗng hay chữ `Empty`.

**Given** sách chưa có chú thích nào,
**When** mở tab Note,
**Then** vẫn hiện empty state `No notes yet` như hiện tại — story này không được làm hỏng trạng thái rỗng.

---

## Epic 2: Đọc PDF

Người đọc mở file PDF, lật trang, phóng to, highlight ngay trên trang, và mở lại đúng chỗ đang dở.

**FRs covered:** FR-01, FR-02, FR-05, FR-06, FR-11, FR-13 · **UX-DR:** UX-DR5, UX-DR6 · **Tasks:** T6.1, T6.2, T6.3, T6.6, T6.7 (PDF), phần PDF của T5.6d / T5.11f

**Trạng thái nền (xác minh code 2026-08-15):**

- ❌ **Chưa có thư viện PDF nào trong `package.json`**, và **chưa có ADR chọn engine PDF** — khác hẳn EPUB (spike T3.1 → SDS §2.10.1). SDS chỉ nhắc `pdf.js` một lần trong câu "Domain không import … pdf.js"; `PdfPageRenderer` / `PdfCanvasOverlay` mới là tên trong bảng thiết kế.
- ✅ `PageRectLocation` (`kind: 'page-rect'`) **đã có** trong `packages/domain/models/location.ts` — T6.3 chỉ còn thiếu codec.
- ✅ Hạ tầng zoom tái dùng được: `logic/zoom/readerZoom.ts`, `ReaderZoomViewport.tsx`, `ZoomControl.tsx`.
- ⚠️ `pdf.adapter.ts` hiện là filename stub (T2.9) — PDF import được nhưng metadata nghèo.

### Story 2.1: Mở file PDF và đọc được nội dung

As a người đọc,
I want mở một file PDF trong thư viện và thấy nội dung của nó,
So that tôi đọc được tài liệu PDF ngay trong app thay vì phải mở phần mềm khác.

**Acceptance Criteria:**

**Given** chưa có engine PDF nào được chọn,
**When** bắt đầu story này,
**Then** engine được chọn và **ghi thành ADR trong `docs/software/SDS.md` §2.10.2**, theo đúng khuôn của §2.10.1 (lý do chọn, lý do loại phương án khác, license, biên tích hợp),
**And** engine chỉ được import trong tầng Infrastructure UI (`src/reader/renderers/pdf/`) — domain **không** biết tới nó (AR-01).

**Given** một file PDF trong thư viện,
**When** người đọc mở nó,
**Then** trang đầu tiên render ra dạng fixed-layout (BR-04),
**And** file gốc **không** bị ghi đè dưới bất kỳ hình thức nào (BR-01).

**Given** ràng buộc bảo mật Electron (AR-07),
**When** renderer nạp nội dung PDF,
**Then** nạp từ **bytes** trả về bởi `library:openBookContent`, **không** nhận path filesystem.

**Given** Reader shell hiện đang gắn cứng với EPUB,
**When** thêm PDF,
**Then** shell chọn renderer / overlay / codec qua **registry theo `Book.format`** (T6.6, AR-02),
**And** **không** có `if (format === 'pdf')` rải trong tầng Presentation.

**Given** một file PDF hỏng hoặc không đọc được,
**When** người đọc mở nó,
**Then** hiện thông báo lỗi rõ ràng và quay lại được thư viện, app không trắng màn hình.

### Story 2.2: Lật trang, phóng to và di chuyển trong PDF

As a người đọc,
I want lật trang, phóng to và kéo quanh trang PDF,
So that tôi đọc được cả tài liệu nhiều trang lẫn bản vẽ / bảng biểu chữ nhỏ.

**Acceptance Criteria:**

**Given** một PDF nhiều trang đang mở,
**When** người đọc lật tới / lùi,
**Then** trang đổi mượt và số trang hiện tại hiển thị đúng,
**And** không có popup nào chen ngang giữa phiên đọc (NFR-02).

**Given** hạ tầng zoom sẵn có của EPUB (`readerZoom.ts`, `ZoomControl.tsx`),
**When** implement zoom cho PDF,
**Then** **tái dùng** hạ tầng đó thay vì viết cơ chế zoom thứ hai.

**Given** PDF đang được phóng to lớn hơn khung nhìn,
**When** người đọc kéo,
**Then** trang di chuyển theo và không kéo ra ngoài mép nội dung.

**Given** ba theme đọc Day / Sepia / Night (UX-DR6),
**When** người đọc đổi theme lúc đang mở PDF,
**Then** chrome của Reader đổi theme nhất quán với EPUB,
**And** **không** reload lại toàn bộ tài liệu (NFR-03).

### Story 2.3: Mở lại PDF đúng trang đang đọc dở

As a người đọc,
I want app nhớ tôi đang đọc tới trang nào trong PDF,
So that lần sau mở lại tôi vào thẳng chỗ cũ thay vì dò lại từ đầu.

**Acceptance Criteria:**

**Given** `PageRectLocation` đã tồn tại trong domain,
**When** implement `PageRectCodec`,
**Then** codec chỉ làm việc encode ↔ decode và đăng ký qua port `LocationCodec` (AR-02) — **không** sửa model `Location`.

**Given** người đọc đang ở giữa một PDF,
**When** đóng sách hoặc thoát app,
**Then** vị trí được lưu vào `reading_session_states` qua đường phiên đọc hiện có.

**Given** một PDF đã từng đọc,
**When** mở lại từ thư viện hoặc từ Continue Reading,
**Then** vào đúng trang đã dừng.

**Given** Library / Continue Reading (FR-10),
**When** hiển thị sách PDF đã đọc dở,
**Then** hiện nhãn vị trí đọc được (ví dụ "Trang 42"), **không** hiện phần trăm hoàn thành.

**Given** encode rồi decode cùng một vị trí,
**When** chạy round-trip,
**Then** kết quả trùng khớp — đây là ứng viên **bắt buộc có unit test** vì `LocationCodec` nằm trong `packages/*` (xem Testing Rules).

### Story 2.4: Highlight trên trang PDF

As a người đọc,
I want bôi chọn và tô sáng một đoạn trong PDF,
So that tôi đánh dấu được ý quan trọng giống hệt như khi đọc EPUB.

**Acceptance Criteria:**

**Given** hai họ overlay đã chốt ở SDS §1.2 (AR-03),
**When** implement highlight cho PDF,
**Then** dùng `PdfCanvasOverlay` vẽ trên canvas — **không** chèn CSS vào nội dung PDF, **không** dùng `DomCssOverlay`.

**Given** người đọc bôi chọn một đoạn văn bản trong PDF,
**When** chọn tô sáng,
**Then** thao tác hoàn tất trong **≤ 2 bước** — ngang bằng trải nghiệm EPUB (FR-06, UX-DR5).

**Given** một highlight đã tạo trên PDF,
**When** đóng và mở lại sách,
**Then** highlight vẽ lại đúng vị trí trên đúng trang, kể cả sau khi đổi mức zoom.

**Given** biên IPC và schema hiện có,
**When** lưu highlight PDF,
**Then** dùng lại `overlay:saveAnnotation` với `annotations.type = 'highlight'` và `location_data` dạng page-rect — **không** thêm bảng mới, **không** thêm kênh IPC mới (AR-05, AR-06).

**Given** một highlight trên PDF,
**When** mở tab Note ở sidebar,
**Then** nó xuất hiện trong danh sách và click vào nhảy đúng trang (FR-09).

### Story 2.5: Bookmark, ghi chú và nét vẽ trên PDF

As a người đọc,
I want đánh dấu trang, đặt ghi chú và vẽ lên PDF,
So that bộ công cụ chú thích của tôi hoạt động giống nhau ở mọi định dạng.

**Acceptance Criteria:**

**Given** bookmark đã chạy với EPUB (T5.5),
**When** người đọc đánh dấu một trang PDF,
**Then** bookmark lưu lại và nhảy được từ sidebar (FR-11).

**Given** typewriter đã chạy với EPUB (T5.6),
**When** người đọc đặt một textbox lên trang PDF,
**Then** textbox neo theo hợp đồng `page-rect` (T5.6d) và hiện đúng chỗ khi mở lại.

**Given** nét vẽ và hình khối đã chạy với EPUB (Epic 1),
**When** người đọc vẽ lên trang PDF,
**Then** hình neo theo `page_number` + toạ độ trang (T5.11f) và vẽ lại đúng sau khi đổi zoom.

**Given** người đọc đổi mức zoom,
**When** overlay vẽ lại,
**Then** mọi chú thích giữ đúng vị trí tương đối trên trang, không trôi.

### Story 2.6: Import PDF kèm thông tin sách thật

As a người đọc,
I want app đọc được tiêu đề, tác giả và ảnh bìa từ file PDF,
So that thư viện của tôi hiển thị sách tử tế thay vì chỉ mỗi tên file.

**Acceptance Criteria:**

**Given** `pdf.adapter.ts` hiện là filename stub (T2.9),
**When** người đọc import một PDF,
**Then** adapter trích metadata thật (tiêu đề, tác giả, số trang) từ file,
**And** rơi về tên file khi PDF không có metadata — **không** tạo bản ghi rỗng.

**Given** một PDF có trang đầu dùng được làm bìa,
**When** import,
**Then** sinh ảnh bìa và hiện qua custom protocol như sách EPUB.

**Given** import từ URL (FR-13),
**When** URL trỏ tới một file PDF,
**Then** đi qua đúng pipeline import như file máy, gồm cả kiểm tra trùng SHA-256 (BR-03).

**Given** một file không phải PDF nhưng đuôi `.pdf`,
**When** import,
**Then** `format-guard.ts` chặn lại và báo lỗi rõ ràng, không tạo bản ghi.

---

## Epic 3: Đọc tài liệu văn bản — TXT · Markdown · DOCX · DOC

Người đọc mở bốn định dạng văn bản còn lại với đúng trải nghiệm đọc của EPUB: chữ reflow theo cỡ chữ đã chọn, đổi theme được, highlight và ghi chú được, mở lại đúng chỗ.

**FRs covered:** FR-01, FR-02, FR-05, FR-06, FR-13 · **UX-DR:** UX-DR6 · **Tasks:** T6.4, T6.5, T6.5a, T6.5b, T6.7 (4 format)

**Trạng thái nền (xác minh code 2026-08-15):**

- ✅ `TextOffsetLocation` (`offset` + `blockId?`) **đã có** trong `packages/domain/models/location.ts` — chỉ thiếu codec.
- ✅ Cột `normalized_path` **đã có** trong schema từ `001_initial.sql` — DOC / DOCX **không cần migration mới**.
- ✅ DOCX là zip chứa XML → `jszip` ^3.10.1 + `fast-xml-parser` ^5.10.1 + `@xmldom/xmldom` ^0.9.10 **đã cài sẵn**, không cần thư viện mới.
- ✅ `DocumentNormalizer` port đã có trong `packages/domain/ports/`.
- ⚠️ **DOC legacy là rủi ro thật** — định dạng nhị phân cũ, không có thư viện nào trong repo, chưa có ADR.
- ⚠️ 4 adapter (`txt` / `md` / `docx` / `doc`) hiện đều là filename stub (T2.9).

### Story 3.1: Đọc file TXT

As a người đọc,
I want mở file `.txt` và đọc nội dung với cỡ chữ, theme và cách dòng tôi đã chọn,
So that ghi chú và tài liệu thô của tôi đọc dễ chịu như sách thật.

**Acceptance Criteria:**

**Given** một file TXT trong thư viện,
**When** người đọc mở nó,
**Then** nội dung render reflow (BR-04) và áp đúng theme + typography đang chọn (FR-04, UX-DR6),
**And** file gốc không bị ghi đè (BR-01).

**Given** registry format đã dựng ở Epic 2,
**When** thêm TXT,
**Then** đăng ký renderer / overlay / codec qua registry (AR-02) — **không** thêm nhánh `if` trong Presentation.
_Nếu Epic 3 chạy trước Epic 2, story này dựng registry._

**Given** `TextOffsetLocation` đã có trong domain,
**When** implement `TextOffsetCodec`,
**Then** codec chỉ encode ↔ decode và cắm qua port `LocationCodec` — **không** sửa model `Location`,
**And** có unit test round-trip vì nằm trong `packages/*` (xem Testing Rules).

**Given** người đọc đang đọc dở một file TXT,
**When** đóng rồi mở lại,
**Then** vào đúng vị trí cũ (FR-05),
**And** Library hiện nhãn vị trí đọc được, **không** hiện phần trăm hoàn thành (FR-10).

**Given** một file TXT rất lớn,
**When** mở,
**Then** không treo giao diện — nội dung lên dần hoặc chia khối, giữ được mục tiêu mở nhanh.

**Given** file TXT mã hoá không phải UTF-8,
**When** mở,
**Then** hiển thị đọc được hoặc báo lỗi rõ ràng — không hiện ký tự rác câm lặng.

### Story 3.2: Chú thích trên tài liệu văn bản

As a người đọc,
I want highlight, ghi chú và đánh dấu trang trên tài liệu văn bản,
So that bộ công cụ chú thích của tôi hoạt động giống nhau ở mọi định dạng reflow.

**Acceptance Criteria:**

**Given** `DomCssOverlay` đã chạy tốt với EPUB (AR-03),
**When** thêm chú thích cho định dạng reflow,
**Then** **tái dùng** `DomCssOverlay` — **không** viết họ overlay thứ ba.

**Given** người đọc bôi chọn một đoạn trong tài liệu văn bản,
**When** chọn tô sáng,
**Then** hoàn tất trong ≤ 2 thao tác (FR-06) và lưu qua `overlay:saveAnnotation` với `location_data` dạng text-offset.

**Given** một highlight đã tạo,
**When** đóng và mở lại tài liệu,
**Then** highlight vẽ lại đúng đoạn,
**And** vẫn đúng sau khi người đọc đổi cỡ chữ hoặc cách dòng — đây là điểm khác PDF, vì text reflow thì toạ độ pixel vô nghĩa.

**Given** ghi chú và bookmark đã chạy với EPUB,
**When** người đọc dùng chúng trên tài liệu văn bản,
**Then** hoạt động như EPUB (FR-07, FR-11) và xuất hiện trong sidebar (FR-09).

**Given** mọi định dạng reflow được hỗ trợ tại thời điểm story này chạy,
**When** kiểm thử,
**Then** hành vi chú thích giống nhau ở tất cả — không có ngoại lệ riêng cho từng format.

### Story 3.3: Đọc file Markdown

As a người đọc,
I want mở file `.md` và thấy nó được định dạng đúng — tiêu đề, danh sách, khối mã, liên kết,
So that tôi đọc tài liệu kỹ thuật ở dạng dễ nhìn thay vì cú pháp thô.

**Acceptance Criteria:**

**Given** một file Markdown trong thư viện,
**When** người đọc mở nó,
**Then** nội dung render thành HTML có định dạng: heading, list, code block, bảng, liên kết,
**And** áp theme + typography nhất quán với TXT và EPUB (UX-DR6).

**Given** Markdown có ảnh nhúng hoặc liên kết ngoài,
**When** render,
**Then** liên kết ngoài **không** mở trong cửa sổ app (ràng buộc bảo mật AR-07) — mở trình duyệt ngoài hoặc vô hiệu hoá, không điều hướng renderer.

**Given** `TextOffsetCodec` đã có từ story 3.1,
**When** lưu vị trí đọc Markdown,
**Then** dùng lại codec đó với `blockId` để neo theo khối, không viết codec mới.

**Given** chú thích đã chạy từ story 3.2,
**When** người đọc highlight trong Markdown,
**Then** hoạt động ngay, không cần thêm việc.

### Story 3.4: Đọc file DOCX

As a người đọc,
I want mở file `.docx` và đọc nội dung đã được định dạng,
So that tôi đọc được tài liệu Word mà không cần cài Office.

**Acceptance Criteria:**

**Given** DOCX là zip chứa XML và repo **đã có** `jszip` + `fast-xml-parser` + `@xmldom/xmldom`,
**When** implement trích nội dung DOCX,
**Then** dùng các thư viện sẵn có này — **không** thêm dependency mới trừ khi chứng minh được là không thể.

**Given** một file DOCX,
**When** người đọc mở nó,
**Then** hiện nội dung dạng reflow giữ được cấu trúc cơ bản: đoạn văn, tiêu đề, danh sách, in đậm / nghiêng.

**Given** cột `normalized_path` đã có trong schema,
**When** DOCX được chuẩn hoá sang HTML,
**Then** ghi đường dẫn bản chuẩn hoá vào `normalized_path` qua port `DocumentNormalizer` — **không** thêm migration (AR-05),
**And** file `.docx` gốc **không** bị sửa (BR-01).

**Given** DOCX có phần tử phức tạp không render được (ảnh nhúng, biểu đồ, ô ghép),
**When** mở,
**Then** phần văn bản vẫn đọc được và phần không hỗ trợ được xử lý êm — không làm hỏng cả tài liệu.

**Given** chú thích và resume đã chạy,
**When** dùng trên DOCX,
**Then** hoạt động qua `TextOffsetCodec` và `DomCssOverlay` như TXT / Markdown.

### Story 3.5: Xử lý file DOC legacy

As a người đọc,
I want app xử lý được file `.doc` cũ một cách tử tế,
So that tài liệu Word đời cũ của tôi không biến thành mục chết trong thư viện.

**Acceptance Criteria:**

**Given** `.doc` là định dạng nhị phân cũ, repo **chưa có** thư viện đọc và **chưa có ADR**,
**When** bắt đầu story này,
**Then** chốt hướng xử lý và **ghi vào `docs/software/SDS.md`** — trích xuất được thật, hay chỉ hỗ trợ hạn chế,
**And** ghi rõ lý do, giống cách §2.10.1 ghi quyết định EPUB.

**Given** hướng đã chốt là trích xuất được,
**When** người đọc mở file `.doc`,
**Then** nội dung văn bản hiện ra dạng reflow và ghi `normalized_path` qua `DocumentNormalizer`.

**Given** hướng đã chốt là hỗ trợ hạn chế,
**When** người đọc mở file `.doc`,
**Then** hiện thông báo rõ ràng nói app chưa render được định dạng này và gợi ý chuyển sang `.docx`,
**And** sách vẫn nằm trong thư viện với metadata đầy đủ — **không** im lặng thất bại, **không** màn hình trắng.

**Given** bất kỳ hướng nào,
**When** import file `.doc`,
**Then** vẫn qua `format-guard.ts` và pipeline sandbox như 5 định dạng kia.

### Story 3.6: Import 4 định dạng văn bản kèm thông tin sách thật

As a người đọc,
I want app đọc được tiêu đề và tác giả từ file TXT / Markdown / DOCX / DOC,
So that thư viện hiện tài liệu tử tế thay vì một danh sách tên file.

**Acceptance Criteria:**

**Given** 4 adapter hiện là filename stub (T2.9),
**When** người đọc import một trong 4 định dạng,
**Then** adapter trích metadata tốt nhất có thể: DOCX từ `core.xml`, Markdown từ front-matter hoặc heading đầu, TXT từ dòng đầu / tên file,
**And** luôn rơi về tên file khi không có metadata — **không** tạo bản ghi rỗng.

**Given** import từ URL (FR-13),
**When** URL trỏ tới một trong 4 định dạng,
**Then** đi qua cùng pipeline import, gồm kiểm tra trùng SHA-256 (BR-03).

**Given** một file có đuôi hợp lệ nhưng nội dung không khớp,
**When** import,
**Then** `format-guard.ts` chặn và báo lỗi rõ ràng.

**Given** cả 6 định dạng đã hỗ trợ sau epic này,
**When** người đọc mở màn Import,
**Then** danh sách định dạng hợp lệ hiện đủ 6 và **không** có bookstore / mua sách / browse catalog (FR-13).

---

## Epic 4: Quản lý thư viện thật sự

Người dùng xoá sách và dữ liệu **thật sự biến mất**, gom sách vào bộ sưu tập mà nó **còn nguyên sau khi tắt app**, và đánh dấu được sách nào yêu thích, đã đọc xong hay để dành.

**FRs covered:** FR-08, FR-12, FR-14 · **UX-DR:** UX-DR7 · **Tasks:** T6.10, T6.10a, T6.11, T6.11a, T6.12

**Trạng thái nền (xác minh code 2026-08-15):**

- 🔴 **`library.ipc.ts:100` — handler `deleteBook` là stub trả thẳng `{ ok: true }`.** Không xoá gì cả. UI tin là đã xoá thành công. Đây vừa là FR-12 chưa làm, vừa là bug đang nói dối người dùng.
- ⚠️ `isFavorite` và `readingStatus` **chỉ đọc được, không đặt được** — không có IPC nào set chúng; `readingStatus` được suy ra (`= 'reading'` khi tồn tại phiên đọc). Kệ Favorites / Completed / To read hiện chỉ là giao diện trưng bày.
- ⚠️ `useCollections` là **stub in-memory** (`packages/shared/hooks/library/useCollections.ts`) — tắt app là mất.
- ✅ Bảng `collections` + `collection_books` **đã có** từ `001_initial.sql` — không cần migration.
- ✅ Cột `is_signed` + bảng `book_signatures` **đã có** từ `003_book_signatures.sql`; `SignInfoPanel.tsx` đã có ở Reader — thiếu phần detect và ghi dữ liệu.
- ✅ `TrashConfirmDialog.tsx` đã có — chưa nối vào luồng xoá thật.

> **Lưu ý về acceptance criteria:** SRS **không có** Given/When/Then cho FR-12 và FR-14 (chỉ có một dòng trong bảng §3.1). AC dưới đây được **viết mới** từ BR-06, SDS §3 và `docs/mockups/library.html`. Sau khi chốt nên bổ sung ngược vào `docs/software/SRS.md`.

### Story 4.1: Xoá sách và mọi dữ liệu đi kèm

As a người dùng,
I want xoá một cuốn sách và biết chắc mọi thứ liên quan đã biến mất,
So that thư viện của tôi sạch thật sự và máy không còn giữ lại dữ liệu tôi tưởng đã bỏ.

**Acceptance Criteria:**

**Given** handler `deleteBook` hiện trả `{ ok: true }` mà không xoá gì,
**When** story này hoàn tất,
**Then** handler thực hiện xoá thật và chỉ trả `ok: true` khi giao dịch đã commit thành công.

**Given** một cuốn sách có chú thích, bookmark, phiên đọc và đang nằm trong bộ sưu tập,
**When** người dùng xoá nó,
**Then** trong **một transaction duy nhất** (BR-06) xoá sạch bản ghi ở: `annotations`, `annotation_tags`, `bookmarks`, `reading_session_states`, `book_authors`, `book_genres`, `book_signatures`, `book_chunks`, `comments`, `collection_books`, cùng các bảng kế thừa còn dữ liệu (`highlights`, `notes`, `typewriter_notes`),
**And** không còn bản ghi mồ côi nào tham chiếu tới `book_id` đã xoá.

**Given** sách có file đã copy vào sandbox và ảnh bìa đã sinh,
**When** xoá sách,
**Then** cả file trong app-data lẫn ảnh bìa bị xoá khỏi đĩa (BR-06),
**And** file gốc của người dùng ở thư mục ngoài **không** bị đụng tới (BR-01).

**Given** giao dịch xoá gặp lỗi giữa chừng,
**When** lỗi xảy ra,
**Then** toàn bộ được rollback và handler trả `{ ok: false }` (AR-06 — không throw qua biên IPC),
**And** sách vẫn còn nguyên trong thư viện, không rơi vào trạng thái nửa vời.

**Given** `TrashConfirmDialog.tsx` đã tồn tại nhưng chưa nối vào luồng thật,
**When** người dùng bấm xoá,
**Then** hiện hộp xác nhận nêu rõ hệ quả — mất highlight, ghi chú, bookmark của sách đó (UX-DR7),
**And** huỷ hộp thoại thì không có gì bị xoá.

**Given** sách vừa bị xoá,
**When** người dùng quay lại Library và Continue Reading,
**Then** sách biến mất khỏi cả hai chỗ ngay, không cần khởi động lại app.

**Given** một bộ sưu tập chứa cuốn sách vừa xoá,
**When** mở bộ sưu tập đó,
**Then** bộ sưu tập vẫn tồn tại và chỉ mất đúng cuốn đó — **xoá sách không xoá bộ sưu tập** (BR-06).

### Story 4.2: Bộ sưu tập còn nguyên sau khi tắt app

As a người sưu tầm sách,
I want gom sách vào bộ sưu tập của riêng mình và thấy chúng còn đó lần sau mở app,
So that cách tôi sắp xếp thư viện không bốc hơi mỗi lần thoát.

**Acceptance Criteria:**

**Given** `useCollections` hiện là stub in-memory,
**When** story này hoàn tất,
**Then** bộ sưu tập lưu qua `CollectionStore` vào SQLite dùng bảng `collections` + `collection_books` **đã có sẵn** — **không** thêm migration (AR-05).

**Given** biên IPC hiện có (AR-06),
**When** thêm thao tác bộ sưu tập,
**Then** thêm kênh mới đủ **cả 4 chỗ** (`channels.ts` → `api-types.ts` → `preload.ts` → `library.ipc.ts`),
**And** handler trả result object `{ ok }`, không throw.

**Given** người dùng ở Library,
**When** tạo bộ sưu tập mới, đổi tên, hoặc xoá nó,
**Then** thay đổi được lưu ngay và còn nguyên sau khi khởi động lại app.

**Given** một bộ sưu tập đã có,
**When** người dùng thêm sách vào hoặc gỡ sách ra,
**Then** membership lưu vào `collection_books` và phản ánh đúng sau khi mở lại app.

**Given** người dùng xoá một bộ sưu tập,
**When** xác nhận,
**Then** chỉ membership bị xoá — **sách vẫn còn trong thư viện** (BR-06).

**Given** một bộ sưu tập chưa có sách nào,
**When** người dùng mở nó,
**Then** hiện empty state hướng dẫn cách thêm sách, không phải màn hình trống trơ (UX-DR3).

**Given** `useCollections` nằm ở `packages/shared` và dùng chung với mobile,
**When** thay stub bằng store thật,
**Then** hook vẫn không phụ thuộc Electron — truy cập qua port, để mobile G8 cắm store khác vào được (AR-01).

### Story 4.3: Đánh dấu sách yêu thích, đã đọc xong hay để dành

As a người dùng,
I want đánh dấu sách là yêu thích, đã đọc xong hoặc để dành đọc sau,
So that tôi tìm lại đúng cuốn cần mà không phải lục cả thư viện.

**Acceptance Criteria:**

**Given** `isFavorite` và `readingStatus` hiện chỉ đọc được, không có IPC nào đặt chúng,
**When** story này hoàn tất,
**Then** người dùng bật / tắt được Favorite và đặt được trạng thái đọc từ Library,
**And** giá trị lưu xuống SQLite, còn nguyên sau khi khởi động lại app.

**Given** `readingStatus` hiện được suy ra cứng (`= 'reading'` khi có phiên đọc),
**When** implement trạng thái đặt tay,
**Then** phân biệt rõ trạng thái **suy ra** (đang đọc) với trạng thái **người dùng đặt** (đã đọc xong / để dành), và ghi rõ cách phân giải khi hai cái mâu thuẫn.

**Given** `FilteredListView.tsx` đã có sẵn cho Favorites / Completed / To read,
**When** người dùng đánh dấu một cuốn,
**Then** nó xuất hiện đúng kệ tương ứng ngay lập tức (FR-08).

**Given** một kệ chưa có cuốn nào,
**When** người dùng mở kệ đó,
**Then** hiện empty state có ý nghĩa (UX-DR3).

**Given** một cuốn sách bị xoá,
**When** xem lại các kệ,
**Then** nó biến mất khỏi mọi kệ, không để lại mục hỏng.

### Story 4.4: Sắp xếp lại kệ sách bằng kéo thả

As a người dùng,
I want kéo thả để đổi thứ tự sách trên kệ,
So that tôi xếp được sách theo cách của mình chứ không chỉ theo ngày thêm vào.

**Acceptance Criteria:**

**Given** một kệ có nhiều sách,
**When** người dùng kéo một cuốn sang vị trí khác,
**Then** thứ tự đổi ngay và có phản hồi thị giác rõ trong lúc kéo.

**Given** thứ tự vừa được đổi,
**When** người dùng khởi động lại app,
**Then** thứ tự tuỳ chỉnh vẫn giữ nguyên.

**Given** người dùng thao tác bằng bàn phím,
**When** dùng phím để đổi thứ tự,
**Then** làm được mà không cần chuột (khả năng tiếp cận).

**Given** một cuốn bị xoá khỏi kệ đã sắp xếp tay,
**When** kệ hiển thị lại,
**Then** thứ tự các cuốn còn lại giữ nguyên, không nhảy loạn.

### Story 4.5: Nhận diện tài liệu có chữ ký số

As a người dùng đọc tài liệu công việc,
I want biết một PDF có chữ ký số hay không,
So that tôi phân biệt được văn bản chính thức với bản sao thường.

**Acceptance Criteria:**

**Given** cột `is_signed` và bảng `book_signatures` **đã có** từ `003_book_signatures.sql`,
**When** implement phát hiện chữ ký,
**Then** ghi vào các cột / bảng sẵn có — **không** thêm migration (AR-05).

**Given** một PDF có chữ ký số,
**When** import,
**Then** đặt `is_signed` và ghi các dòng `book_signatures` tương ứng.

**Given** một cuốn sách đã đánh dấu có chữ ký,
**When** người đọc mở nó,
**Then** `SignInfoPanel.tsx` (đã có sẵn) hiện thông tin chữ ký.

**Given** một tài liệu không có chữ ký hoặc không phải PDF,
**When** import,
**Then** `is_signed` để nguyên là false và **không** hiện chỉ dấu chữ ký nào.

**Given** việc phát hiện chữ ký thất bại hoặc không kết luận được,
**When** import,
**Then** sách vẫn import bình thường — phát hiện chữ ký **không bao giờ** được chặn luồng import.

---

## Epic 5: App Settings và cổng ra MVP

Người dùng chỉnh được cài đặt cấp ứng dụng và app nhớ lựa chọn của họ; mọi màn hình đều có trạng thái rỗng và trạng thái lỗi tử tế; mở app tới lúc đọc lại được dưới ba giây.

**FRs covered:** FR-03, FR-04, FR-07, FR-10 (regression toàn bộ FR-01…14 P0) · **NFRs:** NFR-02, NFR-03, NFR-07, NFR-11, North star · **UX-DR:** UX-DR1, UX-DR2, UX-DR3, UX-DR4, UX-DR8 · **Tasks:** T6.8, T6.9, T6.13, T6.14, T6.15, T6.16, T6.17

**Trạng thái nền (xác minh code 2026-08-15):**

- ⚠️ `SettingsScreen.tsx` mới chỉ có `GlobalReadingAppearance` + header / back link. Mockup `setting.html` có 6 mục: Linked libraries · Appearance · File scan · Multi-document · Language · Fullscreen.
- ⚠️ **`electron-store` chưa được cài.** Prefs hiện lưu ở `localStorage` (`GLOBAL_READING_PREFS_STORAGE_KEY` trong `main.tsx`, `GlobalReadingPrefsContext.tsx`, `useSidebarPanelResize.ts`) — trái AR-04 / SDS §2.10.
- ✅ `defaultFeatures` trong `packages/config/features.ts` đã có `aiEnabled`, `externalLibrariesEnabled` — cờ tính năng sẵn sàng.
- 📌 Mockup có khối CSS tên `.account-hero` / `.account-name` / `.account-email`, nhưng nội dung là _"This device — No Reading Book App account, library is local on this machine"_ + badge `Local-only`. Đây là khối **cố ý tuyên bố không có tài khoản**, đúng BR-08 — tên class chỉ gây hiểu nhầm.

### Story 5.1: Màn App Settings dùng được

As a người dùng,
I want một màn cài đặt ứng dụng đầy đủ,
So that tôi chỉnh được app theo ý mình mà không phải mò trong từng màn riêng lẻ.

**Acceptance Criteria:**

**Given** mockup `docs/mockups/setting.html`,
**When** dựng SCR-06,
**Then** màn hiện đủ 6 mục: Linked libraries · Appearance · File scan · Multi-document · Language · Fullscreen (UX-DR1).

**Given** BR-08 / NFR-11 cấm tài khoản app,
**When** dựng khối đầu màn,
**Then** giữ nguyên tinh thần khối trong mockup — thông báo **"thiết bị này, không có tài khoản, thư viện nằm local"**,
**And** **TUYỆT ĐỐI KHÔNG** thêm form đăng nhập, nút Sign in / Log out, hay ô email — dù tên class trong mockup là `.account-*`.

**Given** Linked libraries thuộc Phase 3 (FR-30, G8),
**When** hiện mục này,
**Then** để ở dạng stub có ghi chú rõ là sắp có — **không** implement connector, **không** OAuth2 (AR-09).

**Given** File scan / watch folder (T6.13),
**When** hiện mục này,
**Then** dựng đủ giao diện theo mockup, phần thực thi làm mức tối thiểu hoặc stub **có ghi chú rõ trong code**.

**Given** người dùng đổi một cài đặt,
**When** thay đổi được áp,
**Then** có hiệu lực ngay, không cần khởi động lại app.

### Story 5.2: App nhớ cài đặt giữa các phiên

As a người dùng,
I want app nhớ các lựa chọn của tôi,
So that tôi không phải chỉnh lại mọi thứ mỗi lần mở app.

**Acceptance Criteria:**

**Given** prefs hiện lưu ở `localStorage` phía renderer, trái AR-04,
**When** story này hoàn tất,
**Then** cài đặt cấp ứng dụng lưu qua `electron-store` ở Main process,
**And** **KHÔNG** tái tạo bảng `app_settings` trong SQLite — migration `005_drop_app_settings.sql` đã cố ý gỡ nó.

**Given** người dùng đã có cài đặt đang nằm trong `localStorage`,
**When** nâng cấp lên bản có `electron-store`,
**Then** giá trị cũ được chuyển sang, không mất lựa chọn của người dùng.

**Given** cài đặt sống ở Main process,
**When** renderer đọc / ghi chúng,
**Then** đi qua IPC khai đủ **4 chỗ** và trả result object `{ ok }` (AR-06).

**Given** file lưu cài đặt bị hỏng hoặc chưa tồn tại,
**When** app khởi động,
**Then** rơi về giá trị mặc định và vẫn chạy — không crash, không màn hình trắng.

**Given** người dùng đổi cài đặt rồi thoát app,
**When** mở lại,
**Then** mọi lựa chọn còn nguyên.

### Story 5.3: Phân biệt rõ cài đặt đọc và cài đặt ứng dụng

As a người dùng,
I want hiểu cài đặt nào chỉ ảnh hưởng cuốn sách đang đọc và cài đặt nào ảnh hưởng cả app,
So that tôi không bối rối vì đổi ở một chỗ mà chỗ kia không theo.

**Acceptance Criteria:**

**Given** SCR-05 Reading Settings lưu theo từng sách trong `reading_session_states`, còn SCR-06 App Settings lưu ở tầng ứng dụng,
**When** người dùng mở một trong hai,
**Then** giao diện nói rõ phạm vi tác động của nó (UX-DR2).

**Given** người dùng đổi typography ở Reading Settings của một cuốn,
**When** mở cuốn khác,
**Then** cuốn kia **không** bị đổi theo — trừ khi người dùng chủ động đặt làm mặc định toàn app.

**Given** người dùng đổi mặc định về giao diện ở App Settings,
**When** mở một cuốn sách **chưa** có cài đặt riêng,
**Then** cuốn đó dùng mặc định mới.

**Given** một cuốn sách **đã** có cài đặt riêng,
**When** mặc định toàn app đổi,
**Then** cài đặt riêng của cuốn đó thắng — và tài liệu ghi rõ quy tắc phân giải này.

### Story 5.4: Trạng thái rỗng và trạng thái lỗi trên toàn app

As a người dùng,
I want app nói cho tôi biết chuyện gì đang xảy ra khi không có gì để hiện hoặc khi có lỗi,
So that tôi không phải đoán xem app hỏng hay chỉ đang trống.

**Acceptance Criteria:**

**Given** thư viện trống, kệ trống, bộ sưu tập trống, sidebar chú thích trống, tìm kiếm không kết quả,
**When** người dùng gặp các màn đó,
**Then** mỗi chỗ hiện empty state nói rõ trạng thái và bước tiếp theo nên làm (UX-DR3).

**Given** import thất bại, URL hỏng, định dạng không hỗ trợ, file mất trên đĩa, hoặc lỗi cơ sở dữ liệu,
**When** lỗi xảy ra,
**Then** người dùng thấy thông báo dễ hiểu kèm hành động khắc phục (UX-DR4),
**And** app **không bao giờ** hiện màn trắng hay thất bại trong im lặng.

**Given** handler IPC trả `{ ok: false }` (AR-06),
**When** renderer nhận kết quả đó,
**Then** biến nó thành thông báo lỗi cho người dùng — **không** nuốt lặng lẽ.

**Given** ràng buộc không phá flow đọc (NFR-02),
**When** lỗi xảy ra lúc đang đọc,
**Then** báo lỗi **không** chen vào vùng đang đọc dưới dạng popup.

### Story 5.5: Mở app tới lúc đọc lại dưới ba giây

As a người đọc,
I want mở app và quay lại chỗ đang đọc gần như tức thì,
So that đọc vài phút lúc rảnh vẫn đáng công mở app.

**Acceptance Criteria:**

**Given** một thư viện local với sách đang đọc dở,
**When** người dùng mở app và bấm Continue Reading,
**Then** nội dung sách hiện ra và đọc được trong **dưới ~3 giây** (North star).

**Given** mục tiêu hiệu năng cần đo được,
**When** kiểm chứng,
**Then** ghi lại cách đo và số đo thật vào `docs/ke-hoach-trien-khai/10_Checklist_nghiem_thu.md` — không tick ô dựa trên cảm giác.

**Given** một thư viện lớn,
**When** mở màn Library,
**Then** danh sách hiện ra không giật, kể cả khi ảnh bìa còn đang tải.

**Given** ba theme đọc,
**When** người dùng đổi theme lúc đang đọc,
**Then** không reload lại toàn bộ tài liệu (NFR-03) — giữ nguyên hành vi đã đạt ở G4, ở **mọi** định dạng.

### Story 5.6: Chỗ đặt quảng cáo cho gói Free

As a người đọc gói Free,
I want quảng cáo không bao giờ xen vào lúc tôi đang đọc,
So that việc đọc vẫn liền mạch dù tôi chưa trả tiền.

**Acceptance Criteria:**

**Given** `packages/config/features.ts` đã có cơ chế cờ tính năng,
**When** thêm vị trí quảng cáo,
**Then** khoá sau một feature flag và **không** hiện quảng cáo thật trong MVP (T6.17).

**Given** NFR-02 và UX-DR8,
**When** bố trí vị trí quảng cáo,
**Then** chỉ nằm **ngoài** vùng đọc — **không bao giờ** trong Reader, **không bao giờ** dạng popup giữa phiên.

**Given** cờ quảng cáo đang tắt,
**When** người dùng dùng app,
**Then** không có khoảng trống hay chỗ giữ chỗ nào lộ ra trong giao diện.

### Story 5.7: Nghiệm thu toàn bộ luồng P0 trước khi phát hành

As a người dùng chuẩn bị nhận bản MVP,
I want mọi tính năng cốt lõi được kiểm thật trên cả sáu định dạng,
So that bản phát hành đầu tiên không vỡ ngay ở những việc cơ bản nhất.

**Acceptance Criteria:**

**Given** FR-01…FR-14 ở mức P0,
**When** chạy nghiệm thu thủ công (T6.16),
**Then** mỗi FR được kiểm trên các định dạng liên quan và kết quả ghi vào `10_Checklist_nghiem_thu.md`.

**Given** ranh giới sản phẩm đã chốt,
**When** rà bản build,
**Then** xác nhận **không** có AI thật, **không** có connector thư viện ngoài thật (AR-09),
**And** **không** có Sign in / Log out identity ở bất kỳ đâu (BR-08, NFR-11).

**Given** verification tối thiểu theo Testing Rules,
**When** đóng epic này,
**Then** `npx tsc --noEmit` sạch và `npm run lint` sạch với `--max-warnings 0`.

**Given** những chỗ còn nợ,
**When** nghiệm thu phát hiện,
**Then** ghi vào mục "nợ Gx-Nn" của file giai đoạn và `11_Backlog_tu_note_san_pham.md` — **không** để nợ ngầm.

**Given** cổng MVP Desktop trong checklist,
**When** cả 5 epic hoàn tất,
**Then** mọi ô G0–G6 được tick hoặc có nợ ghi rõ, và ba mục cổng MVP đều đạt.

---

## Kết quả validation (step 04 — 2026-08-15)

**Đã qua:** phủ FR 14/14 · kiến trúc (không starter template — brownfield; không story nào tạo bảng trước khi cần) · cấu trúc epic (đều theo giá trị người dùng; việc gộp Epic 2+3 đã cân nhắc và bác bỏ có lý do) · độc lập giữa các epic.

### Hai điểm để ngỏ có chủ ý

**1. Story 4.2 có dấu hiệu quá to.** Gánh 4 việc trong 7 AC: `CollectionStore` + IPC (4 chỗ) + CRUD bộ sưu tập + gắn/gỡ sách. Nếu lúc thực thi thấy vượt một phiên dev, tách thành:

- **4.2a** — tạo / đổi tên / xoá bộ sưu tập, lưu bền vững
- **4.2b** — gắn và gỡ sách khỏi bộ sưu tập

**2. Nếp gấp thứ tự giữa 4.1 và 4.2.** Story 4.1 có AC *"xoá sách không xoá bộ sưu tập"*, nhưng khi 4.1 chạy thì `useCollections` vẫn là stub in-memory nên chưa có gì ghi vào `collection_books` — AC đó không kiểm được qua giao diện.

**Cách xử lý đã chọn:** giữ nguyên thứ tự 4.1 → 4.2, và **kiểm AC đó ở tầng DB** — chèn dòng `collection_books` thủ công rồi chạy xoá sách để xác nhận câu lệnh cascade đúng. Lý do: bug `deleteBook` đang trả `{ ok: true }` khống cho người dùng, đáng sửa sớm hơn là chờ collections.

### Ghi chú cho `/bmad-sprint-planning`

- FR-03 và FR-07 không có story chuyên trách — cả hai đã xong ở G3 / G5 cho EPUB, phần còn lại nằm trong AC của story khác và trong nghiệm thu 5.7. Đây là chủ ý, không phải thiếu sót.
- Story **2.3** (`PageRectCodec`) và **3.1** (`TextOffsetCodec`) bắt buộc có unit test theo chính sách Vitest. **Hạ tầng đã sẵn sàng (2026-08-15):** Vitest ^3.2.7 ở `source/`, `npm test`, 20 test mẫu đang pass — trong đó `packages/domain/models/location.test.ts` đã phủ round-trip cho cả `PageRectLocation` lẫn `TextOffsetLocation`, dùng làm khuôn cho hai story này.
- Hai story cần ghi ADR vào `docs/software/SDS.md` trước khi đóng: **2.1** (engine PDF → §2.10.2) và **3.5** (hướng xử lý DOC legacy).
