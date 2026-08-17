/**
 * Điểm vào của worker pdf.js.
 *
 * Worker chạy trong global scope RIÊNG, nên shim đặt ở luồng chính không với tới nó —
 * mà `pdf.worker.min.mjs` cũng gọi `Map.prototype.getOrInsertComputed`. Bọc thêm một
 * lớp entry để độn trước, rồi mới nạp worker thật.
 *
 * Thứ tự import là thứ tự nạp module, nên shim chắc chắn chạy trước.
 */
import './pdfjs-map-upsert-shim'
import 'pdfjs-dist/build/pdf.worker.min.mjs'
