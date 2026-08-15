# Nhật ký tối ưu hiệu năng + UX

## BÁO CÁO TRẠNG THÁI (cập nhật hết vòng 6)

### Kết quả đo được, có bằng chứng

| Ngân sách | Trước | Sau | Đạt? |
|---|---|---|---|
| P1 số lượt đọc toàn file (đường copy+hash+metadata) | 3 | **1** | ✅ (⚠️ EPUB vẫn 2 — xem nợ `PERF-EPUBREAD1`) |
| P2 chặn event loop, file 50MB | 12.9ms | 8.0ms | ✅ (< 50ms; **tiền đề chẩn đoán A2 sai** — xem QĐ-1) |
| P3 phản hồi tiến trình đầu tiên | không có kênh | phát ngay khi dialog đóng | ✅ |
| P4 wall clock import 50MB | 562.6ms | **132.9ms (−76.4%)** | ✅ (cần ≥40%) |
| P4 wall clock import 200MB | 1950.5ms | **306.3ms (−84.3%)** | ✅ |
| P5 đỉnh RAM mở sách / kích thước file | **2.00×** | **1.00×** | ✅ (cần ≤1.2×) |
| A5-1 `listAll()` 1000 cuốn | 38.0ms | **7.2ms (−81%)** | ✅ |
| P6, P7, J1–J7 | — | — | ❌ **chưa đo được** (xem dưới) |

### Điều kiện dừng chưa đạt — nói thẳng

**Không thể tự đo P6/P7 và J1–J7 trong môi trường phiên này.** Chúng đòi chạy `npm run dev` rồi
thao tác tay trong Electron. Đã xác nhận cụ thể: môi trường **headless**, Electron GUI treo rồi bị
kill (exit 144) khi chạy `spikes/perf-library/main.cjs`. Đây đúng mục **§10(b)** — ghi nợ
(`PERF-J1J7`), bỏ qua, làm tiếp hạng mục khác; **không** bịa số, **không** tick checklist.

Hệ quả: **G1 và G6 chưa pass**, nên nhiệm vụ **chưa đạt điều kiện dừng (a)** của §10.

### Cổng §9

| Cổng | Trạng thái |
|---|---|
| G1 ngân sách §4 | ⚠️ một phần — P1(*)/P2/P3/P4/P5/A5-1 đạt có số; P6/P7/J1–J7 chưa đo được |
| G2 `tsc --noEmit` | ✅ 0 lỗi |
| G3 `npm run lint` | ✅ 0 lỗi 0 cảnh báo |
| G4 `vitest run` | ✅ **95/95** pass, 8 file |
| G5 `npm run build` | ✅ exit 0 — tsc + vite build + rebuild native + đóng gói + ký + xuất DMG |
| G6 kiểm tay trong Electron | ❌ **bị chặn** (headless) |
| G7 không vi phạm §2 | ✅ đã rà từng dòng, có bằng chứng lệnh (vòng 6) |
| G8 tài liệu | ✅ SDS §2.6.1 + bảng quyết định · 03 §4b · 06 §4b · checklist · 13 nợ `PERF-*` |
| G9 code review | ✅ 2 vòng: 3 lớp tìm 15 finding → sửa → 1 lớp kiểm chứng tìm **3 bản vá sai** → sửa lại |
| G10 nhật ký | ✅ file này |

### KẾT THÚC ĐỢT — lý do dừng (§10)

Dừng theo **§10(b) + §10(c)**: **mọi hạng mục còn lại đều bị chặn**.

| Hạng mục còn lại | Vì sao chặn |
|---|---|
| G1 phần P6/P7 + J1–J7 · G6 kiểm tay · C4 rà rò rỉ bộ nhớ | Cần chạy `npm run dev` và **thao tác tay** trong Electron. Môi trường phiên này **headless** — đã xác nhận cụ thể: Electron GUI treo rồi bị kill (exit 144). → **§10(b)** |
| C3 tách file > 1000 dòng | Yêu cầu của chính C3 là "có test bọc trước khi tách"; test cho React/DOM cần `jsdom` + `@testing-library`, **cả hai chưa cài**. Cài phụ thuộc ngoài dự kiến chạm **§10(c)** → dừng trước hành động đó, không tự quyết thay chủ dự án. |

**Không** bịa số đo, **không** tick checklist khống, **không** tắt rule để qua cổng, **không** sửa
test cho vừa code sai. Mọi mục chặn đã vào `11_Backlog_tu_note_san_pham.md` (13 nợ `PERF-*`).

### Bài học đáng giá nhất

1. **Chẩn đoán có sẵn phải đo lại.** A2 ("băm chặn main → cửa sổ giật") **sai**: đo được ≤31.3ms.
   Tin mù sẽ tốn công đưa hash sang `worker_threads` mà không mua được gì.
2. **"Đã vá" ≠ "đã đúng".** Vòng kiểm chứng bắt được **3/15 bản vá sai**, trong đó R-3 còn kèm một
   **test khoá lại chính giả định sai** — test xanh nhưng bảo vệ nhầm.
3. **Sửa một triệu chứng có thể đẻ triệu chứng khác.** Vá "thất bại im lặng" thành toast → hoá ra
   toast dối khi người dùng chỉ lăn chuột, và vi phạm NFR-02.

> Nguồn nhiệm vụ: `_bmad-output/PROMPT_overnight_perf_ux.md` (chế độ tự trị qua đêm).
> **Mỗi vòng lặp phải đọc file này TRƯỚC TIÊN.**

## 0. Trạng thái tổng

Vòng hiện tại: **5** | Hạng mục: **A xong (A1–A5) · B xong + đã vá 15 finding · C1 xong · G8 xong** | Cổng §9 đã pass: **G2 ✅ G3 ✅ G4 ✅ G8 ✅** (4/10; G1 một phần, G5 một phần, G9 đang kiểm chứng lại)

**Test hiện có: 92 (8 file)** — trong đó 11 test vòng 5 khoá lại các lỗi vừa vá:
`annotationJumpChrome.test.ts` (8 test cho `readerChromeInsets` — hồi quy R-3) và 3 test mới trong
`annotationScrollAnimation.test.ts` (huỷ bằng `mousedown`/`pointerdown`, lưới chống rAF chết đói).

**Việc tiếp theo của vòng 4:**

1. **C1 / G9** — chạy `/bmad-code-review` trên toàn bộ thay đổi A + B + A5.
2. **C2** — đo hiệu năng Reader (`EpubRenderer.tsx` 2768 dòng, `useReaderAnnotations.ts` ~1560 dòng,
   `dom-css-overlay.ts` 1035 dòng): re-render thừa, listener không gỡ, layout thrashing,
   observer/timer rò rỉ. **Đo trước, sửa sau.**
3. **C3–C6** — tách file lớn, rà rò rỉ bộ nhớ, UI/UX đối chiếu mockup, bổ sung test.
4. **Nợ không tự làm được: `PERF-J1J7`** — P6/P7 và J1–J7 cần chạy `npm run dev` + thao tác tay
   trong Electron. Môi trường phiên này **headless** (Electron GUI treo, đã xác nhận khi chạy
   `spikes/perf-library/main.cjs`), nên đây là mục §10(b): ghi nợ, bỏ qua, làm tiếp mục khác.

Máy đo: Apple M1 Pro, macOS Darwin 25.5.0, node v24.16.0 (`/opt/homebrew/bin/node` — shell có nvm
lazy-load shim nên **phải gọi node/npm bằng đường dẫn tuyệt đối** trong script tự động).

### Bộ đo đã dựng (Bước 0 §4 — xong)

| Thành phần | Đường dẫn | Ghi chú |
|---|---|---|
| Sinh fixture PDF 5/50/200MB | `spikes/perf-import/make-fixtures.mjs` | ghi ra `os.tmpdir()/reading-book-perf-fixtures`, **không commit**; tái tạo: `npm run spike:perf:fixtures` |
| Đếm lượt đọc toàn file (P1) | `spikes/perf-import/io-counter.mjs` | đếm tường minh; **không** patch `node:fs` được (ESM chốt binding lúc nạp) |
| Đo chặn event loop (P2) | `spikes/perf-import/loop-lag.mjs` | `setTimeout` 5ms, phần vượt = thời gian bị chặn |
| Bench import | `spikes/perf-import/run-import-bench.mjs` | `npm run spike:perf:import` |
| Bench mở sách | `spikes/perf-import/run-open-bench.mjs` | `npm run spike:perf:open` |

Lệnh tái tạo số đo:

```bash
cd source/apps/reading-book-desktop
/opt/homebrew/bin/node --experimental-strip-types spikes/perf-import/run-import-bench.mjs --sizes=5,50,200 --runs=5
/opt/homebrew/bin/node --expose-gc spikes/perf-import/run-open-bench.mjs --sizes=5,50,200 --runs=3
```

---

## 1. Số đo baseline (đo TRƯỚC khi sửa)

Đo trên fixture PDF 50MB, cache ấm, bỏ 1 lần chạy khởi động, lấy **trung vị** 5 lần.
Bench chạy ngoài Electron cho phần thuần Node (hash/copy/read) — đúng phạm vi §4 bước 0.

### Đường import (`import.ipc.ts` → `sandbox.ts` → `filename-fallback-importer.ts`)

| Kịch bản | Chỉ số | Baseline | Mục tiêu | Hiện tại | Đạt? |
|---|---|---|---|---|---|
| P1 | Số lượt đọc toàn bộ file (50MB) | **3** | = 1 | 3 | ❌ |
| P2 | Chặn event loop liên tục, max (50MB) | **12.9ms** | < 50ms, không khối > 100ms | 12.9ms | ✅ (xem ghi chú A2) |
| P2 | Chặn event loop liên tục, max (200MB) | **31.3ms** | < 50ms | 31.3ms | ✅ |
| P3 | Phản hồi tiến trình đầu tiên | **không có kênh progress** | < 200ms | — | ❌ |
| P4 | Wall clock 50MB | **562.6ms** | giảm ≥ 40% | 562.6ms | ❌ |
| P4 | Wall clock 200MB | **1950.5ms** | giảm ≥ 40% | 1950.5ms | ❌ |

Thành phần chi phí (50MB): `hashFile` = 53.7ms · `fsp.copyFile` = 89.7ms · đọc stream không băm = 23.7ms.
⇒ `fsp.copyFile` trên APFS **không** phải clone metadata (89.7ms cho 50MB) — nó đọc + ghi thật.

Số đo so sánh 3 chiến lược (trung vị 5 lần, đơn vị ms):

| Kích thước | current (3 lượt) | hash-then-copy (2 lượt) | **single-pass (1 lượt)** |
|---|---|---|---|
| 5MB | 717.0 | 233.9 (−67.4%) | **27.9 (−96.1%)** |
| 50MB | 562.6 | 243.9 (−56.7%) | **132.9 (−76.4%)** |
| 200MB | 1950.5 | 1732.4 (−11.2%) | **306.3 (−84.3%)** |

`single-pass` = `electron/files/copy-and-hash.ts` (mới, thuần Node, chunk 1MB).
maxBlock của single-pass: 0.8ms (5MB) / 8.0ms (50MB) / 4.3ms (200MB) — đều < 50ms.

### Đường mở sách (`open-book-content.ts`)

| Kịch bản | Chỉ số | Baseline | Mục tiêu | Sau khi sửa (đo trên bench) | Đạt? |
|---|---|---|---|---|---|
| P5 | Đỉnh RAM / kích thước file (5MB) | **2.00×** | ≤ 1.2× | 1.00× (preallocated) | ⏳ chưa áp vào production |
| P5 | Đỉnh RAM / kích thước file (50MB) | **2.00×** (100.0MB) | ≤ 1.2× | 1.00× (50.0MB) | ⏳ |
| P5 | Đỉnh RAM / kích thước file (200MB) | **2.00×** (400.2MB) | ≤ 1.2× | 1.00× (200.0MB) | ⏳ |
| — | Wall clock đọc 50MB | 9.2ms | — | 7.0ms | — |

⇒ Chẩn đoán A4 **đúng nguyên văn**: `bufferToArrayBuffer()` nhân đôi bộ nhớ, tỉ lệ đo được đúng 2.00×.

### Chỉ số chưa đo được ở vòng 1

P6, P7 (renderer/cửa sổ) và toàn bộ J1–J7 cần chạy trong Electron với sách thật — sẽ đo ở
G6 (chạy `npm run dev`, kiểm tay). Vòng 1 chỉ đo phần thuần Node đúng như §4 bước 0 yêu cầu.

---

## 2. Việc đã xong (có bằng chứng verify)

- **V1-1. Dựng bộ đo + sinh fixture** — xong. Bằng chứng: output bench dán ở §1 và §6.
- **V1-2. Xác minh lại chẩn đoán A1 bằng số đo** — xong, **đúng**: đếm được 3 lượt đọc toàn file
  (`hashFile` nguồn → `fsp.copyFile` → `hashFile` đích).
- **V1-3. Xác minh lại chẩn đoán A4 bằng số đo** — xong, **đúng**: đỉnh RAM = 2.00× kích thước file.
- **V1-4. Xác minh lại chẩn đoán A2** — **SAI một phần**, xem QĐ-1.

- **V1-5. A1 — gộp copy+hash một lượt, bỏ lần băm thứ 3** — xong.
  - `electron/files/copy-and-hash.ts` (mới): `copyFileAndHash`, chunk 1MB, có `onProgress` + `signal`.
  - `electron/files/sandbox.ts`: `copyIntoBooksSandbox` giờ trả `{destPath, sha256, fileSizeBytes}`.
  - `electron/ipc/import.ipc.ts`: thứ tự mới `copy+hash → rejectIfDuplicate → finishImportAfterCopy`;
    trùng thì xoá thư mục sandbox vừa tạo.
  - `packages/domain/ports/document-importer.ts`: thêm `PrecomputedFileDigest`,
    `DocumentImporter.import(path, digest?)` (domain vẫn thuần, không import framework).
  - `filename-fallback-importer.ts` + `epub.adapter.ts`: dùng digest tính sẵn, **không băm lại**.
  - Bằng chứng: test `buildImportResult` truyền đường dẫn **không tồn tại** + digest hợp lệ vẫn
    chạy xong ⇒ chứng minh không còn đọc file lần hai.
- **V1-6. A3 — kênh progress thật (đủ 4 chỗ)** — xong.
  - `channels.ts` (`import:progress`) → `api-types.ts` (`ImportProgressEvent`, `onProgress`)
    → `preload.ts` (chỉ chuyển payload, không lộ `ipcRenderer`/`IpcRendererEvent`)
    → `import.ipc.ts` (`createProgressReporter`, gửi qua `event.sender`, không broadcast).
  - Throttle 80ms + tối thiểu 1% tổng byte; đổi pha và sự kiện cuối luôn được phát.
  - Renderer: `bridge/import.ts` → `useLibraryImport` (lọc theo `importId`, bỏ event lần import cũ)
    → `ImportProgressDialog` (thanh xác định + `role="progressbar"`, tự lùi về vô định khi chưa biết tổng).
  - P3: phát `phase:'copy', bytesDone:0` **ngay khi dialog đóng**, trước khi chạm đĩa.
- **V1-7. A4 — bỏ bản copy thừa khi mở sách** — xong. `open-book-content.ts` dùng
  `readFileIntoArrayBuffer` (cấp phát theo `stat.size`, đọc thẳng vào). Giữ nguyên `assertPathAllowed`,
  không trả path thật ra renderer.

### Vòng 2

- **V2-1. Hạng mục B — viết lại toàn bộ luồng nhảy tới ghi chú** — code xong, test xanh.
  - `src/reader/annotationScrollMath.ts` (mới, **thuần số, không DOM**): `computeCenterScrollTarget`
    (có bù `insetTop/insetBottom`), `easeOutCubic`, `scrollAnimationDurationMs` (kẹp 220–400ms),
    `prepareLongJumpStart` (≤ 1.5 viewport), `scrollAnimationFrame`. → 19 test.
  - `src/reader/annotationScrollAnimation.ts` (mới): hoạt ảnh rAF, huỷ sạch khi có lần nhảy mới
    hoặc khi người dùng cuộn tay/bấm phím; `prefersReducedMotion()`; `interruptTargets` để bắt
    `wheel` **bên trong iframe EPUB** (sự kiện iframe không nổi bọt ra document cha). → 13 test.
  - `src/reader/annotationJump.ts` (viết lại): **bỏ hẳn** `visibility: hidden`,
    `setAnnotationJumpViewportHidden`, `waitForAnnotationLayoutSettle`, `ANNOTATION_JUMP_PAINT_DELAY_MS`,
    và alias deprecated `scrollAnnotationIntoNearestView`. Thay polling 40ms bằng
    `MutationObserver` (+ rAF làm lưới an toàn, + timeout 900ms dự phòng), tự gắn observer cho
    iframe mount muộn. Flash chạy **sau** khi hoạt ảnh dừng.
  - `useReaderAnnotations.ts`: cả 3 luồng (`jumpToHighlight`, `jumpToBookmark`,
    `jumpToTypewriterNote`) bỏ `setChromeHidden(true)` + `setJumpViewportHidden` + mọi lần chờ cứng.
    Gỡ luôn vòng "thử lại lần hai" vì việc chờ giờ đã đúng theo sự kiện.
  - `EpubRenderer.tsx`: gỡ `setJumpViewportHidden` khỏi `EpubRendererApi`.
  - **Chờ cứng đã gỡ bỏ trên mỗi lần nhảy**: 300ms (chrome) + 80ms (paint) + 80ms
    + tối đa 900ms polling (×2 vòng ở nhánh thử lại) — trước đây tốt nhất ~420ms màn trắng,
    xấu nhất ~2.3s.
- **V2-2. A5-1 xác minh bằng đọc code**: `listAll()` N+1 (chi tiết ở §0). **Chưa đo, chưa sửa.**

### Vòng 3

- **V3-1. A5-1 — đo rồi sửa N+1 của `listAll()`** — xong.
  - Bench mới `spikes/perf-library/run-library-bench.mjs` (`npm run spike:perf:library`), dùng
    **`node:sqlite`** dựng sẵn trong Node 24 vì `better-sqlite3` build theo ABI Electron nên node
    thường nạp không được. Áp **nguyên 12 file migration thật** để schema đúng, và **assert hai
    chiến lược trả về dữ liệu giống hệt** trước khi đo.
  - Đo (trung vị 5 lần): 50 cuốn 2.69→0.39ms (−85%) · 200 cuốn 12.70→1.58ms (−88%) ·
    500 cuốn 18.80→3.61ms (−81%) · 1000 cuốn **38.02→7.21ms (−81%)**.
  - Sửa: `listAll()` dùng 4 truy vấn cố định + gộp trong bộ nhớ
    (`allAuthorNamesByBook` / `allGenreNamesByBook` / `allReadingSessionSummaries`).
    Giữ nguyên `authorNamesForBook` / `genreNamesForBook` / `getReadingSessionSummary` cho caller khác.
  - `allReadingSessionSummaries` **giữ đúng hành vi cũ**: bỏ qua hàng không dựng được nhãn hiển thị
    (không trả CFI thô ra Library).
- **V3-2. G8 — tài liệu** — xong.
  - `docs/software/SDS.md`: thêm **§2.6.1 "Đường ống import — một lượt đọc duy nhất"**, cập nhật
    dòng `DocumentImporter` ở bảng §2.6, thêm **5 dòng vào bảng "Quyết định đã chốt" §2.10**.
  - `docs/ke-hoach-trien-khai/03_Giai_doan_2_Import.md`: thêm §4b mô tả đổi hành vi + số đo.
  - `docs/ke-hoach-trien-khai/06_Giai_doan_5_Highlight_Note_Bookmark.md`: thêm §4b mô tả luồng
    nhảy tới ghi chú mới (trước/sau, danh sách API đã xoá).
  - `docs/ke-hoach-trien-khai/10_Checklist_nghiem_thu.md`: tick P1–P5 + A5-1 + các mục hạng mục B;
    **để trống P6/P7 và J1–J7** vì chưa đo được.
  - `docs/ke-hoach-trien-khai/11_Backlog_tu_note_san_pham.md`: thêm 6 nợ `PERF-*`.
  - Chưa có `.puml` nào bị ảnh hưởng (không đổi sơ đồ port/adapter, chỉ thêm tham số tuỳ chọn).
- **V3-3. Xác nhận môi trường headless**: `spikes/perf-library/main.cjs` (Electron thật) **treo**
  và bị kill (exit 144). Ngoài ra shell của phiên này đặt sẵn `ELECTRON_RUN_AS_NODE=1`, phải xoá
  biến đó thì `require('electron')` mới trả về API thật.
  > **Cập nhật 2026-08-16 — chẩn đoán này SAI ở phần kết luận.** Xem Vòng 8.

### Vòng 4 — C1 / G9 code review + sửa finding

Chạy `/bmad-code-review` với **3 lớp độc lập** trên diff 23 file / 1967 dòng (Blind Hunter,
Edge Case Hunter, Acceptance Auditor). Cả ba hội tụ vào cùng nhóm lỗi nặng — đó là tín hiệu tốt.

> **Bài học công cụ:** lần dựng diff đầu tiên trả về **rỗng** vì zsh **không tách từ** biến không
> đóng ngoặc (`git diff HEAD -- $TRACKED` coi cả danh sách là **một** path). Nếu không phát hiện,
> review đã chạy trên diff thiếu 20 file mà vẫn trông như thành công.

> **Lưu ý phạm vi:** diff dựng bằng `git diff HEAD` nên **có lẫn công việc dang dở từ trước phiên**
> (freehand shape, `ink-iframe-layer`, `http-url-fetcher`, các component Library…). Acceptance
> Auditor báo đó là "nhiễm phạm vi" — **misattribution**, không phải thay đổi của đợt này. Không đụng vào.

**Đã sửa (finding được ≥2 lớp xác nhận, đã kiểm chứng lại trong code trước khi sửa):**

| # | Lỗi | Sửa |
|---|---|---|
| R-1 | **Hồi quy do chính tôi gây ra**: nhánh host-document đổi `behavior:'auto'` → `'smooth'`. Cú này **không huỷ được** (J6 hỏng), không kẹp được 220–400ms (J3), không kẹp quãng dài, và `flashAnnotationElement` nháy **trong lúc** trang còn đang cuộn. | `resolveAnyScrollRoot()` luôn trả về một scroll root dùng được (document hoặc container), nên mọi host đều đi qua hoạt ảnh rAF tự viết. Toạ độ tâm cho document root lấy từ `clientHeight/2` chứ không phải `getBoundingClientRect()` (rect của documentElement là **toàn tài liệu**, dùng sẽ sai). |
| R-2 | **Nhảy sai ghi chú**: `cancelActiveAnnotationScroll()` chỉ huỷ *hoạt ảnh*, không huỷ *phép chờ mark*. Bấm A (chương phải nạp) rồi bấm B → mark A xuất hiện muộn → A huỷ hoạt ảnh của B rồi cuộn về A. | Thêm mốc `currentJumpGeneration`; kiểm `isStaleJump()` sau **mỗi** `await`. Lần cũ thấy số đã đổi thì bỏ dở, tuyệt đối không cuộn. |
| R-3 | **QĐ-5 chưa hề được cài đặt**: `insetTop`/`insetBottom` không caller production nào truyền. Mà chrome là **lớp phủ** (`ReaderTopbar` `absolute top-0 h-[4.25rem]`, `ReaderFooter` `fixed bottom-0 h-10`) → bỏ ép ẩn chrome khiến ghi chú đầu/cuối chương **nằm khuất dưới thanh**. Đây là hồi quy trực tiếp từ QĐ-5. | Thêm contract `data-reader-chrome="top" \| "bottom"` trên hai component, và `readerChromeInsets()` đo phần thật sự che (topbar lúc ẩn bị `-translate-y-full` nên `rect.bottom ≤ 0` → inset tự về 0). Truyền vào `computeCenterScrollTarget`. |
| R-4 | **Thất bại im lặng**: `focusAnnotation` trả `false` nhưng cả 3 luồng **vứt giá trị trả về**. Bản cũ có vòng thử lại thứ hai. Người dùng bấm ghi chú → không cuộn, không flash, không toast. | Kiểm giá trị trả về ở cả highlight và typewriter, hiện toast khi thất bại. |
| R-5 | Mark bị gỡ khỏi DOM giữa `nextPaint()` và lúc đo → `getBoundingClientRect()` toàn 0 → **cuộn về đầu tài liệu**. | Kiểm `el.isConnected` sau `nextPaint()`, tìm lại node trước khi đo. |
| R-6 | "Bỏ polling 40ms" **chưa đạt**: vòng rAF thực chất là polling 16.7ms, tốn hơn bản cũ và tranh CPU với chính hoạt ảnh (J4). | MutationObserver là đường chính; lưới an toàn hạ xuống `setTimeout` 120ms + **một** lần kiểm sau rAF kế tiếp. |
| R-7 | Hoạt ảnh bị người dùng huỷ giữa chừng nhưng **vẫn flash** ở nơi họ không còn nhìn. | `scrollAnnotationIntoCenterView` trả `ScrollAnimationOutcome`; `cancelled` thì không flash. |
| R-8 | **rAF chết đói** (cửa sổ ẩn/thu nhỏ) → promise không bao giờ resolve → `jumpToHighlight` treo vĩnh viễn. `waitForElementByEvent` có timeout dự phòng, hoạt ảnh thì không. | Thêm lưới `setTimeout(durationMs + 400ms)` đặt thẳng vị trí đích rồi `finish('done')`. |
| R-9 | Kéo **thanh cuộn** hoặc autoscroll chuột giữa không huỷ được hoạt ảnh (chỉ nghe `wheel`/`touchstart`/`keydown`) → tranh quyền điều khiển với người dùng. | Nghe thêm `pointerdown` / `mousedown`. |
| R-10 | **Lỗi gửi UI giết cả lần import**: `onProgress` được gọi trần trong `transform` của stream; có đua giữa `sender.isDestroyed()` và `sender.send` (renderer reload/đóng đúng khe đó) → ném → pipeline reject → xoá thư mục → import **thất bại dù dữ liệu copy hoàn toàn bình thường**. | Bọc `send` trong try/catch. |
| R-11 | **Thư mục sandbox mồ côi**: `findBySha256` ném (SQLITE_BUSY / DB khoá) **sau khi đã copy** → catch ngoài trả `copy_failed` nhưng **không dọn**. Bất nhất với mọi nhánh lỗi hậu-copy khác. | Bọc `rejectIfDuplicate` để mọi lỗi đều `removeSandboxBookDir` rồi mới ném tiếp (cả `fromFile` lẫn `fromUrl`). |
| R-12 | **Thanh tiến trình đứng im**: event `done` của lần import **cũ** tới sau khi lần mới bắt đầu sẽ **chốt ref vào id cũ trước rồi mới `return`** → mọi event của lần mới bị lọc mất. | Bỏ qua `done` **trước** khi chốt `importId`. |
| R-13 | Throttle: chú thích nói "hoặc" nhưng code là "và"; khi `bytesTotal = 0` thì mọi event không-force bị chặn **vĩnh viễn**. | Giữ sàn 80ms luôn có, điều kiện 1% chỉ áp khi đã biết tổng. |
| R-14 | `jumpToBookmark` mất `epub?.resize()` — comment bị xoá nói rõ nó chống "epubjs kéo view về đầu section". Bookmark không có mark nên **không có** `focusAnnotation` làm lưới an toàn. | Khôi phục `epub?.resize()`. |
| R-15 | Tên file URL mất giải mã percent-encoding → hiển thị nhảy từ `Sách hay.epub` thành `S%C3%A1ch%20hay.epub`. | `decodeURIComponent` ở main. |

**Finding đúng nhưng CHƯA sửa (ghi nợ, xem §5):** P1 = 1 lượt đọc **không đúng với EPUB** ·
nhánh trùng file phải ghi trọn file mới phát hiện · `AbortSignal` là đường ống chết ·
pha `download` không có tiến trình thật · thiếu dọn thư mục mồ côi lúc boot ·
thiếu cleanup lúc Reader unmount · A5 mới làm 1/4.

### Vòng 5 — kiểm chứng đối kháng các bản vá (G9 vòng 2)

Chạy một lớp reviewer **chỉ để kiểm chứng 15 bản vá của vòng 4**, mặc định hoài nghi.
Kết quả: **3 bản vá sai hoặc thiếu** — đây là lý do phải review lại sau khi sửa, không được
coi "đã vá" là "đã đúng".

| # | Bản vá vòng 4 | Phán quyết | Sửa lại ở vòng 5 |
|---|---|---|---|
| R-3 | Trừ chiều cao chrome khi canh tâm | **SINH LỖI MỚI** | `ReaderShell` **đã** đặt `paddingTop: readerChromeTopInset(chromeHidden)` cho khung nội dung → vùng đọc vốn đã nằm dưới topbar, trừ thêm là **đếm hai lần**. Tệ hơn: topbar `absolute top-0` có gốc là ReaderShell (dưới AppTitlebar 36px + AppMenubar ~38px) nên `rect.bottom ≈ 74` **cả khi ẩn lẫn khi hiện** → công thức cũ luôn ra 68, ngược hẳn ý định. **Sửa:** `readerChromeInsets(doc, rootRect)` đo **phần giao thật** giữa chrome và vùng cuộn — tự đúng ở mọi layout, không giả định thanh nằm đâu. Kết quả đúng: topbar → 0, footer → 40. |
| R-4 | Toast khi `focusAnnotation` trả `false` | **SINH LỖI MỚI** | `false` mang **ba** nghĩa; hai trong đó không phải lỗi. Chỉ cần lăn chuột giữa hoạt ảnh, hoặc bấm hai ghi chú liên tiếp, là hiện "Could not jump to…" — vừa dối vừa **vi phạm NFR-02** (chen ngang vùng đang đọc). **Sửa:** thêm kiểu `AnnotationFocusOutcome = 'focused' \| 'not-found' \| 'interrupted'`; chỉ toast khi `'not-found'`. |
| R-2 | Mốc `currentJumpGeneration` | **CHƯA ĐỦ** | Mốc tăng **quá muộn** (bên trong `focusAnnotation`, tức sau `await goToLocation`). Bấm A rồi bấm B: B còn kẹt ở `goToLocation` nên mốc chưa đổi → A vẫn tưởng mình hiệu lực và cuộn về A. **Sửa:** export `beginAnnotationJump()`, gọi **ngay đầu** cả 3 hàm `jumpToX`. |
| R-14 | Khôi phục `epub?.resize()` trong `jumpToBookmark` | **SAI — đã gỡ bỏ** | Kích thước host không đổi nữa (đã bỏ ẩn chrome) nên `DefaultViewManager.resize` early-return ⇒ no-op. Khi kích thước *có* đổi thì **có hại**: `onResized` gọi `display(this.location.start.cfi)` với `this.location` **cũ** (`reportLocation` cập nhật sau, trong rAF) → kéo view ngược về chỗ trước khi nhảy, huỷ luôn cú nhảy bookmark. |
| R-1, R-5…R-13, R-15 | | **ĐÚNG** | R-1 xác nhận nhánh `scrollIntoView` giờ không thể vào được; R-11 xác nhận không dọn hai lần (`fsp.rm(force:true)` idempotent); R-8 xác nhận không double-resolve. |

**Test đã sửa lại:** `annotationJumpChrome.test.ts` vòng 4 dựng fake doc đặt topbar ở `y=0`, tức
**khoá lại đúng giả định sai** — test xanh nhưng bảo vệ nhầm. Vòng 5 viết lại theo toạ độ thật
(ReaderShell nằm dưới titlebar+menubar) và kiểm đúng ngữ nghĩa "phần giao".

**Còn hở, chưa sửa (ghi nợ):** hệ toạ độ lệch khi scroll root rơi về `scrollingElement` của iframe
EPUB (`elementCenterY` đã cộng offset iframe còn `rootCenterY` thì chưa) · zoom `scale()` phá phép
canh tâm vì rect đã nhân `z` còn `scrollTop` thì chưa (**lỗi có sẵn từ trước**, không do đợt này) ·
`keydown` auto-repeat / quán tính trackpad huỷ hoạt ảnh sớm.

### Vòng 6 — vá nốt chỗ hở + tự rà G7

- **Lệch hệ toạ độ khi scroll root nằm trong iframe** (đã sửa): `elementCenterY` lấy từ
  `topLevelRect()` (đã cộng offset iframe) trong khi `rootCenterY` lại ở hệ toạ độ iframe → lệch
  đúng bằng `frameElement.top` (~140px). Nay chọn rect theo `scrollRoot.ownerDocument === el.ownerDocument`:
  cùng document thì dùng rect cục bộ, khác document mới cộng offset.
- **Inset chrome khi scroller nằm trong iframe** (đã sửa): chrome ở document chủ, vùng cuộn trong
  iframe — hai hệ toạ độ khác nhau, tính giao sẽ ra số vô nghĩa. Nay **bỏ qua inset** trong ca đó
  thay vì đoán bừa.
- **Key auto-repeat / phím bổ trợ huỷ oan hoạt ảnh** (đã sửa): nhảy bằng cách giữ Enter trên hàng
  sidebar sinh key-repeat; Shift/Ctrl/Alt/Meta không cuộn đi đâu cả. Nay lọc `event.repeat` và 4
  phím bổ trợ. **Bỏ luôn `once: true`** — một keydown bị lọc vẫn tiêu mất listener, khiến lần bấm
  thật sau đó không huỷ được nữa; `cleanup()` đã gỡ hết nên không rò rỉ. +3 test.
- **Zoom `scale()` phá phép canh tâm**: rect đã nhân `z` còn `scrollTop`/`scrollHeight` thì chưa.
  **Lỗi có sẵn từ trước đợt này**, không sửa trong phạm vi này → nợ `PERF-ZOOMCENTER1`.

**G7 — tự rà từng ràng buộc §2, có bằng chứng lệnh:**

| Ràng buộc §2 | Kết quả |
|---|---|
| `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true` | ✅ `main.ts:174-176` nguyên vẹn |
| Không expose `ipcRenderer` thô | ✅ chỉ `exposeInMainWorld('api', api)`; grep `ipcRenderer,` = 0 |
| Renderer không import `fs` / `better-sqlite3` | ✅ grep rỗng |
| Main không import React | ✅ grep rỗng |
| `packages/domain` không import React/Electron/SQLite/epubjs | ✅ grep rỗng |
| Không dùng `any` ở code mới | ✅ grep rỗng trên 4 file mới |
| Không thêm/sửa migration | ✅ `git status` thư mục migrations rỗng |
| Không trả path filesystem thật ra renderer | ✅ `fileName` chỉ là `path.basename`; `openBookContent` vẫn qua `assertPathAllowed` |
| BR-01/BR-02 file gốc READ-ONLY | ✅ `copyFileAndHash` chỉ đọc nguồn; có test kiểm `mtime`/`size` không đổi |
| Quy tắc 4 chỗ khi thêm IPC | ✅ `channels.ts` → `api-types.ts` → `preload.ts` → `import.ipc.ts` |
| Không mở rộng G7/G8, không build PDF renderer | ✅ |
| Không commit/push/tạo branch | ✅ toàn bộ để ở working tree |

### Vòng 6b — C2 rà hiệu năng Reader (phân tích tĩnh) + G5

**G5 PASS đầy đủ**: `npm run build` exit 0 — `tsc` → `vite build` → `@electron/rebuild`
(better-sqlite3 cho electron 39.8.10 arm64) → đóng gói darwin-arm64 → ký
(`Developer ID Application`) → xuất DMG + blockmap. Artifact nằm ở `release/`, đã được
`.gitignore` của app bỏ qua (dòng 14) nên không rác repo.

**C2 — kết quả rà tĩnh 5 file nóng (đo/kiểm trước, không sửa theo cảm tính):**

| Nghi vấn | Kết luận |
|---|---|
| `dom-css-overlay.ts` gắn `click` capture cho từng iframe document, **không hề gỡ** | **Không phải rò rỉ.** Listener chết cùng document của iframe; và `addEventListener` với cùng bộ ba (type, callback, capture) bị DOM **khử trùng lặp**, nên `attachToRendition()` reset `hitTestBound` cũng không gây gắn chồng. Ghi nhận là thiếu `destroy()` — điểm chưa chắc chắn về lâu dài, không phải lỗi hiện tại. |
| `EpubRenderer.tsx` có `addEventListener('abort')` không thấy remove | **Không phải rò rỉ.** Dùng `{once:true}` trên `AbortSignal` do chính effect sở hữu và `ac.abort()` trong cleanup — đúng mẫu chuẩn. |
| Layout thrashing trong `dom-css-overlay.ts:375-409` | **Không phải thrashing.** `bodyRect` được đọc **một lần** trước vòng lặp trong; vòng trong chỉ ghi lên element vừa `createElement` (chưa gắn vào DOM). Code đã viết đúng sẵn. |
| Layout thrashing trong `flashAnnotationElement` | **LÀ THẬT — đã sửa.** Ép reflow (`offsetWidth`) **bên trong vòng lặp**: một highlight trải 20 dòng được vẽ thành 20 rect ⇒ **20 lần tính lại layout đồng bộ**, đúng lúc cú nhảy vừa dừng — nguồn rớt khung hình trực tiếp (J4). Nay gỡ class hết → ép reflow **một lần** → gắn lại hết. |
| Đếm re-render thừa, số frame rớt thật | **Chưa đo được** — cần app chạy trong Electron → nợ `PERF-J1J7`. |

### Vòng 7 — C5 UI/UX

| Kiểm | Kết quả |
|---|---|
| Tương phản 3 preset đọc | ✅ đo bằng `npm run spike:theme:contrast`: night **12.02:1** · sepia **12.23:1** · paper **9.90:1** — đều vượt AAA (7:1) |
| NFR-02 — toast có chen ngang vùng đọc không? | ✅ không. Toast Reader là dải `fixed top-6` giữa mép trên, `pointer-events-none`, `z-[999]` — nằm ngoài cột đọc và không chặn thao tác. Cơ chế này **có sẵn từ trước** (nhánh `catch` của các hàm jump đã dùng). Thay đổi của tôi thêm một đường phát, rồi vòng 5 **thu hẹp lại** chỉ còn `'not-found'` — tức số toast **ít hơn** bản vòng 4. |
| Đối chiếu mockup `import.html` | ✅ **Mockup vốn đã đặc tả thanh xác định**: `.progress-bar-fill { width: 0%; transition: width }` + id `progressBarFill`. Nghĩa là thanh **vô định** trước đây mới là chỗ lệch mockup; thay đổi của đợt này kéo code **về đúng** nguồn UI đã chốt. |
| Lệch mockup còn lại | Chỉ một chi tiết: transition `0.3s` → `0.15s`. Đã **cập nhật mockup kèm lý do** (main phát progress mỗi ~80ms nên 300ms không kịp ổn định, thanh sẽ luôn trễ so với thật). |
| Trạng thái loading/empty/error của luồng import | ✅ đủ: `copy → dedup → metadata → persist` có nhãn riêng; lỗi có `errorCode` + message; huỷ dialog chọn file thì im lặng (đúng ý định cũ). |

## 3. Việc đang làm dở

- **A5 chưa làm**: rà `sqlite-library-store` (N+1 / thiếu index), `cover-protocol` (decode đồng bộ),
  `backfill-library-metadata` (chạy lúc boot), splash boot tuần tự. **Phải đo trước khi sửa.**
- Hạng mục **B** (cuộn tới ghi chú) chưa bắt đầu — cần `/bmad-agent-ux-designer` cho quyết định
  ẩn chrome trước/sau khi nhảy (§6 cuối).
- Hạng mục **C** (C1–C6) chưa bắt đầu.
- **G1 chưa đủ**: P6, P7, J1–J7 phải đo trong Electron (`npm run dev`) — chưa chạy.
- Tài liệu (G8) chưa cập nhật: `docs/ke-hoach-trien-khai/03_Giai_doan_2_Import.md`, `docs/software/SDS.md`,
  `10_Checklist_nghiem_thu.md`, `11_Backlog_tu_note_san_pham.md`.

## 4. Quyết định đã chốt

| QĐ | Vấn đề | Chuyên gia | Phương án chọn | Lý do |
|---|---|---|---|---|
| QĐ-1 | A2 nói "băm chặn main → cửa sổ giật", có nên đưa hash sang `worker_threads`/`utilityProcess` không? | `bmad-agent-architect` (Winston) | **Không** đưa sang worker | Số đo bác bỏ tiền đề: `hash.update` theo chunk chỉ chặn tối đa **12.9ms** ở 50MB và **31.3ms** ở 200MB — đã dưới ngưỡng P2 (<50ms) trước khi sửa. Thêm worker = thêm biên tiến trình phải quản lý vòng đời/lỗi/huỷ, không mua được gì. Nghi phạm chặn main thật sự là `better-sqlite3` (đồng bộ) → để C2 đo. |
| QĐ-2 | Gộp copy+hash một lượt, hay giữ `fsp.copyFile` và chỉ bỏ lần băm thứ 3? | `bmad-agent-architect` (Winston) | **single-pass** `copyFileAndHash`, chunk 1MB | Chỉ single-pass mới đạt P1 = 1 lượt đọc. Đồng thời nhanh nhất: −76.4% (50MB), −84.3% (200MB) so với −56.7%/−11.2% của phương án 2 lượt. Đánh đổi: sha256 chỉ biết sau khi đã ghi bản sao → thứ tự mới `copy+hash → findBySha256 → trùng thì xoá thư mục sandbox`. Vẫn đúng BR-03 vì chưa ghi gì vào DB. |
| QĐ-3 | A3: kênh progress đẩy event, hay renderer polling? | `bmad-agent-architect` (Winston) | **Push `import:progress` qua `event.sender`** (không broadcast, không polling) | Đúng idiom Electron + quy tắc 4 chỗ; scope đúng cửa sổ khởi tạo import. Bắt buộc kèm: **throttle ≥80ms hoặc ≥1%** để không ngập IPC, và **`importId`** trong payload để event cũ không cập nhật nhầm UI. Preload expose `onImportProgress(listener): () => void`, không lộ `ipcRenderer`. |
| QĐ-4 | A4: cấp phát sẵn `ArrayBuffer` hay chuyển sang custom protocol streaming? | `bmad-agent-architect` (Winston) | **Cấp phát sẵn theo `stat.size`, đọc thẳng vào** | Đo được 2.00× → 1.00×, gọn trong một hàm, không đổi API, không đụng bảo mật. Giữ đúng *ý định an toàn* của `bufferToArrayBuffer` (tránh lộ dữ liệu hàng xóm trong Buffer pool) vì `new ArrayBuffer(n)` không dùng pool. Custom protocol là đích đến lâu dài nhưng kéo theo đổi đường mở sách của EpubRenderer → đo P6 trong Electron trước. Ghi backlog. |
| QĐ-5 | B: có nên ẩn chrome trước khi nhảy tới ghi chú không? | `bmad-agent-ux-designer` (Sally) | **Bỏ hẳn `setChromeHidden(true)` khỏi luồng nhảy** | `chromeHidden` khởi tạo `true` (`useReaderChromeUi.ts:63`) nên đa số lần gọi **không đổi gì**, nhưng vẫn trả đủ 300ms chờ transition. Chrome hiện/ẩn là trạng thái người dùng tự chọn, ép ẩn là tác dụng phụ không ai yêu cầu. Thay bằng canh tâm theo vùng đọc đang thấy (`insetTop/insetBottom`) → không có gì để chờ. |
| QĐ-6 | B: bỏ che viewport hẳn, hay thay bằng cross-fade ≤120ms? | `bmad-agent-ux-designer` (Sally) | **Không che, cũng không cross-fade** | Cross-fade 120ms vẫn là 120ms không đọc được chữ. Lý do thật khiến bản cũ phải che là cú "nháy về đầu chương" sau `goToLocation(cfi)`; xử lý đúng là **đừng để nó kịp xuất hiện**: land xong thì đặt ngay tới cách đích ≤1.5 viewport rồi animate đoạn cuối. Vừa đạt J2 (0ms blank) vừa giải yêu cầu "đừng bay qua hàng chục màn hình" của §6. |
| QĐ-7 | B: thời lượng + easing của hoạt ảnh cuộn | `bmad-agent-ux-designer` (Sally) | **220–400ms theo quãng đường, ease-out cubic** | Ease-out chậm dần ở cuối, kéo mắt vào đích. Dịch < 8px thì đặt thẳng — đó là chỉnh khung, không phải chuyển động, nên không áp ngân sách J3. |
| QĐ-8 | B: xử lý `prefers-reduced-motion: reduce` | `bmad-agent-ux-designer` (Sally) | **Đặt vị trí tức thì, không hoạt ảnh** | Người bật cờ này thường vì chuyển động gây chóng mặt; với họ "mượt" nghĩa là *không chuyển động*, và flash ở đích thành tín hiệu định vị chính. `src/` trước đó **chưa có chỗ nào** đọc media query này. |

## 5. Việc bị chặn / nợ

| # | Nội dung | Trạng thái |
|---|---|---|
| N-1 | **Thư mục sandbox mồ côi**: thứ tự mới ghi bản sao trước khi kiểm dedup, nên crash giữa chừng để lại `books/{uuid}` không có hàng DB. Cần quét dọn lúc boot. | Chưa ghi vào `11_Backlog` — **phải làm ở vòng 2** |
| N-2 | **Custom protocol cho nội dung sách** thay cho một cú IPC lớn (mẫu `cover-protocol.ts`). Chỉ làm nếu đo P6 trong Electron cho thấy structured-clone gây rớt frame. | Chưa ghi vào `11_Backlog` — **phải làm ở vòng 2** |
| N-3 | `vitest.config.ts` đã mở rộng `include` sang 3 thư mục thuần Node của desktop app (`electron/files`, `electron/adapters`, `src/reader`). Đây là **đổi chính sách test** so với ghi chú cũ trong `project-context.md` — cần nêu trong tài liệu G8. | Chưa cập nhật tài liệu |
| N-4 | `http-url-fetcher` chưa báo tiến trình tải theo byte → pha `download` hiện chỉ có một sự kiện bắt đầu (`bytesTotal = 0`, thanh vô định). | ✅ đã ghi `PERF-URLPROG1` |
| **N-5** | **C3 (tách file > 1000 dòng) — DỪNG TRƯỚC, không làm.** §7/C3 yêu cầu "giữ nguyên hành vi, **có test bọc trước khi tách**". 5/6 file vượt ngưỡng là React/DOM (`EpubRenderer.tsx` 2762, `useReaderAnnotations.ts` 1562, `openEpubjs.ts` 1544, `NotesListPanel.tsx` 1171, `ReadingCanvas.tsx` 1100). Viết test bọc cho chúng cần **`jsdom` + `@testing-library`** — đã kiểm: **cả hai đều chưa cài**. Cài thêm phụ thuộc ngoài dự kiến chạm **§10(c)** → dừng trước hành động đó. Tách mà không có test bọc thì vi phạm chính yêu cầu của C3. | ✅ đã ghi `PERF-SPLITFILES1` |
| **N-6** | **C4 (rà rò rỉ bộ nhớ: mở/đóng sách 20 lần, kiểm heap)** — bị chặn: cần app chạy trong Electron. Phần rà **tĩnh** đã làm ở vòng 6b (không tìm thấy rò rỉ listener/observer/timer thật). | gộp vào `PERF-J1J7` |

## 6. Log verify lần cuối

### Vòng 5 — sau khi bổ sung test khoá hồi quy (00:58)

```
$ cd source && npx vitest run
 ✓ packages/domain/models/document-format.test.ts (6 tests)
 ✓ packages/domain/models/location.test.ts (14 tests)
 ✓ packages/shared/models/freehand-persistence.test.ts (19 tests)
 ✓ apps/reading-book-desktop/src/reader/annotationJumpChrome.test.ts (8 tests)      ← mới
 ✓ apps/reading-book-desktop/src/reader/annotationScrollMath.test.ts (19 tests)
 ✓ apps/reading-book-desktop/src/reader/annotationScrollAnimation.test.ts (16 tests) ← +3
 ✓ apps/reading-book-desktop/electron/adapters/filename-fallback-importer.test.ts (4 tests)
 ✓ apps/reading-book-desktop/electron/files/copy-and-hash.test.ts (6 tests)
 Test Files  8 passed (8)
      Tests  92 passed (92)                                        → G4 PASS

$ cd source/apps/reading-book-desktop && npx tsc --noEmit
TSC OK                                                             → G2 PASS
$ npm run lint
(không lỗi/cảnh báo)                                               → G3 PASS
$ npx vite build
✓ built in 321ms / 48ms / 8ms                    → G5 một phần (chưa electron-builder)
```

### Vòng 3 — sau khi sửa N+1 + cập nhật tài liệu (00:30)

```
$ cd source/apps/reading-book-desktop && npx tsc --noEmit
TSC OK                                                             → G2 PASS

$ npm run lint
(không có dòng lỗi/cảnh báo nào)                                   → G3 PASS

$ cd source && npx vitest run
 Test Files  7 passed (7)
      Tests  81 passed (81)                                        → G4 PASS

$ npm run spike:perf:library -- --books=50,200,500,1000 --runs=5
node v24.16.0 (node:sqlite) | Apple M1 Pro | runs=5
── 50 cuốn   n+1 = 2.69ms  (151 truy vấn)  | batched = 0.39ms  → nhanh hơn 85.4%
── 200 cuốn  n+1 = 12.70ms (601 truy vấn)  | batched = 1.58ms  → nhanh hơn 87.6%
── 500 cuốn  n+1 = 18.80ms (1501 truy vấn) | batched = 3.61ms  → nhanh hơn 80.8%
── 1000 cuốn n+1 = 38.02ms (3001 truy vấn) | batched = 7.21ms  → nhanh hơn 81.0%
```

### Vòng 2 — sau khi viết lại hạng mục B (00:08)

```
$ cd source/apps/reading-book-desktop && npx tsc --noEmit
(không có dòng lỗi nào)                                            → G2 PASS

$ cd source/apps/reading-book-desktop && npm run lint
(không có dòng lỗi/cảnh báo nào)                                   → G3 PASS

$ cd source && npx vitest run
 ✓ packages/domain/models/document-format.test.ts (6 tests)
 ✓ packages/domain/models/location.test.ts (14 tests)
 ✓ packages/shared/models/freehand-persistence.test.ts (19 tests)
 ✓ apps/reading-book-desktop/src/reader/annotationScrollMath.test.ts (19 tests)
 ✓ apps/reading-book-desktop/src/reader/annotationScrollAnimation.test.ts (13 tests)
 ✓ apps/reading-book-desktop/electron/files/copy-and-hash.test.ts (6 tests)
 ✓ apps/reading-book-desktop/electron/adapters/filename-fallback-importer.test.ts (4 tests)
 Test Files  7 passed (7)
      Tests  81 passed (81)                                        → G4 PASS

$ cd source/apps/reading-book-desktop && npx vite build
✓ built in 754ms      (renderer)
✓ built in 54ms       (dist-electron/main.js  327.75 kB)
✓ built in 9ms        (dist-electron/preload.mjs 2.31 kB)
                                → G5 một phần (chưa chạy electron-builder đóng gói)
```

### Vòng 1 — sau khi nối A1 + A3 + A4 vào production (23:56)

```
$ cd source/apps/reading-book-desktop && npx tsc --noEmit
(không có dòng lỗi nào)                                            → G2 PASS

$ cd source/apps/reading-book-desktop && npm run lint
> eslint . --ext ts,tsx --report-unused-disable-directives --max-warnings 0
(không có dòng lỗi/cảnh báo nào)                                   → G3 PASS

$ cd source && npm run typecheck:packages
> tsc -p packages/domain/tsconfig.json && tsc -p packages/shared/tsconfig.json && tsc -p packages/config/tsconfig.json
(không có dòng lỗi nào)

$ cd source && npx vitest run
 ✓ packages/domain/models/location.test.ts (14 tests)
 ✓ packages/domain/models/document-format.test.ts (6 tests)
 ✓ packages/shared/models/freehand-persistence.test.ts (19 tests)
 ✓ apps/reading-book-desktop/electron/files/copy-and-hash.test.ts (6 tests)
 ✓ apps/reading-book-desktop/electron/adapters/filename-fallback-importer.test.ts (4 tests)
 Test Files  5 passed (5)
      Tests  49 passed (49)                                        → G4 PASS
```

Bước TDD đã ghi nhận đúng chu trình đỏ → xanh: trước khi sửa `buildImportResult`,
2 test digest-tính-sẵn **fail** với `ENOENT ... hashFile ... file-hash.ts:12` (bằng chứng hàm
còn đọc lại file); sau khi sửa thì xanh.

### Vòng 1 — số đo baseline

```
$ /opt/homebrew/bin/node --experimental-strip-types spikes/perf-import/run-import-bench.mjs --sizes=5,50,200 --runs=5
node v24.16.0 | Apple M1 Pro | runs=5 (bỏ 1 lần khởi động)

── 5MB (5242622 bytes) ──
  current         wall=717.0ms reads=3 writes=1 maxBlock=45.1ms p95=22.1ms >50ms=0 >100ms=0
  hash-then-copy  wall=233.9ms reads=2 writes=1 maxBlock=23.8ms p95=16.2ms >50ms=0 >100ms=0
  single-pass     wall=27.9ms  reads=1 writes=1 maxBlock=0.8ms  p95=0.8ms  >50ms=0 >100ms=0

── 50MB (52428544 bytes) ──
  current         wall=562.6ms reads=3 writes=1 maxBlock=12.9ms p95=5.7ms >50ms=0 >100ms=0
  hash-then-copy  wall=243.9ms reads=2 writes=1 maxBlock=2.8ms  p95=2.4ms >50ms=0 >100ms=0
  single-pass     wall=132.9ms reads=1 writes=1 maxBlock=8.0ms  p95=5.4ms >50ms=0 >100ms=0

── 200MB (209714946 bytes) ──
  current         wall=1950.5ms reads=3 writes=1 maxBlock=31.3ms p95=5.2ms >50ms=0 >100ms=0
  hash-then-copy  wall=1732.4ms reads=2 writes=1 maxBlock=31.6ms p95=7.1ms >50ms=0 >100ms=0
  single-pass     wall=306.3ms  reads=1 writes=1 maxBlock=4.3ms  p95=4.1ms >50ms=0 >100ms=0
```

```
$ /opt/homebrew/bin/node --expose-gc spikes/perf-import/run-open-bench.mjs --sizes=5,50,200 --runs=3
── 5MB   readFile+copy peak=10.0MB (2.00×)  | preallocated peak=5.0MB   (1.00×)
── 50MB  readFile+copy peak=100.0MB (2.00×) | preallocated peak=50.0MB  (1.00×)
── 200MB readFile+copy peak=400.2MB (2.00×) | preallocated peak=200.0MB (1.00×)
```

```
$ /opt/homebrew/bin/node spikes/perf-import/make-fixtures.mjs
5MB   → /var/folders/.../T/reading-book-perf-fixtures/perf-sample-5mb.pdf   (5242622 bytes)
50MB  → /var/folders/.../T/reading-book-perf-fixtures/perf-sample-50mb.pdf  (52428544 bytes)
200MB → /var/folders/.../T/reading-book-perf-fixtures/perf-sample-200mb.pdf (209714946 bytes)
```

---

## Vòng 8 — gỡ nút thắt `ELECTRON_RUN_AS_NODE=1` (2026-08-16)

### Truy nguồn biến

Biến **không** nằm trong file rc nào của máy:

```
$ grep -rn "ELECTRON_RUN_AS_NODE" ~/.zshrc ~/.zprofile ~/.zshenv ~/.zlogin ~/.profile ~/.bashrc ~/.bash_profile
(không có kết quả — exit 2)

$ # lần theo cây tiến trình từ shell của phiên làm việc
35753 /bin/zsh
  ← 41136 .vscode/extensions/anthropic.claude-code-.../native-binary/claude
    ← 43145 Visual Studio Code.app/.../Code Helper (Plugin)
      ← 30224 Visual Studio Code.app/Contents/MacOS/Code
```

VS Code là app Electron; **extension host** (`Code Helper (Plugin)`) đặt `ELECTRON_RUN_AS_NODE=1`
cho mọi tiến trình con. Mọi shell mà Claude Code spawn đều thừa hưởng. Không sửa được bằng
`.zshrc` → phải khử ở phía repo.

### Chẩn đoán V3-3 sai chỗ nào

Ghi chép Vòng 3 kết luận "bench Electron treo ở môi trường headless". Đo lại thì **ABI vẫn tốt**,
chỉ có API là không:

```
$ node_modules/electron/dist/Electron.app/Contents/MacOS/Electron -e "…"
type= undefined
electron= 39.8.10 node= 22.22.1 modules= 140
better-sqlite3 OK -> {"x":2}

$ Electron -e "const e=require('electron'); console.log(typeof e, typeof e.app)"
typeof = string | app = undefined
```

Tức là dưới `ELECTRON_RUN_AS_NODE=1`, binary Electron **giữ nguyên ABI 140** nên `better-sqlite3`
nạp bình thường; thứ mất đi chỉ là module `electron` (trả về chuỗi đường dẫn thay vì object).
Bench treo **không phải** vì headless — mà vì nó được viết như một Electron *main process*
(`app.whenReady()`), đòi GUI cho một việc chỉ đụng SQLite.

### Đã sửa

| Chỗ | Việc |
|---|---|
| `spikes/perf-library/main.cjs` → `electron-bench.cjs` | Bỏ `require('electron')` và `app.disableHardwareAcceleration/whenReady/exit`; gọi thẳng `main()`. |
| `spikes/perf-library/run-electron-bench.mjs` (mới) | Launcher spawn binary Electron với `env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' }` — chốt biến trong code, không phụ thuộc shell. |
| `package.json` | Thêm `spike:perf:library:electron`. |
| `vite.config.ts` | `delete process.env.ELECTRON_RUN_AS_NODE` ở đầu file. |

Lý do dòng trong `vite.config.ts` là **bắt buộc**: `vite-plugin-electron` spawn không truyền `env`.

```
$ grep -n "spawn" node_modules/vite-plugin-electron/dist/index.mjs
222:  process.electronApp = spawn(electronPath, argv, { stdio: "inherit", ...options });
```

Con kế thừa env của Vite → dev server chạy từ VS Code sẽ khởi động Electron ở chế độ node và
**không mở cửa sổ nào**. Xoá ở tiến trình Vite là điểm sớm nhất repo kiểm soát được.

### Kiểm chứng

Mô phỏng đúng lời gọi của plugin (`spawn(bin, [entry], { stdio: 'inherit' })`), tiến trình con in
`process.type`:

```
######## TRUOC KHI FIX ########
[CHA] ELECTRON_RUN_AS_NODE luc vao = "1"
  Error: Cannot find module 'electron'   ← chạy như node thuần
  Node.js v22.22.1
[CHA] con thoat code=1

######## SAU KHI FIX ########
[CHA] ELECTRON_RUN_AS_NODE luc vao = "1"
[CHA] sau khi delete            = undefined
  [CON] typeof require("electron") = object
  [CON] process.type = browser
  [CON] typeof app   = object
  [CON] => app.whenReady() OK: day la main process that, mo duoc BrowserWindow
[CHA] con thoat code=0
```

Bench Electron nay chạy được headless — đóng nợ **PERF-ELECTRONBENCH1**, và lần đầu xác nhận
A5-1 trên `better-sqlite3` **thật** (trước đó chỉ có số từ `node:sqlite`):

```
$ npm run spike:perf:library:electron
electron 39.8.10 | node 22.22.1 | ABI 140 | runs=5

── 50 cuốn (12 migration) ──
  n+1      = 1.51ms  (1 + 3×50 = 151 truy vấn)
  batched  = 0.22ms  (4 truy vấn cố định)
  → nhanh hơn 85.6%

── 200 cuốn (12 migration) ──
  n+1      = 5.87ms  (1 + 3×200 = 601 truy vấn)
  batched  = 0.91ms
  → nhanh hơn 84.5%

── 500 cuốn (12 migration) ──
  n+1      = 14.11ms  (1 + 3×500 = 1501 truy vấn)
  batched  = 2.37ms
  → nhanh hơn 83.2%
```

Chạy lại bản `node:sqlite` cùng lúc để đối chiếu chéo trên **đúng mốc 500 cuốn**:

| Engine | n+1 | batched | Cải thiện |
|---|---|---|---|
| `node:sqlite` | 17.33ms | 3.82ms | −77.9% |
| `better-sqlite3` (Electron ABI 140) | 14.11ms | 2.37ms | −83.2% |

Hai đường đo **độc lập** nhau và cùng bậc → kết luận A5-1 vững, không phải hiện vật của
engine thay thế.

### Cổng kiểm tra

```
$ npx tsc --noEmit          → TSC_EXIT=0
$ npm run lint              → LINT_EXIT=0
$ npx vitest run  (ở source/)
  Test Files  8 passed (8)
       Tests  95 passed (95)
```

### Còn lại

`PERF-J1J7` vẫn treo: J1–J7 và P6/P7 cần thao tác tay trong cửa sổ Reader thật. Nút thắt
môi trường đã gỡ (`npm run dev` giờ mở được cửa sổ từ VS Code), nhưng phần đo vẫn cần người ngồi
tương tác — không tự động hoá trong đợt này.
