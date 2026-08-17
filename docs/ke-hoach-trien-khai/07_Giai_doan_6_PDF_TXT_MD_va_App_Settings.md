# Giai đoạn 6 — PDF / TXT / MD / DOCX / DOC, App Settings & hoàn thiện MVP

**Mục tiêu:** Đủ 6 định dạng MVP; có App Settings; polish + xóa sách — **chốt Desktop Free Core**.

**Mockup:** [`setting.html`](../mockups/setting.html) + cập nhật library/reading  
**SRS:** FR-02 (rộng), FR-12, NFR liên quan · **SDS:** SCR-06, adapters đa format

**Điều kiện vào:** G5 annotation EPUB ổn.

---

## 1. Outcome

1. Import & đọc được **PDF, TXT, Markdown, DOCX, DOC** ngoài EPUB.
2. Progress / highlight hoạt động theo location từng họ (page+rect / text offset / block range).
3. SCR-06: Linked libraries (stub), Appearance, Language, Fullscreen, File scan (có thể stub một phần), Multi-document flag…
4. Xóa sách → cascade progress, highlight, note, **comment**, **book_signatures**, file sandbox (**FR-12** / BR-06).
5. (Tuỳ chọn / polish) Detect PDF chữ ký số → cập nhật `books.is_signed` + `book_signatures` (schema sẵn từ SDS 1.15).
6. Checklist MVP desktop ở [10_Checklist…](./10_Checklist_nghiem_thu.md) đạt.

## 1b. Đã làm sớm — đường đọc PDF (2026-08-17)

Kéo **T6.1 + T6.3** lên trước lịch theo yêu cầu trực tiếp của người dùng (họ nhập PDF và cần đọc
được ngay). Ghi rõ ở đây vì việc này **lệch quy tắc "một format trước"** trong `CLAUDE.md` — EPUB
chưa đủ DoD mà đã mở sang PDF.

**Engine: `pdfjs-dist` 6.2.108.** Worker được Vite bundle thành asset cục bộ
(`pdfjs-dist/build/pdf.worker.min.mjs?worker`), **không** tải từ CDN — renderer chạy với
`contextIsolation` + `sandbox`, và app phải mở được sách khi offline.

Cách làm, và lý do:

- `src/reader/renderers/pdf/openPdfjs.ts` — chỗ **duy nhất** trong app biết tới `pdfjs-dist`.
  Truyền **bản sao** buffer vào `getDocument`: pdf.js chuyển quyền sở hữu sang worker làm buffer
  gốc detach, mà `bookBytes` của Reader được dùng lại mỗi lần remount.
- `PdfRenderer.tsx` — cuộn liên tục, mỗi trang một `<canvas>`; chỉ vẽ trang trong tầm nhìn ±1,
  phần còn lại là khung giữ chỗ đúng kích thước (file 500 trang không dựng 500 canvas).
  Đặt **ngoài** `ReaderZoomViewport`: viewport đó phóng bằng CSS `transform`, canvas phóng kiểu
  ấy sẽ mờ — ở đây đổi zoom là **vẽ lại** ở scale mới nên chữ nét ở mọi mức phóng.
- `page-rect-codec.ts` — T6.3, lưu rect theo **tỉ lệ 0..1** chứ không theo pixel, để cùng cuốn
  mở ở zoom khác / cửa sổ khác kích thước vẫn trỏ đúng chỗ. 10 test.
- `useReadingSessionAutosave` nới kiểu `CfiLocation` → `Location` (chỉ dùng `toString()`), nên
  PDF và EPUB **dùng chung một đường ghi session**, không đẻ nhánh song song.

### Đợt 2 cùng ngày — T6.2 + dọn nốt nợ

- **Text layer** (`text-layer.css` trích nguyên văn từ `pdfjs-dist/web/pdf_viewer.css` bằng
  `spikes/pdf/extract-text-layer-css.mjs`, **không sửa tay**): các `<span>` trong suốt phủ đúng
  vị trí chữ → **bôi đen / copy** chạy được trên ảnh canvas. Toạ độ dựa trên biến
  `--total-scale-factor` do `PdfRenderer` đặt trên khung mỗi trang; thiếu nó là chữ lệch khỏi ảnh.
- **Highlight trên PDF** lưu vào đúng bảng `annotations` sẵn có, **không migration**:
  `AnnotationDto` vốn đã có `pageNumber` + `locationData` mở. Dạng lưu là JSON geometry
  `{kind:'pdf-highlight',v:1,page,rects}` — cố ý **không** dùng `Highlight.packLocation` như EPUB
  vì hàm đó chỉ gói được **hai** đầu `Location`, mà một vùng chọn PDF trải nhiều dòng = nhiều
  rect, gói hai đầu là mất các rect ở giữa. Toạ độ theo **tỉ lệ 0..1 khổ trang** nên đổi zoom /
  đổi cỡ cửa sổ vẫn tô đúng chỗ.
  - Đọc ngược phải thử dạng PDF **trước** `Highlight.unpackLocation`: hàm đó không hiểu JSON
    geometry và sẽ ném, rơi vào nhánh `catch` trả `null` — highlight PDF biến mất khỏi danh sách.
  - Chồng lấn: PDF không có CFI để so, dùng **giao hình học trên cùng trang**.
  - Vệt tô mang `data-rb-hl-id` — đúng thuộc tính `annotationJump` đang dò, nên "nhảy tới ghi chú"
    dùng lại nguyên hoạt ảnh cuộn đã viết ở đợt trước. Phải nhảy trang trước rồi mới chờ vệt tô,
    vì trang ngoài tầm nhìn chưa được dựng (ảo hoá).
- **Mục lục**: `doc.getOutline()` → quy về đúng `EpubTocItem` với `href` giả `pdf-page:<n>`, dùng
  lại nguyên `TocSidebar`, không thêm kiểu mục lục riêng.
- **Kích thước trang**: đọc trước toàn bộ theo lô nền (16 trang/lô) nên tài liệu trộn khổ
  ngang–dọc không còn xê thanh cuộn.
- **`page_count`**: thêm IPC `library:setPageCount` (đủ 4 chỗ). Cần vì importer chạy ở main
  không mở nổi PDF — engine nằm ở renderer. Main bỏ qua khi giá trị không đổi để `updated_at`
  không nhảy vô cớ.

Kiểm chứng: `tsc` 0 · `lint` 0 · **116 test** (thêm 10 test codec + 11 test persistence/chồng lấn).

### Đợt 3 cùng ngày — dọn nốt nợ PDF

- **Bookmark theo trang PDF.** `resolveCurrentReaderBookmarkLocation` nhận thêm `pdfPage` và trả
  `PageRectLocation` **không kèm rect**: bookmark là "chỗ này", không phải một vùng chữ — kèm rect
  vào thì `equals()` không khớp ở lần mở sau và nút đánh dấu bật/tắt sai. Phần còn lại của cơ chế
  bookmark vốn đã tổng quát trên `Location` nên không phải sửa gì thêm.
- **Vùng chọn trải hai trang** (`PDF-SELMULTIPAGE1`). `readPdfSelectionByPage()` gán mỗi rect cho
  trang chứa **tâm** của nó rồi trả một mục cho mỗi trang → thành nhiều highlight, mỗi cái neo
  đúng khổ trang của nó. Bắt buộc phải tách vì toạ độ là tỉ lệ của *từng trang*, không phải của
  cả tài liệu.
- **Tìm chữ trong PDF** (`PDF-FIND1`). Quét `getTextContent()` toàn tài liệu ở worker (không cần
  trang được dựng), bỏ dấu + không phân biệt hoa thường nên gõ `giao tiep` ra `giao tiếp`. Tìm
  thấy thì nhảy trang rồi **chọn thật** đoạn khớp trong lớp text để trình duyệt tự tô — copy được
  ngay và không phải đồng bộ toạ độ khi đổi zoom. Phải nhảy trang **trước** rồi mới chờ lớp text
  dựng xong (trần 1500ms), vì trang ngoài tầm nhìn chưa tồn tại trong DOM.

> **Đính chính ghi chép đợt 2:** chỗ ghi "ô Search in book mới chạy cho EPUB" là **sai**. Trước
> đợt này tìm kiếm là stub cho *mọi* định dạng — `useReaderChromeUi` chỉ hiện toast
> "coming soon". Nay PDF tìm được thật; **EPUB vẫn chưa có** (`TOOL-SEARCH1`, thuộc G3/G4).

Kiểm chứng: `tsc` 0 · `lint` 0 · **126 test** (thêm 10 test cho bộ tìm kiếm).

Chưa có: **ghi chú typewriter và vẽ tay trên PDF** (`PDF-TYPEWRITER1`) — cần một lớp overlay đặt
hộp chữ / nét vẽ theo từng trang, neo `page + tỉ lệ` giống cách highlight đang làm; khối lượng
tương đương chính T6.2. Và `PDF-TOCNAME1` (đổi tên `EpubTocItem` → `ReaderTocItem`) để dành lúc dọn.

### Đợt 4 — sửa 5 lỗi luồng phát hiện khi review

Ba đợt trên dựng **bề mặt đọc** PDF, nhưng **vỏ Reader** vẫn giả định chỉ có EPUB hoặc bề mặt giả.
Năm chỗ đó lộ ra khi soát lại toàn luồng:

- **Thanh phân trang ở footer chết trên PDF.** Footer hiện đúng số trang PDF, nhưng nút lật / nút
  về trang đầu / ô nhập số trang / phím ←→ đều đi vào `useReaderNavigation` — vốn chỉ có nhánh
  EPUB và nhánh `FAKE_CHAPTERS`. Nay hook nhận thêm `isPdfSurface` + `pdfApiRef` và có nhánh PDF ở
  cả `switchPage`, `goToPage`, `goToPageFromLayout` lẫn phím mũi tên. Đặt nhánh **trong hook** chứ
  không rẽ `isPdfSurface ?` ngoài JSX: mọi đường điều hướng nằm chung một chỗ, thêm engine sau này
  chỉ sửa một file.
- **Nút đánh dấu luôn báo "chưa đánh dấu" trên PDF.** Chỗ **lưu** (`toggleBookmark`) truyền
  `pdfPage`, chỗ **so** (`ReaderScreen`) thì quên → so `PageRectLocation` với `TextOffsetLocation`
  giả, `equals()` không bao giờ khớp. Đã truyền `pdfPage` ở cả hai chỗ và **khoá lại bằng test**
  (`bookmark-persistence.test.ts`, 7 test) — bất biến "lưu và so phải cùng một dạng vị trí" giờ có
  người canh.
- **Nhãn bookmark PDF là tên chương demo.** Chuỗi fallback rơi vào `chapterTitleRef` = tiêu đề của
  `FAKE_CHAPTERS`, nên mọi bookmark PDF đều tên "Dynamic Systems". Nay dùng `Page N`. `chapterIndex`
  lưu kèm cũng đổi sang `page - 1`, cùng quy ước với highlight PDF.
- **`resumePdfPage` không reset khi đổi sách.** Ba chỗ reset trong `useReaderBookOpen` đều quên nó,
  mà `PdfRenderer` chốt "không có gì để khôi phục" ngay ở lần sẵn sàng đầu tiên → mở PDF B nhảy
  thẳng tới trang đang đọc dở của PDF A rồi đứng luôn ở đó. Đã reset đủ ba chỗ, và thêm
  `isPdfSessionLoading` để PDF **chờ session** trước khi dựng renderer — đúng cổng T4.4 mà EPUB đã
  có, trước đây chỉ áp cho EPUB.
- **`flush()` bỏ qua PDF.** `getLatestSessionSnapshot` chỉ hỏi `epubApiRef`, nên khi rời Reader /
  ẩn cửa sổ / thoát app nó trả ảnh chụp rỗng và **đè lên** bản đang chờ ghi → mất tới 750ms đọc
  cuối (DB không mất dữ liệu cũ vì `saveSessionPreferences` giữ location khi `has_location = 0`,
  nhưng trang mới thì không kịp vào). Nay snapshot hỏi đúng engine đang dựng, và
  `handlePdfLocationChange` chuyển hẳn vào bridge cạnh bản EPUB. Kèm theo: `percent` của PDF trước
  đây ghi cứng 0, nay lấy từ `pdfNav.progress`.

Kiểm chứng: `tsc` 0 · **133 test** (thêm 7 test bookmark). `lint` **chưa chạy được** ở máy này —
`eslint` chưa có trong `node_modules` dù đã khai trong `package.json`.

### Đợt 5 — chạy app thật, và hai lỗi chỉ lộ khi chạy

Chạy app lên nghiệm thu đợt 4 thì phát hiện **PDF chưa bao giờ hiển thị được nội dung**. Ba đợt
trước chỉ nghiệm thu bằng `tsc` + unit test, mà cả hai thứ đó đều không chạm tới đường vẽ canvas.

- **pdf.js 6 gãy trên Electron 39** (`PDF-ENGINEGAP1`). `page.render()` ném
  `TypeError: getOrInsertComputed is not a function` ở **mọi** trang: tài liệu mở được, đếm đúng số
  trang, mục lục ra đúng — nhưng canvas trắng trơn và lớp text không dựng (nên bôi đen / highlight /
  tìm kiếm trên PDF thực tế đều chưa từng chạy). Nguyên nhân: pdf.js 6 gọi
  `Map.prototype.getOrInsertComputed` (đề xuất Stage-3) mà Chromium 142 của Electron 39 chưa có.
  - Bản `pdfjs-dist/legacy` **không** cứu được — đã thử: nó hạ cấp cú pháp chứ không độn method này
    (vẫn còn 21 chỗ gọi). Cách sửa là shim `pdfjs-map-upsert-shim.ts`, nạp **trước** pdf.js.
  - Worker có global scope riêng nên phải độn **hai lần**: thêm `pdf-worker-entry.ts` bọc quanh
    worker của pdf.js, và `?worker` trỏ vào entry đó thay vì trỏ thẳng.
  - `catch {}` trong `PdfPageCanvas` là lý do lỗi này sống sót qua ba đợt: nó nuốt sạch, mà trang
    hỏng trông y hệt trang chưa vẽ xong. Nay chỉ nuốt `RenderingCancelledException` /
    `AbortException`, còn lại `console.error`.
- **Bộ đếm trang chậm một nhịp làm nút `>` chết cứng** (lộ ra ngay sau khi đợt 4 nối nút vào
  renderer). `IntersectionObserver` dùng `rootMargin: '120px 0px'`, nên trang vừa cuộn qua vẫn tính
  là "còn nhìn thấy" → `pageCurrent` chậm một trang → `nextPage()` = `goToPage(pageCurrent + 1)` trỏ
  về đúng chỗ đang đứng: bấm `>` lần thứ hai trở đi không nhúc nhích. Đã bỏ `rootMargin`; việc vẽ
  trước vốn đã do `RENDER_NEIGHBOURS` lo.

**Nghiệm thu trên app thật** (bản build, PDF 44 trang + PDF 27 trang):

| Việc | Kết quả |
| :--- | :--- |
| Trang PDF vẽ ra nội dung | ✅ ảnh + chữ hiện đúng |
| Lớp text dựng được | ✅ 87 / 111 span ở hai trang đầu tài liệu chữ |
| `>` / `<` lật trang | ✅ 3 → 4 → 5 → 6 → 5 |
| Ô nhập số trang | ✅ gõ 20 → nhảy đúng trang 20 |
| Phím → | ✅ 20 → 21 |
| Nút `<<` về đầu | ✅ về trang 1 |
| Nút đánh dấu (lỗi 2) | ✅ `aria-pressed` false → true, nhãn đổi thành "Remove bookmark" |
| Nhãn bookmark (lỗi 3) | ✅ DB ghi `Page 7` + `{"kind":"page-rect","page":7,"chapterIndex":6}` (bookmark cũ trong DB vẫn còn vết lỗi: nhãn `Dynamic Systems`, location `fake:0`) |
| Không rò trang khôi phục (lỗi 4) | ✅ đang ở trang 35 sách A, mở sách B → trang 1 |
| Ghi session PDF (lỗi 5) | ✅ DB `{"kind":"page-rect","page":35,"label":"Page 35"}`, `percent = 79` (trước đây luôn 0) |
| `books.page_count` | ✅ NULL → 44 |

Kiểm chứng: `tsc` 0 · **133 test**.

Còn nợ sau đợt này (đã soát ra nhưng chưa sửa): `PDF-HLCLICK1`, `UX-FAKECHROME1`, `PDF-ZOOMFIT1`,
`PDF-FINDCANCEL1` — xem [11_Backlog…](./11_Backlog_tu_note_san_pham.md).

> **Bài học ghi lại:** ba đợt PDF đều tự nhận "xong" khi `tsc` + test xanh. Không đợt nào mở app
> lên nhìn. Đường vẽ canvas nằm ngoài tầm với của cả hai, nên T6.1/T6.2 đã được đánh dấu hoàn thành
> trong khi tính năng chưa từng chạy một lần nào.

## 2. Việc cần làm

### 2.1. Đa định dạng

| Task | Chi tiết | FR |
| :--- | :--- | :--- |
| **T6.1** ✅ | ~~`PdfRenderer` + navigation trang + zoom/pan cơ bản~~ — **xong 2026-08-17** (kéo lên sớm theo yêu cầu người dùng) | FR-02 |
| **T6.2** ✅ | ~~`PdfCanvasOverlay` cho highlight/note (không chèn CSS vào PDF)~~ — **xong 2026-08-17**: text layer + chọn chữ + highlight lưu SQLite. Còn nợ ghi chú kiểu typewriter trên PDF (`PDF-TYPEWRITER1`) | FR-06 |
| **T6.3** ✅ | ~~`PageRectCodec` persist progress PDF~~ — **xong 2026-08-17** | FR-05 |
| T6.4 | TXT renderer (reflow) + `TextOffsetCodec` | FR-02, FR-05 |
| T6.5 | Markdown → HTML render + location block/range | FR-02 |
| T6.5a | DOCX extract/render HTML + location block/range | FR-02 |
| T6.5b | DOC legacy extract (via `DocumentNormalizer` / `normalized_path`) + render | FR-02 |
| T6.6 | Registry format → renderer / overlay / codec | SDS §2.6 |
| T6.7 | Import metadata đủ 6 format; reject format ngoài whitelist | FR-01 |

### 2.2. App Settings & thư viện

| Task | Chi tiết | SCR / FR |
| :--- | :--- | :--- |
| T6.8 | SCR-06 full-page theo mockup (**Linked libraries** stub — không Account/Sign-in); persist prefs bằng **electron-store** (không SQLite `app_settings`) | SCR-06 |
| T6.9 | Phân biệt rõ SCR-05 (per-book đọc, SQLite `reading_session_states`) vs SCR-06 (app-level, platform store) | SDS |
| T6.10 | Xóa sách + cascade (**FR-12**, BR-06) — gồm `annotations`, `book_signatures` | FR-12 |
| T6.10a | Detect chữ ký số (PDF) → `is_signed` + rows `book_signatures` | SDS §3 |
| T6.11 | Favorites / Completed / To read đủ dùng MVP | SCR-01 |
| T6.11a | Collections CRUD + gắn/gỡ sách đủ dùng MVP (FR-14) — thay session stub | SCR-01, FR-14 |
| T6.12 | Drag reorder shelf nếu chưa làm ở G1 | SCR-01 |
| T6.13 | File scan / watch folder: thiết kế sẵn UI; implement tối thiểu hoặc stub có ghi chú | SCR-06 |

### 2.3. Polish MVP

| Task | Chi tiết |
| :--- | :--- |
| T6.14 | Empty / error states toàn app |
| T6.15 | Perf: mở sách local nhanh (mục tiêu north star &lt; 3s nếu thư viện local) |
| T6.16 | Manual test toàn FR-01…13 P0 |
| T6.17 | Feature flag chỗ ads Free (stub, không hiện ad trong reader) |

## 3. Thứ tự khuyến nghị

```text
T6.6 → T6.4 → T6.5 → T6.5a → T6.5b   # text / Word formats
  → T6.1 → T6.3 → T6.2                # PDF khó hơn
  → T6.7 → T6.10
  → T6.8 → T6.9 → T6.11 → T6.12 → T6.13
  → T6.14 → T6.15 → T6.16 → T6.17
```

## 4. Nghiệm thu (cổng ra MVP)

- [ ] 6 format: import + mở + resume được
- [ ] EPUB: highlight/note/jump như G5
- [ ] PDF: ít nhất highlight hoặc bookmark + resume trang
- [ ] DOCX / DOC: mở được nội dung (extract/render); file gốc không đổi
- [ ] Xóa sách không để orphan DB/file
- [ ] SCR-06 mở từ Library Settings; Back về Library
- [ ] Không AI / connector thư viện ngoài thật trong build MVP
- [ ] Không UI Sign in email/password hay OAuth2 identity
- [ ] Pass checklist mục “MVP Desktop” trong file 10

## 5. Sau giai đoạn này

MVP Free Core **desktop** coi là xong → mới mở **G7 Premium AI**.

## 6. Nợ / polish bắt buộc gom từ note.txt (trả trong G6 nếu chưa xong sớm hơn)

Nguồn map: [11_Backlog_tu_note_san_pham.md](./11_Backlog_tu_note_san_pham.md).

| ID | Ý note.txt | Việc G6 |
| :--- | :--- | :--- |
| **G1-N7** | Thể loại, MB, tổng trang, mô tả ngắn trên card | Schema n–n genres + list UI đã kéo sớm; G6: backfill sách cũ, PDF page count, enrich form (**G2-N5**) |
| **G1-N8** / **G2-N7** | UI bìa đẹp; bìa default + title | Cover UX |
| **G2-N5** | Form import: title, mô tả, thể loại, tác giả, ảnh bìa, link | Enrich overlay sau pick file/URL |
| **NOTE-R11** | Độ sáng màn; chế độ **ngoài trời** | SCR-06 Appearance |
| **NOTE-R10** | Zoom trang (PDF) | PDF renderer |
| **G2-N1/N2/N6** | Adapter đa format, signature detect, delete cascade | Task G6 sẵn có |
