/**
 * Độn `Map.prototype.getOrInsert*` cho pdf.js 6.
 *
 * pdf.js 6 gọi `getOrInsertComputed` (đề xuất "Map upsert", Stage-3) ngay trong đường
 * vẽ trang. Chromium 142 của Electron 39 **chưa có** method đó, nên `page.render()` ném
 * `TypeError: getOrInsertComputed is not a function` ở **mọi** trang: tài liệu vẫn mở
 * được, vẫn đếm đúng số trang, nhưng canvas trắng trơn và lớp text không dựng.
 *
 * Bản `pdfjs-dist/legacy` **không** giải quyết được: nó hạ cấp cú pháp chứ không độn
 * method này (vẫn còn 21 chỗ gọi). Nên chỗ vá đúng là ở đây.
 *
 * Chỉ định nghĩa khi engine còn thiếu — Electron lên bản Chromium có sẵn API thì shim
 * tự đứng ngoài, và cả file này xoá được. Kiểm bằng `Map.prototype.getOrInsertComputed`
 * trong DevTools của app.
 *
 * Ngữ nghĩa theo đúng đề xuất: có khoá thì trả giá trị đang có, không có thì tính /
 * lấy giá trị mới, `set` rồi trả về.
 */

type UpsertMap<K, V> = {
  has(key: K): boolean
  get(key: K): V | undefined
  set(key: K, value: V): unknown
}

function getOrInsert<K, V>(this: UpsertMap<K, V>, key: K, value: V): V {
  if (this.has(key)) return this.get(key) as V
  this.set(key, value)
  return value
}

function getOrInsertComputed<K, V>(
  this: UpsertMap<K, V>,
  key: K,
  callback: (key: K) => V,
): V {
  if (this.has(key)) return this.get(key) as V
  const value = callback(key)
  this.set(key, value)
  return value
}

// `WeakMap` cũng phải có: pdf.js dùng cả hai loại cache.
for (const ctor of [Map, WeakMap] as unknown as { prototype: object }[]) {
  for (const [name, fn] of [
    ['getOrInsert', getOrInsert],
    ['getOrInsertComputed', getOrInsertComputed],
  ] as const) {
    if (name in ctor.prototype) continue
    Object.defineProperty(ctor.prototype, name, {
      value: fn,
      writable: true,
      configurable: true,
      enumerable: false,
    })
  }
}
