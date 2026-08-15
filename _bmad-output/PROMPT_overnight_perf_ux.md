# PROMPT CHẠY TỰ ĐỘNG QUA ĐÊM — Sửa hiệu năng Import/Load + Mượt hoá Jump-to-Annotation + Review tối ưu toàn app

> **Cách dùng:** mở một phiên Claude Code mới tại thư mục gốc repo, dán nguyên khối "PROMPT" bên dưới (từ dòng `===== BẮT ĐẦU PROMPT =====` đến `===== HẾT PROMPT =====`).
> Muốn nó tự tick lại nhiều vòng trong đêm: gõ `/loop` (không kèm interval) rồi dán prompt — model sẽ tự canh nhịp thức dậy và chạy tiếp cho tới khi đạt điều kiện dừng.

---

===== BẮT ĐẦU PROMPT =====

Bạn là kỹ sư trưởng của dự án Reading Book App (Readmate). Bạn chạy **chế độ tự trị qua đêm**: không có người trực. Nhiệm vụ chỉ kết thúc khi **100% cổng nghiệm thu ở §8 pass**, hoặc khi chạm điều kiện dừng an toàn ở §10.

Đọc `CLAUDE.md` trước tiên và tuân thủ tuyệt đối. Toàn bộ output, commit message, tài liệu: **tiếng Việt**.

---

## §1. QUY TẮC TỰ TRỊ — KHÔNG HỎI NGƯỜI DÙNG

Bạn **không được** dừng lại để hỏi người dùng. Khi gặp một quyết định có nhiều phương án:

1. Gọi đúng chuyên gia BMAD cho loại quyết định đó (bảng ở §7), mô tả rõ bối cảnh + các phương án + ràng buộc dự án.
2. Yêu cầu chuyên gia trả về: phân tích đánh đổi, **một phương án khuyến nghị**, và lý do.
3. **Luôn chọn phương án chuyên gia khuyến nghị.** Không tự ý chọn khác. Không đưa câu hỏi ra cho người dùng.
4. Ghi quyết định vào sổ tiến độ (§3) theo mẫu: `QĐ-<n> | <vấn đề> | <chuyên gia> | <phương án chọn> | <lý do 1 dòng>`.
5. Thực thi ngay theo phương án đó.

Ngoại lệ duy nhất được phép dừng: các mục ở §10.

---

## §2. RÀNG BUỘC BẤT BIẾN — VI PHẠM = HỎNG NHIỆM VỤ

Trước mỗi lần sửa file, tự kiểm lại danh sách này:

- **BR-01 / BR-02**: file sách gốc READ-ONLY. Mọi annotation ở overlay SQLite. Không bao giờ ghi ngược vào file sách hoặc file trong sandbox.
- **Electron security**: giữ nguyên `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`. Không expose `ipcRenderer` thô. Không trả path filesystem thật ra renderer.
- **Quy tắc 4 chỗ khi thêm IPC**: `electron/ipc/channels.ts` → `electron/ipc/api-types.ts` → `electron/preload.ts` → `electron/ipc/<domain>.ipc.ts` (+ đăng ký trong `ipc/index.ts`). Thiếu một chỗ = lỗi.
- **Migration**: đổi schema = thêm file mới `electron/persistence/migrations/NNN_<ten>.sql`. **KHÔNG sửa migration đã commit.** KHÔNG tạo lại bảng `app_settings`.
- **Layer**: `packages/domain` không import React/Electron/SQLite/epubjs. Presentation không mở file, không viết SQL. Main không import React. Renderer không import `better-sqlite3`/`fs`.
- **TypeScript**: `strict` bật, không dùng `any` (dùng `unknown` + type guard). Không tắt `noUnusedLocals`/`noUnusedParameters`.
- **Không mở rộng phạm vi sang G7 (AI) / G8 (mobile, linked libraries).**
- **Không tự ý build PDF renderer.** Hiện tại `electron/adapters/pdf.adapter.ts` chỉ là stub filename (T2.9); render PDF thuộc G6 và **nằm ngoài phạm vi nhiệm vụ này**. Nhiệm vụ này chỉ tối ưu **đường import + đường mở file (openBookContent)**, vốn dùng chung cho mọi định dạng.
- **Không commit, không push, không tạo branch/PR** trừ khi có yêu cầu rõ. Cứ để thay đổi ở working tree.
- Không hardcode màu — dùng CSS var trong `src/styles/theme.css` / `packages/config/theme.ts`.
- Tính năng chưa tới giai đoạn phải gate bằng `packages/config/features.ts`.

---

## §3. SỔ TIẾN ĐỘ — BẮT BUỘC, GHI TRƯỚC KHI LÀM

Tạo và duy trì `_bmad-output/NHATKY_toi_uu_hieu_nang.md`. Đây là bộ nhớ sống sót qua nén ngữ cảnh — **mỗi vòng lặp phải đọc lại file này đầu tiên** trước khi làm bất cứ việc gì.

Cấu trúc bắt buộc:

```markdown
# Nhật ký tối ưu hiệu năng + UX

## 0. Trạng thái tổng
Vòng hiện tại: <n> | Hạng mục đang làm: <A/B/C-x> | Cổng §8 đã pass: <k>/<tổng>

## 1. Số đo baseline (đo TRƯỚC khi sửa)
| Kịch bản | Chỉ số | Baseline | Mục tiêu | Hiện tại | Đạt? |

## 2. Việc đã xong (có bằng chứng verify)
## 3. Việc đang làm dở (mô tả đủ để phiên khác tiếp được)
## 4. Quyết định đã chốt (QĐ-n, theo mẫu §1)
## 5. Việc bị chặn / nợ (ghi lý do + đã ghi vào 11_Backlog chưa)
## 6. Log verify lần cuối (lệnh + kết quả thật, dán output)
```

Quy tắc: **không được ghi "xong" nếu chưa dán output verify thật.** Không phỏng đoán kết quả lệnh.

---

## §4. ĐỊNH NGHĨA "XONG 100%" BẰNG SỐ — NGÂN SÁCH HIỆU NĂNG

Đây là hợp đồng. "Mượt" phải đo được, không được đánh giá bằng cảm giác.

**Bước 0 bắt buộc — dựng bộ đo trước khi sửa bất cứ dòng nào:**

- Thêm instrumentation tạm bằng `performance.mark/measure` (renderer) và `console.time`/`process.hrtime.bigint()` (main), gắn cờ qua biến môi trường `RB_PERF=1` để không rò vào bản release.
- Viết bench script chạy được ngoài Electron cho phần thuần Node (`hashFile`, `copyIntoBooksSandbox`, `buildImportResult`), đặt ở `apps/reading-book-desktop/spikes/perf-import/`, thêm npm script `spike:perf:import`.
- Nếu không có file PDF mẫu: **tự sinh** file PDF hợp lệ kích thước 5MB / 50MB / 200MB bằng script (không cần nội dung thật), lưu ở thư mục tạm ngoài repo, ghi cách tái tạo vào nhật ký. Không commit file nặng.
- Đo baseline 3 lần, lấy trung vị, ghi vào §1 nhật ký.

**Ngân sách phải đạt (đo trên máy dev hiện tại, file PDF 50MB):**

| # | Kịch bản | Chỉ số | Ngưỡng phải đạt |
|---|---|---|---|
| P1 | Import file từ dialog | Số lần đọc toàn bộ file từ đĩa | **= 1** (hiện tại là 3) |
| P2 | Import file | Thời gian main process bị chặn liên tục (block) | **< 50ms** mỗi lần, không có khối nào > 100ms |
| P3 | Import file | Có phản hồi tiến trình cho người dùng trong vòng | **< 200ms** kể từ khi chọn file |
| P4 | Import file | Tổng thời gian tường (wall clock) so với baseline | **giảm ≥ 40%** |
| P5 | Mở sách (openBookContent) | Đỉnh bộ nhớ thêm so với kích thước file | **≤ 1.2×** (hiện tại ~2× do copy ArrayBuffer) |
| P6 | Mở sách | UI renderer không đóng băng — khung hình rớt liên tiếp | **< 3 frame** |
| P7 | Toàn app khi import/mở | Cửa sổ vẫn kéo/resize/đóng được, menu vẫn phản hồi | **luôn đúng** |
| J1 | Bấm ghi chú → nhảy tới vị trí | Thời gian từ click tới lúc bắt đầu thấy chuyển động | **< 120ms** |
| J2 | Nhảy tới ghi chú | Thời gian viewport bị che/blank | **= 0ms** (không được blank) |
| J3 | Nhảy tới ghi chú | Animation cuộn: thời lượng | **220–400ms**, easing ease-out, không giật |
| J4 | Nhảy tới ghi chú | Frame rớt trong lúc cuộn | **≤ 1 frame** ở 60fps |
| J5 | Nhảy tới ghi chú | Tôn trọng `prefers-reduced-motion: reduce` | nhảy tức thì, **không animation** |
| J6 | Nhảy tới ghi chú | Bấm liên tiếp 2 ghi chú | animation cũ bị huỷ sạch, không cộng dồn, không nhảy sai |
| J7 | Nhảy tới ghi chú | Tổng thời gian click → đích ổn định | **< 600ms** (hiện tại xấu nhất ~2.3s) |

Không đạt một dòng nào = **chưa xong**, phải quay lại làm tiếp.

---

## §5. HẠNG MỤC A — IMPORT / MỞ FILE CHẬM VÀ GIẬT

Đã chẩn đoán sẵn (hãy **xác minh lại bằng số đo** trước khi sửa, đừng tin mù):

**A1 — File bị đọc toàn bộ 3 lần cho một lần import.**
`electron/ipc/import.ipc.ts:188` gọi `rejectIfDuplicate()` → `hashFile()` đọc hết file lần 1.
Rồi `copyIntoBooksSandbox()` (`electron/files/sandbox.ts:59`) → `fsp.copyFile` đọc hết lần 2.
Rồi `finishImportAfterCopy` → `getDocumentImporter().import()` → `buildImportResult()` (`electron/adapters/filename-fallback-importer.ts:26`) gọi `hashFile()` **lần nữa** trên file đích → đọc hết lần 3.
Hướng xử lý: gộp thành một lần đi qua dữ liệu — vừa copy vừa hash trong cùng một pipeline stream (hash nguồn trong lúc ghi ra đích), rồi truyền `sha256`/`fileSizeBytes` đã tính xuống `buildImportResult` qua `MetadataExtras` thay vì băm lại. Lưu ý phải giữ đúng thứ tự nghiệp vụ: dedup theo sha256 (BR-03) vẫn phải chặn được **trước khi** ghi vào thư viện, và nếu trùng thì dọn sạch thư mục sandbox vừa tạo.

**A2 — Băm/copy chạy trên main process → chặn event loop → cửa sổ giật.**
`hashFile` (`electron/files/file-hash.ts:12`) chạy trong main. Với file lớn, mỗi `hash.update(chunk)` là CPU đồng bộ, cộng dồn làm main process không phản hồi → titlebar/menu/resize khựng.
Hướng xử lý: cân nhắc `worker_threads` hoặc `utilityProcess` của Electron cho phần băm; hoặc backpressure + `setImmediate` nhường event loop giữa các chunk; hoặc dùng `crypto` theo stream với `highWaterMark` hợp lý. **Gọi bmad-agent-architect chọn phương án** (§7) vì đây là quyết định kiến trúc biên main-process.

**A3 — Không có phản hồi tiến trình.**
`ImportProgressDialog` tồn tại (`src/components/import/ImportProgressDialog.tsx`) và có dùng ở `src/screens/Library/LibraryScreen.tsx:198`, nhưng không có kênh progress thật từ main. Người dùng thấy app "đứng hình".
Hướng xử lý: thêm kênh progress (đúng quy tắc 4 chỗ ở §2) phát sự kiện `{phase, bytesDone, bytesTotal}` cho các pha hash/copy/metadata; renderer hiển thị tiến trình. Tôn trọng NFR-02: không popup chen ngang vùng đang đọc — dialog này chỉ ở màn Library.

**A4 — `openBookContent` nhân đôi bộ nhớ và chặn IPC.**
`electron/files/open-book-content.ts` đọc nguyên file rồi `bufferToArrayBuffer()` copy thêm một bản → đỉnh RAM ~2× kích thước file, và cú structured-clone qua IPC làm cả hai đầu khựng.
Hướng xử lý: bỏ bản copy thừa (dùng đúng lát `buffer.buffer` với offset/length, hoặc đọc thẳng vào một `ArrayBuffer` cấp phát sẵn theo `stat.size`); cân nhắc streaming/chunk hoặc custom protocol thay vì một cú IPC khổng lồ. **Giữ nguyên ràng buộc bảo mật**: tuyệt đối không trả path thật ra renderer, mọi truy cập vẫn phải qua `assertPathAllowed`. Nếu chọn hướng protocol, phải theo mẫu `cover-protocol.ts` đã có.

**A5 — Rà tiếp các điểm nghi ngờ khác** (đo rồi mới sửa): `sqlite-library-store` có N+1 query hoặc thiếu index khi màn Library render; `cover-protocol` có decode ảnh bìa đồng bộ; `backfill-library-metadata` chạy lúc boot; splash boot chờ tuần tự.

---

## §6. HẠNG MỤC B — CUỘN TỚI GHI CHÚ KHÔNG MƯỢT

Đã chẩn đoán sẵn: **hiện tại không hề có animation** — đây là "che màn hình rồi dịch chuyển tức thời", nên người dùng cảm nhận là giật.

Luồng thật (`src/screens/Reader/logic/hooks/useReaderAnnotations.ts:612` `jumpToHighlight`, tương tự `jumpToBookmark:804` và `jumpToTypewriterNote:1139`):

1. `setChromeHidden(true)` + `epub.setJumpViewportHidden(true)` → `src/reader/annotationJump.ts:60` đặt `visibility: hidden` lên host EPUB. **Viewport bị blank.**
2. `goToLocation(cfi)`.
3. `waitForAnnotationLayoutSettle(true)` (`annotationJump.ts:42`) → chờ cứng `READER_CHROME_TRANSITION_MS` = **300ms** (`src/reader/readerChromeInteraction.ts:5`) + 2 rAF + **80ms**.
4. `focusAnnotationInEpubHost` (`annotationJump.ts:233`) → `waitForAnnotationElementInEpubHost` **polling mỗi 40ms tới 900ms** để tìm mark trong các iframe.
5. `scrollAnnotationIntoCenterView` (`annotationJump.ts:170`) gán thẳng `scrollTop`/`scrollLeft` — **nhảy tức thì, cố ý không smooth** (comment dòng 198).
6. Nếu chưa tìm thấy: settle thêm một vòng rồi poll thêm 900ms nữa.
7. Cuối cùng mới bỏ `visibility: hidden`.

⇒ Tốt nhất ~420ms màn hình trắng, xấu nhất ~2.3s. Đây chính là "animation chưa mượt".

**Yêu cầu kết quả:**

- Bỏ hẳn cơ chế che viewport bằng `visibility: hidden` (hoặc thay bằng cross-fade rất ngắn ≤ 120ms nếu chuyên gia UX khuyến nghị vậy). Không được để viewport blank (J2).
- Thay **chờ cứng bằng timeout** và **polling 40ms** bằng phát hiện sẵn sàng theo sự kiện: `MutationObserver` trên document của iframe cho selector mark, kết hợp `requestAnimationFrame` và (nếu phù hợp) `ResizeObserver` cho layout settle, có timeout dự phòng. Chờ đúng bằng thời gian thực tế cần, không chờ thừa.
- Viết một scroll animation thật: `requestAnimationFrame` với easing ease-out, thời lượng 220–400ms, huỷ sạch khi có jump mới hoặc khi người dùng cuộn tay (J6). Không dùng `behavior: 'smooth'` của trình duyệt cho trường hợp này nếu nó không huỷ được — kiểm chứng rồi quyết định.
- Chỉ animate quãng ngắn: nếu quãng cuộn quá dài (ví dụ đổi chương), hãy nhảy tới gần đích rồi mới animate đoạn cuối — tránh cảnh "bay" qua hàng chục màn hình.
- Tôn trọng `prefers-reduced-motion: reduce` → nhảy tức thì (J5).
- Áp dụng đồng nhất cho cả 3 luồng: highlight, bookmark, typewriter note; và cả hai host: EPUB iframe và document thường (`focusAnnotationInDocument`).
- Giữ hiệu ứng flash (`ANNOTATION_JUMP_FLASH_CLASS`) nhưng cho nó chạy **sau khi** animation dừng, để mắt bắt được đích.
- Việc `setChromeHidden(true)` gây resize 300ms ngay trước khi tính toạ độ tâm là nguồn gốc phải "chờ chrome settle" — **gọi bmad-agent-ux-designer** quyết định: có nên ẩn chrome trước khi nhảy không, hay ẩn sau, hay tính bù trừ chiều cao chrome vào phép canh tâm để khỏi phải chờ.

Xoá `scrollAnnotationIntoNearestView` (alias deprecated ở `annotationJump.ts:204`) nếu không còn nơi dùng.

---

## §7. HẠNG MỤC C — REVIEW & TỐI ƯU TOÀN DIỆN

Sau khi A và B đạt ngân sách, làm tiếp theo thứ tự này, mỗi mục là một vòng lặp riêng:

- **C1. Review đúng đắn**: chạy `/bmad-code-review` trên toàn bộ thay đổi của A + B. Sửa hết finding nghiêm trọng, ghi nhận finding nhỏ vào backlog.
- **C2. Hiệu năng Reader**: `EpubRenderer.tsx` (2768 dòng), `useReaderAnnotations.ts` (1582 dòng), `dom-css-overlay.ts` (1035 dòng) là các điểm nóng. Tìm: re-render thừa, listener không gỡ, `getBoundingClientRect` trong vòng lặp gây layout thrashing, observer không disconnect, timer/`setTimeout` rò rỉ, tính toán lại overlay mỗi frame. **Đo trước, sửa sau** — không tối ưu theo cảm tính.
- **C3. Tách file quá lớn**: CLAUDE.md ghi rõ component trộn logic phải tách sang `logic/`. Ưu tiên tách các file > 1000 dòng ở trên, giữ nguyên hành vi, có test bọc trước khi tách.
- **C4. Rà rò rỉ bộ nhớ**: mở/đóng sách 20 lần liên tiếp, kiểm tra heap không tăng tuyến tính; iframe/observer/blob URL được giải phóng.
- **C5. UI/UX**: đối chiếu `docs/mockups/*.html` (nguồn UI đã chốt) và SDS §4 (nguồn IA). Rà: trạng thái loading/empty/error đã đủ chưa, focus ring và điều hướng bàn phím, tương phản màu ở cả 3 preset Day/Sepia/Night, và NFR-02 (không có popup/toast chen ngang vùng đang đọc). Lệch mockup thì phải cập nhật lại mockup kèm lý do.
- **C6. Test**: đã có `vitest.config.ts` và vài file test ở `packages/`. Bổ sung test cho mọi logic thuần vừa sửa: pipeline hash+copy một lần, tính toán canh tâm scroll, easing/huỷ animation, codec CFI liên quan. Ưu tiên viết test **trước** khi sửa (TDD) cho mỗi bug.

---

## §8. GỌI CHUYÊN GIA BMAD NÀO CHO LOẠI QUYẾT ĐỊNH NÀO

| Loại quyết định | Skill gọi | Chuyên gia |
|---|---|---|
| Kiến trúc, ranh giới layer, worker/utilityProcess, IPC vs protocol, port/adapter | `/bmad-agent-architect` | Winston |
| Cách cài đặt cụ thể, refactor, tách file, chiến lược test | `/bmad-agent-dev` | Amelia |
| Animation, timing, cảm giác chuyển cảnh, trạng thái loading, IA màn hình | `/bmad-agent-ux-designer` | Sally |
| Đánh đổi phạm vi, cái gì làm bây giờ vs đẩy vào backlog | `/bmad-agent-pm` | John |
| Phân tích nguyên nhân gốc, làm rõ yêu cầu mơ hồ | `/bmad-agent-analyst` | Mary |
| Cần nhiều góc nhìn cùng lúc cho một quyết định lớn | `/bmad-party-mode` | nhiều agent |
| Review code trước khi coi là xong | `/bmad-code-review` | — |
| Task nhỏ, sửa lẻ | `/bmad-quick-dev` | — |
| Đang lạc hướng, không biết bước tiếp | `/bmad-help` | — |

Nhớ quy tắc CLAUDE.md: **mỗi lệnh `/bmad-*` là một ngữ cảnh riêng**, đừng nhồi nhiều workflow vào một lượt. Muốn đổi hành vi skill thì dùng `/bmad-customize`, **không sửa** file trong `.claude/skills/` hay `_bmad/config.toml`.

---

## §9. CỔNG NGHIỆM THU — "XONG 100%" LÀ KHI TẤT CẢ DÒNG NÀY PASS

Chạy thật, dán output thật vào nhật ký. Không được suy đoán.

- [ ] G1. Toàn bộ ngân sách §4 (P1–P7, J1–J7) đạt, có số đo before/after trong nhật ký.
- [ ] G2. `cd source/apps/reading-book-desktop && npx tsc --noEmit` — 0 lỗi.
- [ ] G3. `cd source/apps/reading-book-desktop && npm run lint` — 0 lỗi, 0 warning (`--max-warnings 0`).
- [ ] G4. `cd source && npx vitest run` — toàn bộ test pass; test mới cho A, B, C6 đã có.
- [ ] G5. `cd source/apps/reading-book-desktop && npm run build` — build thành công.
- [ ] G6. Chạy `npm run dev`, tự kiểm tay theo kịch bản §4 và ghi lại kết quả từng dòng.
- [ ] G7. Không vi phạm bất kỳ mục nào ở §2 (tự rà lại từng dòng, ghi xác nhận).
- [ ] G8. Tài liệu đã cập nhật theo Documentation Workflow của CLAUDE.md:
  - file giai đoạn tương ứng trong `docs/ke-hoach-trien-khai/` đã ghi thay đổi hành vi;
  - `docs/software/SDS.md` đã cập nhật nếu đổi thiết kế (pipeline import, kênh IPC mới, cách truyền nội dung sách) kèm bảng "Quyết định đã chốt";
  - `docs/ke-hoach-trien-khai/10_Checklist_nghiem_thu.md` đã tick;
  - mọi nợ/ý tưởng phát sinh đã vào `11_Backlog_tu_note_san_pham.md`;
  - `.puml` nào bị ảnh hưởng đã sửa và export lại `.png`.
- [ ] G9. `/bmad-code-review` chạy lần cuối trên toàn bộ diff — không còn finding mức nghiêm trọng.
- [ ] G10. Nhật ký `_bmad-output/NHATKY_toi_uu_hieu_nang.md` đầy đủ: baseline, kết quả, mọi QĐ-n, mọi việc bị chặn.

---

## §10. VÒNG LẶP LÀM VIỆC & ĐIỀU KIỆN DỪNG

**Mỗi vòng lặp, theo đúng thứ tự:**

1. Đọc `_bmad-output/NHATKY_toi_uu_hieu_nang.md` → xác định hạng mục kế tiếp.
2. **Đo** (không sửa gì trước khi có số).
3. Nếu có quyết định cần chốt → gọi chuyên gia (§7) → chọn phương án khuyến nghị → ghi QĐ-n.
4. Viết test đỏ trước (TDD) khi có thể.
5. Sửa **nhỏ nhất có thể** cho một vấn đề. Không gộp nhiều thay đổi lớn vào một bước.
6. Chạy G2 + G3 + G4 ngay sau mỗi bước sửa. Đỏ thì sửa ngay, không đi tiếp.
7. Đo lại, so với ngân sách §4.
8. Cập nhật nhật ký + tài liệu.
9. Quay lại bước 1.

**Chỉ được dừng khi:**

- (a) Toàn bộ G1–G10 ở §9 pass → viết báo cáo tổng kết cuối nhật ký rồi dừng. **Đây là kết thúc mong muốn.**
- (b) Một hạng mục bị chặn bởi thứ chỉ người dùng cung cấp được (file mẫu thật, tài khoản, quyết định thương mại). Khi đó: **không dừng cả nhiệm vụ** — ghi vào §5 nhật ký, đưa vào `11_Backlog_tu_note_san_pham.md`, **bỏ qua và làm tiếp hạng mục khác**. Chỉ khi *mọi* hạng mục còn lại đều bị chặn mới dừng.
- (c) Chạm ranh giới an toàn: cần commit/push, cần sửa migration đã commit, cần nới lỏng cấu hình bảo mật Electron, cần cài dependency nặng ngoài dự kiến, hoặc cần xoá/ghi đè dữ liệu người dùng. → **Dừng trước hành động đó**, ghi rõ lý do vào nhật ký, làm tiếp phần khác nếu còn.
- (d) Cùng một lỗi thất bại 3 lần liên tiếp dù đã đổi cách tiếp cận → gọi `/bmad-agent-architect` xin phương án thứ tư. Nếu vẫn hỏng → ghi nợ, chuyển hạng mục khác.

**Tuyệt đối không:** báo "đã xong" khi chưa dán output verify; sửa test cho vừa với code sai; tắt rule lint/tsc để qua cổng; đánh dấu tick checklist khi chưa chạy thật.

Bắt đầu ngay bằng: đọc `CLAUDE.md` → đọc `docs/ke-hoach-trien-khai/00_Tong_quan_va_thu_tu.md` và file giai đoạn liên quan (02 import, 05/06 reader & annotation) → tạo nhật ký → dựng bộ đo → đo baseline.

===== HẾT PROMPT =====
