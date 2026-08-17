# Giai đoạn 2 — Import sách

**Mục tiêu:** Thêm tài liệu vào thư viện local từ máy hoặc URL; đọc offline sau khi import.

**Mockup:** [`import.html`](../mockups/import.html)  
**SRS:** FR-01, FR-13 · **UC-01** · **WF-02** · **BR-01, BR-03**  
**SDS:** UX-IMP (không phải SCR)

**Điều kiện vào:** G1 có Library + CTA Add.

---

## 1. Outcome

1. Từ Library → **Add file** → chọn EPUB (và các format đã bật) → sách hiện trong list.
2. **Import from URL** → dán link direct file → tải về sandbox → hiện Library.
3. File trùng SHA-256 → báo conflict, không nhân đôi.
4. Sau import: đóng overlay, toast, refresh tại chỗ — **không** đổi route sang màn Import.

## 2. Việc cần làm

| Task | Chi tiết | FR |
| :--- | :--- | :--- |
| T2.1 | UI: split button Add + menu “From device” / “From URL” | FR-01, FR-13 |
| T2.2 | Modal (desktop) / bottom sheet (mobile sau): nhập URL | FR-13 |
| T2.3 | Main: OS file picker + copy vào sandbox | FR-01 |
| T2.4 | Main: download URL (https, timeout, size limit, scheme allowlist) | FR-13 |
| T2.5 | Validate extension: epub / pdf / txt / md / docx / doc — từ chối format khác rõ ràng | FR-01 |
| T2.6 | Metadata tối thiểu (title, author nếu có, format, filename, cover nếu extract được) | FR-01 |
| T2.7 | SHA-256 dedup (**BR-03**) + dialog conflict | FR-01, FR-13 |
| T2.8 | Ghi `books` + path sandbox; optional `source_url` | FR-13 |
| T2.9 | Adapter EPUB trước (metadata); stub PDF/TXT/MD/DOCX/DOC nếu chưa render | — |
| T2.10 | Progress UI khi copy/download; dọn temp khi lỗi | FR-13 |
| T2.11 | Library refresh + toast thành công | FR-08 |

## 3. Thứ tự khuyến nghị

```text
T2.3 → T2.5 → T2.6 → T2.7 → T2.8
  → T2.1 → T2.11
  → T2.4 → T2.2 → T2.10
  → T2.9
```

Ưu tiên **From device + EPUB** chạy end-to-end trước URL.

## 4. Nghiệm thu

- [x] Import EPUB từ máy → card hiện Library
- [x] File gốc không bị sửa (copy sandbox)
- [x] Import trùng → thông báo, không 2 bản ghi
- [x] URL hợp lệ → file nằm sandbox local (đọc nội dung → **G3**); không re-download mỗi lần mở
- [x] URL lỗi / format sai → message rõ; không bản ghi rỗng
- [x] Không có UI bookstore / catalog

## 4b. Đổi hành vi — đợt tối ưu hiệu năng import (2026-08-16)

Nhật ký + số đo đầy đủ: `_bmad-output/NHATKY_toi_uu_hieu_nang.md`.
Thiết kế đã cập nhật ở [SDS §2.6](../software/SDS.md).

**Thứ tự đường import đã đổi.** Trước đây: băm file nguồn → kiểm trùng → copy sang sandbox →
**băm lại** file đích để lấy metadata ⇒ file bị đọc hết **3 lần**.
Bây giờ: **copy + băm trong một lượt đi qua dữ liệu** (`electron/files/copy-and-hash.ts`) → kiểm
trùng bằng sha256 vừa tính → nếu trùng thì **xoá thư mục sandbox vừa tạo** rồi báo trùng.

- BR-03 vẫn được tôn trọng: khi báo trùng thì **chưa có gì được ghi vào DB thư viện**.
- BR-01 vẫn được tôn trọng: chỉ đọc file nguồn, không bao giờ ghi vào nó.
- Đánh đổi đã chấp nhận: file trùng tốn thêm một lần ghi đĩa (trùng là case hiếm), và crash giữa
  chừng có thể để lại thư mục mồ côi → nợ **PERF-ORPHAN1** trong
  [11_Backlog_tu_note_san_pham.md](./11_Backlog_tu_note_san_pham.md).
- Số đo (PDF 50MB, trung vị 5 lần): 562.6ms → 132.9ms (**−76.4%**); 200MB: 1950.5ms → 306.3ms (**−84.3%**).

**Có kênh tiến trình import thật.** Thêm kênh một chiều `import:progress` (main → renderer,
gửi riêng cho cửa sổ đã gọi import, không broadcast) với payload
`{importId, phase, bytesDone, bytesTotal, fileName}`; `phase` ∈ `download | copy | dedup |
metadata | persist | done`. Throttle 80ms hoặc 1% tổng byte; đổi pha và sự kiện cuối luôn được phát.
`ImportProgressDialog` giờ hiện thanh tiến trình **xác định** theo số byte thật, tự lùi về thanh vô
định khi chưa biết tổng. Sự kiện đầu tiên phát **ngay khi dialog chọn file đóng lại**, trước khi
chạm đĩa. Vẫn đúng NFR-02: dialog chỉ ở màn Library, không chen vào vùng đang đọc.

**Sửa sau khi kiểm tay (2026-08-16).** Hai điểm lộ ra khi chạy thật:

1. *Overlay bật trước hộp chọn file.* `handleFromDevice` gọi `beginImport()` rồi mới `await
   client.fromFile()`, mà chính main mới là bên mở hộp chọn file — nên người dùng phải nhìn thanh
   tiến trình **vô định** chạy suốt lúc duyệt thư mục, và nó vẫn chạy cả khi họ bấm huỷ. Mockup
   [`import.html`](../mockups/import.html) vốn đã đúng (chỉ mở overlay **sau khi** chọn xong file)
   — code lệch khỏi mockup. Sửa: `beginImport(..., { deferUntilFirstEvent: true })` chỉ đánh dấu
   đang import, để sự kiện progress đầu tiên dựng overlay. Nền tảng không có kênh progress
   (mobile G8) vẫn dựng ngay như cũ.
2. *Không phân biệt được xác định với vô định.* Cả hai đều là vệt accent chạy nên không biết còn
   bao lâu. Thêm số phần trăm ở đầu phải hàng trạng thái, `tabular-nums` để không giật ngang.
   Chỉ hiện khi đã biết tổng byte — pha chưa biết tổng để trống, **không** hiện `0%` (dễ hiểu
   nhầm là treo). Mockup đã cập nhật kèm lý do lệch.
3. *Hai hoạt ảnh cùng lúc.* Dialog có cả vòng xoay lẫn thanh chạy; người dùng đọc ra "hai cái
   loading" và không hiểu cái nào nói gì. **Bỏ vòng xoay**, giữ thanh — thanh chở được cả tiến độ
   thật lẫn trạng thái "đang làm, chưa biết bao lâu", còn vòng xoay không thêm thông tin nào.
   Quy tắc rút ra cho các dialog sau: mỗi thời điểm chỉ **một** chỉ báo động.

   Kéo theo: các pha sau khi copy xong (`dedup`/`metadata`/`persist`) được main báo
   `bytesDone = bytesTotal`, nếu vẫn tính phần trăm thì thanh đứng im ở 100% trong lúc máy còn
   đang làm — trước đây vòng xoay che được, giờ thì trông như treo. Nên renderer chỉ tính phần
   trăm cho hai pha có byte thật (`download`, `copy`); các pha còn lại lùi về thanh vô định để
   vẫn có chuyển động mà không hứa sai. Không đổi payload IPC, chỉ đổi cách renderer diễn giải.

Hệ quả cần biết: overlay giờ chỉ sống đúng khoảng thời gian làm việc thật, mà việc đó rất nhanh
(50MB ≈ 130ms, 200MB ≈ 306ms) nên với file nhỏ nó chỉ loé qua. Nếu thấy chớp khó chịu thì hoãn
hiện overlay ~150–200ms — chưa làm, ghi nợ **PERF-FLASH1**.

**Đọc nội dung sách bớt một bản copy.** `openBookContent` cấp phát sẵn `ArrayBuffer` theo
`stat.size` và đọc thẳng vào, thay cho `readFile` + copy sang buffer mới.
Đỉnh RAM: **2.00× → 1.00×** kích thước file. Ràng buộc bảo mật không đổi — vẫn qua
`assertPathAllowed`, vẫn không trả path thật ra renderer.

**Màn Library bớt N+1.** `SqliteLibraryStore.listAll()` dùng 4 truy vấn cố định thay cho 1 + 3N.
Đo với schema thật: 1000 cuốn 38.0ms → 7.2ms (**−81%**) — `better-sqlite3` chạy đồng bộ trên
main process nên mỗi truy vấn thừa là một lát event loop bị chặn.

## 5. Nợ kỹ thuật được chấp nhận (G2)

G2 **đạt outcome** (import máy + URL — khớp note.txt dòng 1–2). Các mục dưới **không chặn** G3.

Nguồn ý sản phẩm: [`docs/note/note.txt`](../note/note.txt) — map đầy đủ tại [11_Backlog_tu_note_san_pham.md](./11_Backlog_tu_note_san_pham.md).

| ID | Nợ (gồm ý từ note.txt) | Hiện trạng (code) | Trả ở |
| :--- | :--- | :--- | :--- |
| **G2-N1** | Metadata / cover PDF · TXT · MD · DOCX · DOC | Ngoài EPUB = filename fallback | **G6** |
| **G2-N2** | Detect chữ ký số → `is_signed` / `book_signatures` | Schema sẵn; chưa detect lúc import | **G6** |
| **G2-N3** | FTS / `book_chunks` | Bảng có; chưa fill | **G3/G6** |
| **G2-N4** | Gắn Collection lúc import | Không bắt buộc G2 | **G6** |
| **G2-N5** | **Form enrich import:** Title, mô tả ngắn, thể loại, tác giả, **ảnh bìa thủ công**, link file (note.txt) | Chỉ metadata file/filename; chưa form sau pick | **G6** polish |
| **G2-N6** | `library.deleteBook` cascade | IPC stub | **G6** FR-12 |
| **G2-N7** | **Bìa default + title** khi không có cover; UI bìa đẹp hơn (note.txt) | EPUB cover khi có; fallback mỏng | **G6** polish |

**Ngoài phạm vi G2 (ghi rõ theo note.txt):**

| Ý note.txt | Xử lý |
| :--- | :--- |
| Check bản quyền / DRM | **Ngoài sản phẩm** (SDS) |
| AI phân tích thêm field metadata lúc import | **G7** opt-in (**NOTE-AI2**); **không** auto khi import (NFR) |

**Đã đóng:** Import từ máy + URL.
