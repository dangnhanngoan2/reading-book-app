/**
 * Đếm số lượt "đi qua toàn bộ file" để đo chỉ số P1 (§4).
 *
 * Ghi chú kỹ thuật: KHÔNG patch `node:fs` được — module đích dùng
 * `import { createReadStream } from 'node:fs'`, ESM chốt binding lúc nạp module
 * nên gán lại `fs.createReadStream` sau đó không có tác dụng. Vì vậy bench bọc
 * tường minh từng thao tác toàn-file mà nó gọi, mỗi thao tác khai báo rõ nó
 * đọc/ghi hết file nào.
 *
 * Phân loại:
 *  - `read`      : đọc toàn bộ nội dung từ đĩa (hash stream, readFile)
 *  - `write`     : ghi toàn bộ nội dung ra đĩa
 *  - `clone`     : `fs.copyFile` trên APFS — sao chép mức metadata, không đọc
 *                  toàn bộ dữ liệu qua user space (kiểm chứng bằng thời gian đo)
 */

export function createPassCounter() {
  const ops = []

  return {
    /** Ghi nhận một thao tác toàn-file. */
    record(kind, filePath, label) {
      ops.push({ kind, filePath, label })
    },
    /** Bọc một hàm async: mỗi lần gọi ghi nhận `kinds` cho các path tương ứng. */
    wrap(fn, describe) {
      return async (...args) => {
        for (const op of describe(...args)) this.record(op.kind, op.filePath, op.label)
        return fn(...args)
      }
    },
    summary() {
      const count = (kind) => ops.filter((o) => o.kind === kind).length
      return {
        reads: count('read'),
        writes: count('write'),
        clones: count('clone'),
        ops: ops.map((o) => `${o.kind}:${o.label}`),
      }
    },
    reset() {
      ops.length = 0
    },
  }
}
