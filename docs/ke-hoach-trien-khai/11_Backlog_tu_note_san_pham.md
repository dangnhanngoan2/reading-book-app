# Backlog / nợ từ ghi chú sản phẩm (`docs/note/note.txt`)

**Nguồn:** [`docs/note/note.txt`](../note/note.txt)  
**Cập nhật:** 2026-07-27  
**Mục đích:** Map **đầy đủ** từng ý trong note → trạng thái hiện tại + giai đoạn trả (hoặc ngoài phạm vi). Không để sót ý “đã nói nhưng chưa ghi nợ”.

Quy tắc:

- **Đã có trong MVP plan** → gắn G3–G8 / ID nợ G1/G2 hiện có.
- **Muốn có nhưng chưa có task phase** → ghi **NOTE-xx**, gắn giai đoạn đề xuất.
- **Cố ý không làm** → ghi **Ngoài phạm vi** (khớp SDS / BR).

---

## Bảng map đầy đủ

| # | Ý trong `note.txt` | Trạng thái hiện tại | ID nợ / FR | Trả ở |
| ---: | :--- | :--- | :--- | :--- |
| 1 | Import sách từ **file hệ thống** | **Đã làm** G2 (From device) | FR-01 | — (đóng) |
| 2 | Import sách từ **link mạng** | **Đã làm** G2 (From URL) | FR-13 | — (đóng) |
| 3 | Đổi **màu nền** khi đọc (giảm mỏi mắt) | UI Aa theme Night/Sepia/Paper (shell); **chưa persist** per-book | FR-04 · **NOTE-R1** | **G4** |
| 4 | Chỉnh **màu chữ** tương phản với nền | Theme đổi cặp bg/text; chưa custom color tự do | FR-04 · **NOTE-R2** | **G4** (preset đủ); custom hex → polish sau nếu cần |
| 5 | **Xoay màn** / đọc ngang | Desktop xoay cửa sổ OK; `is_landscape` / dual-page khi ngang chưa wire session | **NOTE-R3** | **G4** (layout 1/2 trang + landscape) |
| 6 | **Next trang nhanh** | Fake scroll; chưa paginated/page-turn EPUB thật | FR-02/03 · **NOTE-R4** | **G3** (EPUB nav) + **G4** (page mode) |
| 7 | **Đánh dấu trang** (bookmark) | UI ribbon/sidebar stub in-memory; chưa SQLite | FR-11 · **NOTE-R5** | **G5** |
| 8 | **Lưu yêu thích** | Cột `is_favorite`; chưa toggle UI / filter | FR-08 · **G1-N3** | **G4** |
| 9 | **AI tóm tắt** sách dài | Feature flag off; chưa UI | FR-20+ · **NOTE-AI1** | **G7** (opt-in, không auto import) |
| 10 | **Search trong docs** (find-in-book) | Tools + titlebar stub toast; chưa tìm text | **NOTE-R6** · **TOOL-SEARCH1** | Find cơ bản **G3/G4**; chi tiết [12](./12_Reader_Tools_Search_Speech_Translate_Typewriter.md); semantic **G7** |
| 11 | **Note** văn bản | UI modal/sidebar in-memory; chưa persist | FR-07 · **NOTE-R7** | **G5** |
| 12 | **Đọc audio** (TTS) cho ai lười nhìn | Nút Speech trên Tools (stub); chưa TTS | **NOTE-TTS1** · **TOOL-SPEECH1** | Spike / **sau G7** — [12](./12_Reader_Tools_Search_Speech_Translate_Typewriter.md) |
| 13 | Ít khi 2 trang ngang; **1 trang căn giữa**; khung chia 2 trang | Aa layout UI có; chưa EPUB thật + spine | SDS SCR-05 · **NOTE-R8** | **G4** |
| 14 | **Chọn kiểu đọc** (scroll / lật trang) | Aa page mode UI; chưa renderer | SDS SCR-05 · **NOTE-R9** | **G4** |
| 15 | **Bỏ quản lý user**; chỉ linked libs (GG Books, iCloud…) | Đã chốt BR-08 / không account; connector chưa làm | FR-30 · **NOTE-L1** | **G8** |
| 16 | Đồng bộ → **load list sách** từ lib ngoài + sync trong app | Chưa | FR-30 · **NOTE-L1** | **G8** |
| 17 | Card thiếu **thể loại / MB / tổng trang / mô tả ngắn** | Schema + list UI kéo sớm (`006`/`007`, ShelfDetailItem); sách cũ thiếu page/genre đến khi re-import / backfill | **G1-N7** | **G6** polish (backfill + PDF pages) |
| 18 | **UI bìa** chưa đẹp | Cover EPUB khi có; UX mỏng | **G1-N8** · **G2-N7** | **G6** polish |
| 19 | Import: **add bìa** thủ công; không có → **bìa default + title** | Chưa form chọn bìa; fallback chưa chuẩn | **G2-N5** · **G2-N7** | **G6** |
| 20 | Màn import: Title, mô tả, thể loại, tác giả, ảnh bìa, link file… | Chỉ metadata từ file/filename; chưa form enrich | **G2-N5** | **G6** polish |
| 21 | **AI phân tích** đề xuất thêm field metadata | Chưa; không auto khi import | **NOTE-AI2** | **G7** (opt-in) |
| 22 | **Check bản quyền** / DRM | Cố ý không làm marketplace/DRM | — | **Ngoài phạm vi** (SDS) |
| 23 | **Zoom** in / out | Chưa (font size A± gần tương đương một phần) | **NOTE-R10** | **G4** (font) đủ MVP; pinch/zoom trang PDF → **G6** |
| 24 | **Độ sáng** màn + chế độ ngày / đêm / **ngoài trời** | Theme 3 preset; chưa brightness OS/app; chưa preset “outdoor” | **NOTE-R11** | Theme **G4**; brightness / outdoor → **G6** SCR-06 Appearance |

---

## Gom theo giai đoạn (để làm việc)

### Đã xong (không còn nợ)

- Import file + URL (`note` dòng 1–2).

### G1 / G2 — Library & Import (đã đạt outcome; còn nợ polish)

Xem [02 §5](./02_Giai_doan_1_Splash_Library.md) · [03 §5](./03_Giai_doan_2_Import.md):

- Yêu thích → **G1-N3**
- Card metadata (thể loại, MB, trang, mô tả) → **G1-N7**
- Bìa đẹp / default + title → **G1-N8**, **G2-N7**
- Form enrich + chọn bìa lúc import → **G2-N5**

### G3 — Reader EPUB

- Next trang / nav nhanh trên EPUB thật → **NOTE-R4**
- Find-in-book cơ bản (không AI) → **NOTE-R6** (một phần)

### G4 — Progress + Reading Settings

- Theme bg/text (ngày/đêm/sepia) persist → **NOTE-R1**, **NOTE-R2**
- Landscape / dual-page / kiểu đọc scroll|paginated → **NOTE-R3**, **NOTE-R8**, **NOTE-R9**
- Favorite UI + Continue Reading data → **G1-N3**, **G1-N1**
- Font / zoom đọc (A±) → **NOTE-R10** (MVP)

### G5 — Overlay

- Bookmark → **NOTE-R5**
- Note → **NOTE-R7**
- Highlight (liên quan note/selection; có trong SDS dù note.txt không nêu riêng màu)

### G6 — Đa format + App Settings + Library polish

- Metadata card + cover UX + import form → **G1-N7/N8**, **G2-N5/N7**
- Brightness / outdoor reading mode → **NOTE-R11**
- Zoom trang PDF → **NOTE-R10** (PDF)
- Signature detect, delete cascade, collections persist → G2/G1 nợ sẵn

### G7 — Premium AI

- Tóm tắt sách dài → **NOTE-AI1**
- AI gợi ý / điền metadata → **NOTE-AI2**
- Semantic search trong sách → phần nâng cao của **NOTE-R6**

### G8 — Linked libraries

- Không account app; GG Books / iCloud Books / Drive → **NOTE-L1**

### Reader companion tools (UI shell 2026-08-05)

Chi tiết task: [12_Reader_Tools_Search_Speech_Translate_Typewriter.md](./12_Reader_Tools_Search_Speech_Translate_Typewriter.md)

| ID | Ý | Trạng thái | Trả ở |
| :--- | :--- | :--- | :--- |
| **TOOL-SEARCH1** | Search in-book | Nút Tools + toast | G3/G4 polish → G7 semantic |
| **TOOL-SPEECH1** | Speech / TTS | Nút Tools + toast | Sau G7 (spike) |
| **TOOL-TR1** | Translate đoạn/trang | Nút Tools + toast | Sau MVP / G7 provider |
| **TOOL-TW1** | Typewriter overlay persist | Tool kích hoạt được trên fake; chưa SQLite/EPUB neo | Sau G5/G6 |

### Nợ tài liệu — nhóm tool vẽ (phát sinh từ story 1.1 / T5.11c, 2026-08-15)

| ID | Ý | Trạng thái | Trả ở |
| :--- | :--- | :--- | :--- |
| **DOC-DRAW1** | `docs/mockups/reading.html` chưa có nhóm tool Pencil / Shape / Eraser và popover tuỳ chọn (màu · độ dày · rect/ellipse) — UI đã đi trước mockup từ T5.11a | Code có, mockup chưa | Cập nhật mockup sau Epic 1 |
| **DOC-DRAW2** | `06_Giai_doan_5` còn để T5.11b / T5.11e không in đậm dù đường ống pencil đã chạy end-to-end trong code | Doc trễ so với code | Rà cùng lúc với T5.11d |

### Nợ phát sinh từ đợt tối ưu hiệu năng + UX (2026-08-16)

Nguồn: `_bmad-output/NHATKY_toi_uu_hieu_nang.md` (đợt tối ưu import / mở file / nhảy tới ghi chú).

| ID | Ý | Trạng thái | Trả ở |
| :--- | :--- | :--- | :--- |
| **PERF-ORPHAN1** | Thư mục sandbox mồ côi: đường import mới ghi bản sao **trước** khi kiểm trùng sha256, nên crash giữa chừng để lại `{userData}/books/{uuid}` không có hàng DB. Cần quét dọn lúc boot (thư mục không khớp `books.file_path`). | Chưa làm | G6 |
| **PERF-PROTO1** | Cân nhắc custom protocol streaming cho nội dung sách (mẫu `cover-protocol.ts`) thay cho một cú IPC lớn. Chỉ làm nếu đo P6 trong Electron cho thấy structured-clone gây rớt frame; hiện đỉnh RAM đã 1.0× nên chưa cấp thiết. | Chờ số đo P6 | G6 |
| **PERF-URLPROG1** | `http-url-fetcher` chưa báo tiến trình tải theo byte → pha `download` của `import:progress` chỉ có một sự kiện bắt đầu (`bytesTotal = 0`, thanh vô định). | Chưa làm | G6 |
| ~~**PERF-ELECTRONBENCH1**~~ | ~~Bench `better-sqlite3` thật trong Electron treo ở môi trường headless.~~ **Đã xong 2026-08-16**: nguyên nhân là bench được viết như một Electron *main process* (`app.whenReady()`) nên đòi GUI, trong khi nó chỉ cần **ABI** của Electron. Gỡ `require('electron')`, đổi tên `main.cjs` → `electron-bench.cjs`, thêm launcher `run-electron-bench.mjs` spawn binary Electron với `ELECTRON_RUN_AS_NODE=1` → chạy headless. Số đo trên engine thật khớp bản `node:sqlite`: 500 cuốn **14.11ms → 2.37ms (−83.2%)**. | Xong | — |
| **PERF-J1J7** | Ngân sách J1–J7 và P6/P7 **chưa đo được bằng số** — cần chạy `npm run dev` và thao tác tay trong Electron. Code đã viết theo ngân sách và có test cho phần logic thuần. | Chờ kiểm tay | G6 |
| **PERF-EPUBREAD1** | **EPUB vẫn đọc file 2 lượt**: `epub.adapter.ts` gọi `fsp.readFile` để bung zip lấy metadata OPF, sau khi `copyFileAndHash` đã đọc 1 lượt. Digest truyền xuống chỉ bỏ được lần *băm*, không bỏ được lần *đọc để giải nén*. Muốn đạt P1 = 1 lượt thật cho EPUB phải tee stream vào bộ đọc zip ngay trong lúc copy — thay đổi lớn, không thuộc phạm vi đợt này. | Chưa làm | G6 |
| **PERF-DUPCOST1** | **Import trùng nay đắt hơn baseline**: thứ tự mới copy trọn file rồi mới dedup được (đổi lấy P1 = 1 lượt cho đường phổ biến). File trùng 800MB = ghi 800MB rồi xoá. Tệ hơn: nếu đĩa đầy thì `ENOSPC` trả `copy_failed` thay vì `duplicate`, người dùng **mất luôn đường "Open the existing copy?"**. Cân nhắc lọc sơ bộ theo `fileSizeBytes` trước khi copy. | Chưa làm | G6 |
| **PERF-ABORT1** | `AbortSignal` là **đường ống chết**: khai báo ở `copy-and-hash.ts` + `sandbox.ts` nhưng không caller nào truyền → không có cách nào huỷ import đang chạy. `ImportProgressDialog` vẫn ghi "No Cancel". Thoát app giữa import file lớn = pipeline vẫn ghi trong khi DB đã đóng. | Chưa làm | G6 |
| **PERF-UNMOUNT1** | Không có cleanup lúc Reader unmount: `activeAnimation` là singleton mức module, rời màn hình giữa hoạt ảnh thì rAF còn ghi `scrollTop` lên element đã tháo và promise `focusAnnotation` không resolve. Cần `useEffect` cleanup gọi `cancelActiveAnnotationScroll()`. | Chưa làm | G6 |
| **PERF-EMPTYFILE1** | Mọi file **0 byte** có cùng sha256 (`e3b0c442…`) nên bị coi là trùng nhau: import `a.epub` rỗng rồi `b.txt` rỗng → cái sau bị chặn bằng dialog trỏ tới một cuốn hoàn toàn khác. | Chưa làm | G6 |
| **PERF-A5REST** | A5 mới làm 1/4: đã sửa `listAll()` N+1. **Chưa đo/chưa đụng**: `cover-protocol` decode đồng bộ, `backfill-library-metadata` chạy lúc boot, splash boot tuần tự. | Chưa làm | G6 |
| **PERF-SPLITFILES1** | **Tách file > 1000 dòng** (`EpubRenderer.tsx` 2762 · `useReaderAnnotations.ts` 1562 · `openEpubjs.ts` 1544 · `NotesListPanel.tsx` 1171 · `ReadingCanvas.tsx` 1100 · `dom-css-overlay.ts` 1035). Chưa làm vì cần **test bọc hành vi trước khi tách**, mà test cho component React/DOM đòi cài `jsdom` + `@testing-library` (hiện chưa có trong repo). Quyết định cài hai phụ thuộc này là việc của người chủ dự án. | Chưa làm | G6 |
| **PERF-ZOOMCENTER1** | **Zoom `scale()` phá phép canh tâm khi nhảy tới ghi chú** (`ReaderZoomViewport.tsx`): `getBoundingClientRect()` trả toạ độ **đã nhân** hệ số zoom, còn `scrollTop`/`scrollHeight` là px **chưa nhân** → đích cuộn sai đúng hệ số `z` khi zoom ≠ 100%. **Lỗi có sẵn từ trước đợt tối ưu**, được phát hiện khi review đợt này. | Chưa làm | G6 |
| **PERF-FLASH1** | Overlay tiến trình import nay chỉ sống đúng khoảng làm việc thật, mà việc đó rất nhanh (50MB ≈ 130ms) nên với file nhỏ nó **loé qua rồi tắt** — chớp modal khó chịu hơn là không hiện. Cách xử lý thường dùng: hoãn dựng overlay ~150–200ms, thao tác nào xong trước đó thì không hiện gì cả. | Chưa làm | G6 |
| **UX-FAKESURFACE1** | Mở sách **không phải EPUB** trước đây rơi vào bề mặt giả `ReadingCanvas` + `FAKE_CHAPTERS` nên hiện nội dung demo cắm cứng — người dùng đọc ra thành "mở file mới lại ra sách cũ", tưởng hỏng dữ liệu. **Đã sửa 2026-08-16**: gate bề mặt giả sau cờ `demoReadingCanvasEnabled` (mặc định tắt), thay bằng màn `ReaderOpenStatus status="unsupported"` nói thật. Renderer thật cho PDF/TXT/MD/DOCX/DOC vẫn là việc của **G6**. | Xong (màn thông báo) · renderer chờ G6 | G6 |
| ~~**PDF-TEXTLAYER1**~~ | PDF **chưa có text layer**: không bôi đen được chữ, không tìm trong sách, và vì thế **không highlight/note được** trên PDF. Đây đúng là T6.2 — cần dựng lớp text của pdf.js phủ lên canvas rồi neo overlay theo rect tỉ lệ (`page-rect-codec` đã sẵn sàng nhận rect). | **Xong 2026-08-17 — text layer + chọn chữ + highlight lưu SQLite** | G6 (T6.2) |
| ~~**PDF-MIXEDSIZE1**~~ | Khung giữ chỗ của mọi trang lấy kích thước **trang 1**; trang nào khổ khác (ngang xen dọc) chỉ đúng kích thước sau khi được vẽ, nên thanh cuộn xê dịch một nhịp. Cách sửa: đọc trước viewport toàn bộ trang theo lô nền. | **Xong 2026-08-17 — đọc trước kích thước mọi trang theo lô nền** | G6 |
| ~~**PDF-OUTLINE1**~~ | Chưa đọc outline/bookmark có sẵn trong PDF (`doc.getOutline()`) nên sidebar TOC trống với PDF. | **Xong 2026-08-17 — outline → TocSidebar qua href `pdf-page:<n>`** | G6 |
| ~~**PDF-PAGECOUNT1**~~ | `books.page_count` vẫn trống với PDF vì importer là filename stub; nay đã có pdf.js, có thể lấy `numPages` lúc import để hiện trên card thư viện (gộp với **G1-N7**). | **Xong 2026-08-17 — IPC `library:setPageCount`** | G6 |
| ~~**PDF-FIND1**~~ | ~~Tìm chữ trong PDF.~~ **Xong 2026-08-17**: quét `getTextContent()` toàn tài liệu (bỏ dấu + không phân biệt hoa thường, nên gõ "giao tiep" ra "giao tiếp"), nhảy tới trang đầu có khớp rồi **chọn thật** đoạn khớp trong lớp text để trình duyệt tự tô — người dùng copy được ngay, không phải đồng bộ toạ độ khi đổi zoom. Toast báo tổng số lần khớp. **Đính chính:** ghi chú cũ nói "mới chạy cho EPUB" là **sai** — tìm kiếm trước đó là stub cho *mọi* định dạng (`useReaderChromeUi` chỉ hiện "coming soon"). EPUB vẫn chưa có, xem **TOOL-SEARCH1**. | **Xong (PDF)** | EPUB → G3/G4 |
| **PDF-TYPEWRITER1** | Ghi chú kiểu **typewriter** và **vẽ tay** chưa neo được trên PDF. (Bookmark thì **đã xong 2026-08-17**: `resolveCurrentReaderBookmarkLocation` nhận `pdfPage` và trả `PageRectLocation` **không kèm rect** — bookmark là "chỗ này" chứ không phải một vùng chữ, kèm rect vào thì `equals` không khớp lần mở sau và nút đánh dấu bật/tắt sai.) Phần còn lại cần một lớp overlay vẽ/đặt hộp chữ theo từng trang, neo `page + tỉ lệ` giống cách highlight đang làm — tương đương một đợt bằng chính T6.2. | Chưa làm | G6 |
| **PDF-TOCNAME1** | `EpubTocItem` giờ phục vụ cả PDF nên tên đã hẹp so với vai trò; đổi thành `ReaderTocItem` khi có dịp dọn. | Chưa làm | Bất kỳ |
| **PDF-HLCLICK1** | Bấm vào vệt highlight **trên trang PDF** không mở được panel đổi màu / ghi chú — chỉ sửa được qua sidebar. `PdfRenderer` đã có prop `onHighlightClick` (và chỉ mở `pointer-events` khi prop đó tồn tại) nhưng `ReaderScreen` không truyền. EPUB thì đã nối qua `onHighlightMarkClick`. | Chưa làm | G6 |
| **UX-FAKECHROME1** | `UX-FAKESURFACE1` mới vá **bề mặt đọc**, phần **chrome quanh nó vẫn hiện đồ giả**: `TocSidebar` fallback về `FAKE_CHAPTERS` khi `tocItems` rỗng → PDF không nhúng outline (và sách "unsupported") vẫn liệt kê "Dynamic Systems / Feedback Loops", bấm vào không đi đâu; footer sách unsupported vẫn hiện "1 / 3". Cần cùng một cờ `demoReadingCanvasEnabled` gác luôn phần chrome. | Chưa làm | G6 |
| **PDF-ZOOMFIT1** | Preset zoom "fit width / fit page" vô hiệu trên PDF: `handleZoomLayoutPreset` cần `zoomViewportRef` (chỉ tồn tại trong `ReaderZoomViewport`, mà `PdfRenderer` cố ý đặt ngoài) nên rơi về 100%. Ctrl+bánh xe trên PDF cũng chưa có người nghe. Cần `PdfRendererApi` trả kích thước trang + khung nhìn để tính hệ số fit. | Chưa làm | G6 |
| ~~**PDF-ENGINEGAP1**~~ | pdf.js 6 gọi `Map.prototype.getOrInsertComputed` (Stage-3) mà Chromium 142 của Electron 39 chưa có → `page.render()` ném `TypeError` ở **mọi** trang: mở được tài liệu, đếm đúng số trang, mà canvas trắng và lớp text không dựng. **Xong 2026-08-17** — shim `pdfjs-map-upsert-shim.ts` nạp trước pdf.js, và `pdf-worker-entry.ts` độn lại lần nữa trong worker (global scope riêng). Bản `legacy` KHÔNG cứu được (đã thử: vẫn còn 21 chỗ gọi). **Xoá được khi** Electron lên bản Chromium có sẵn API — kiểm bằng `typeof Map.prototype.getOrInsertComputed` trong DevTools của app. | **Xong** | G6 |
| ~~**PDF-PAGELAG1**~~ | `IntersectionObserver` của `PdfRenderer` dùng `rootMargin: '120px 0px'` nên trang vừa cuộn qua vẫn tính là còn nhìn thấy → `pageCurrent` chậm một trang → `nextPage()` trỏ về chính chỗ đang đứng, bấm `>` lần thứ hai trở đi đứng im. **Xong 2026-08-17** — bỏ `rootMargin`, việc vẽ trước đã có `RENDER_NEIGHBOURS`. | **Xong** | G6 |
| **PDF-FINDCANCEL1** | `findPagesWithText` có tham số `shouldStop` nhưng `PdfRenderer.findInDocument` không truyền → gõ truy vấn mới vẫn để lần quét cũ chạy hết tài liệu, chỉ bỏ kết quả. Tốn CPU vô ích với file lớn. | Chưa làm | Bất kỳ |
| ~~**PDF-SELMULTIPAGE1**~~ | ~~Vùng chọn trải hai trang chỉ giữ phần ở trang đầu.~~ **Xong 2026-08-17**: `readPdfSelectionByPage()` tách vùng chọn theo trang (gán rect cho trang chứa tâm của nó), mỗi trang thành một highlight riêng. | **Xong** | — |
| **PERF-TESTPOLICY** | `vitest.config.ts` đã mở rộng `include` sang 3 thư mục **thuần Node** của desktop app (`electron/files`, `electron/adapters`, `src/reader`). Đây là đổi chính sách test so với ghi chú cũ trong `_bmad-output/project-context.md` — cần đồng bộ lại ghi chú đó. | Doc trễ so với code | Bất kỳ |

### Ngoài phạm vi / chưa cam kết MVP

| ID | Ý | Lý do |
| :--- | :--- | :--- |
| — | Check bản quyền / DRM marketplace | SDS: ngoài sản phẩm |
| **NOTE-TTS1** | Đọc audio (TTS) | Chưa có trong SRS/SDS MVP — chỉ backlog; quyết định sau G7 |

---

## Liên kết

- Checklist tổng: [10_Checklist_nghiem_thu.md](./10_Checklist_nghiem_thu.md)
- Companion tools: [12_Reader_Tools_Search_Speech_Translate_Typewriter.md](./12_Reader_Tools_Search_Speech_Translate_Typewriter.md)
- Note gốc: [`docs/note/note.txt`](../note/note.txt)
