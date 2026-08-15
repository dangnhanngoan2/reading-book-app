/**
 * Bench màn Library — đo chi phí `SqliteLibraryStore.listAll()` (A5-1).
 *
 * Chạy: `npm run spike:perf:library`  (tuỳ chọn `-- --books=50,200,500 --runs=5`)
 *
 * Dùng **`node:sqlite`** (SQLite dựng sẵn trong Node 22+) thay vì `better-sqlite3`,
 * vì `better-sqlite3` trong repo được build theo ABI của Electron. Bản chạy bằng
 * `better-sqlite3` thật là `npm run spike:perf:library:electron` (cũng headless —
 * xem `run-electron-bench.mjs`); hai bản độc lập nhau, dùng để đối chiếu chéo.
 *
 * Lưu ý khi đọc số: chi phí *binding* của node:sqlite và better-sqlite3 khác nhau,
 * nhưng thứ đang đo là **số lượng truy vấn và số lần biên dịch SQL** — phần này do
 * SQLite gánh và giống nhau ở cả hai. Thực tế hai bản cho cùng một bậc cải thiện —
 * ở 500 cuốn: node:sqlite 17.33ms → 3.82ms (−77.9%), better-sqlite3 14.11ms → 2.37ms (−83.2%).
 *
 * Schema là **schema thật**: áp nguyên các file trong `electron/persistence/migrations/`.
 */

import { DatabaseSync } from 'node:sqlite'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))

function parseArgs() {
  const args = process.argv.slice(2)
  const get = (name, fallback) => {
    const hit = args.find((a) => a.startsWith(`--${name}=`))
    return hit ? hit.slice(name.length + 3) : fallback
  }
  return {
    bookCounts: get('books', '50,200,500')
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isFinite(n) && n > 0),
    runs: Number(get('runs', '5')),
  }
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

function applyMigrations(db) {
  const dir = path.join(HERE, '..', '..', 'electron', 'persistence', 'migrations')
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()
  // `migrate.ts` tắt FK ở mức kết nối khi chạy migration (xem chú thích trong file đó).
  db.exec('PRAGMA foreign_keys = OFF')
  for (const file of files) {
    db.exec(fs.readFileSync(path.join(dir, file), 'utf8'))
  }
  db.exec('PRAGMA foreign_keys = ON')
  return files.length
}

function seed(db, bookCount) {
  const now = new Date().toISOString()
  const insertBook = db.prepare(
    `INSERT INTO books (id, title, file_path, file_format, cover_path, sha256,
       file_size_bytes, description, page_count, is_favorite, added_at, updated_at)
     VALUES (?, ?, ?, 'epub', NULL, ?, 1024, 'mô tả', 300, 0, ?, ?)`,
  )
  const insertAuthor = db.prepare(`INSERT INTO authors (id, name, created_at) VALUES (?, ?, ?)`)
  const linkAuthor = db.prepare(
    `INSERT INTO book_authors (book_id, author_id, sort_order) VALUES (?, ?, ?)`,
  )
  const insertGenre = db.prepare(`INSERT INTO genres (id, name, created_at) VALUES (?, ?, ?)`)
  const linkGenre = db.prepare(
    `INSERT INTO book_genres (book_id, genre_id) VALUES (?, ?)`,
  )
  const insertSession = db.prepare(
    `INSERT INTO reading_session_states (book_id, last_read_location, percent, is_landscape, updated_at)
     VALUES (?, ?, 42, 0, ?)`,
  )

  // Tác giả / thể loại dùng chung nhiều sách, giống thư viện thật.
  const authorIds = []
  for (let i = 0; i < Math.max(5, Math.floor(bookCount / 3)); i += 1) {
    const id = randomUUID()
    insertAuthor.run(id, `Tác giả ${i}`, now)
    authorIds.push(id)
  }
  const genreIds = []
  for (const name of ['Tiểu thuyết', 'Lịch sử', 'Khoa học', 'Thiếu nhi', 'Kinh tế']) {
    const id = randomUUID()
    insertGenre.run(id, name, now)
    genreIds.push(id)
  }

  db.exec('BEGIN')
  for (let i = 0; i < bookCount; i += 1) {
    const bookId = randomUUID()
    insertBook.run(
      bookId,
      `Cuốn sách số ${i}`,
      `/sandbox/${bookId}/sach-${i}.epub`,
      `${i}`.padStart(64, '0'),
      now,
      now,
    )
    linkAuthor.run(bookId, authorIds[i % authorIds.length], 0)
    linkAuthor.run(bookId, authorIds[(i + 1) % authorIds.length], 1)
    linkGenre.run(bookId, genreIds[i % genreIds.length])
    linkGenre.run(bookId, genreIds[(i + 2) % genreIds.length])
    insertSession.run(
      bookId,
      JSON.stringify({ kind: 'cfi', value: 'epubcfi(/6/4!/4/2)' }),
      now,
    )
  }
  db.exec('COMMIT')
}

const BOOK_COLUMNS = `
  id, title, file_path, normalized_path, file_format, cover_path,
  sha256, file_size_bytes, description, page_count,
  is_favorite, is_signed, source_url, added_at, updated_at
`

/** Đúng hình dạng `listAll()` hiện tại: 1 + 3N truy vấn, mỗi lần `prepare()` mới. */
function strategyNPlusOne(db) {
  const rows = db
    .prepare(`SELECT ${BOOK_COLUMNS} FROM books ORDER BY added_at DESC`)
    .all()

  return rows.map((row) => {
    const authors = db
      .prepare(
        `SELECT a.name AS name FROM book_authors ba
         JOIN authors a ON a.id = ba.author_id
         WHERE ba.book_id = ? ORDER BY ba.sort_order ASC, a.name ASC`,
      )
      .all(row.id)
    const genres = db
      .prepare(
        `SELECT g.name AS name FROM book_genres bg
         JOIN genres g ON g.id = bg.genre_id
         WHERE bg.book_id = ? ORDER BY g.name ASC`,
      )
      .all(row.id)
    const session = db
      .prepare(
        `SELECT last_read_location, updated_at FROM reading_session_states WHERE book_id = ?`,
      )
      .get(row.id)
    return {
      id: row.id,
      authorNames: authors.map((r) => r.name).join(', '),
      genreNames: genres.map((r) => r.name),
      session: session ?? null,
    }
  })
}

/** 4 truy vấn cố định cho cả thư viện, gộp trong JS; statement được tái dùng. */
function makeBatchedStrategy(db) {
  const selectBooks = db.prepare(
    `SELECT ${BOOK_COLUMNS} FROM books ORDER BY added_at DESC`,
  )
  const selectAuthors = db.prepare(
    `SELECT ba.book_id AS book_id, a.name AS name FROM book_authors ba
     JOIN authors a ON a.id = ba.author_id
     ORDER BY ba.book_id, ba.sort_order ASC, a.name ASC`,
  )
  const selectGenres = db.prepare(
    `SELECT bg.book_id AS book_id, g.name AS name FROM book_genres bg
     JOIN genres g ON g.id = bg.genre_id
     ORDER BY bg.book_id, g.name ASC`,
  )
  const selectSessions = db.prepare(
    `SELECT book_id, last_read_location, updated_at FROM reading_session_states`,
  )

  return function strategyBatched() {
    const rows = selectBooks.all()

    const authorsByBook = new Map()
    for (const r of selectAuthors.all()) {
      const list = authorsByBook.get(r.book_id) ?? []
      list.push(r.name)
      authorsByBook.set(r.book_id, list)
    }
    const genresByBook = new Map()
    for (const r of selectGenres.all()) {
      const list = genresByBook.get(r.book_id) ?? []
      list.push(r.name)
      genresByBook.set(r.book_id, list)
    }
    const sessionByBook = new Map()
    for (const r of selectSessions.all()) sessionByBook.set(r.book_id, r)

    return rows.map((row) => ({
      id: row.id,
      authorNames: (authorsByBook.get(row.id) ?? []).join(', '),
      genreNames: genresByBook.get(row.id) ?? [],
      session: sessionByBook.get(row.id) ?? null,
    }))
  }
}

function timeIt(fn, runs) {
  fn() // khởi động
  const samples = []
  for (let i = 0; i < runs; i += 1) {
    const t = process.hrtime.bigint()
    fn()
    samples.push(Number(process.hrtime.bigint() - t) / 1e6)
  }
  return { medianMs: median(samples), all: samples.map((s) => Number(s.toFixed(1))) }
}

/** Hai chiến lược phải trả về **cùng dữ liệu** — nếu lệch thì số đo vô nghĩa. */
function assertSameShape(a, b) {
  if (a.length !== b.length) throw new Error(`Số cuốn lệch: ${a.length} vs ${b.length}`)
  for (let i = 0; i < a.length; i += 1) {
    if (a[i].id !== b[i].id) throw new Error(`Thứ tự lệch ở vị trí ${i}`)
    if (a[i].authorNames !== b[i].authorNames) {
      throw new Error(
        `Tác giả lệch ở ${a[i].id}: "${a[i].authorNames}" vs "${b[i].authorNames}"`,
      )
    }
    if (a[i].genreNames.join('|') !== b[i].genreNames.join('|')) {
      throw new Error(`Thể loại lệch ở ${a[i].id}`)
    }
    const sa = a[i].session
    const sb = b[i].session
    if ((sa?.last_read_location ?? null) !== (sb?.last_read_location ?? null)) {
      throw new Error(`Session lệch ở ${a[i].id}`)
    }
  }
}

const { bookCounts, runs } = parseArgs()
console.log(`node ${process.version} (node:sqlite) | ${os.cpus()[0]?.model ?? 'cpu?'} | runs=${runs}`)
console.log('')

const report = []

for (const bookCount of bookCounts) {
  const dbPath = path.join(
    fs.mkdtempSync(path.join(os.tmpdir(), 'rb-library-bench-')),
    'bench.db',
  )
  const db = new DatabaseSync(dbPath)
  db.exec('PRAGMA journal_mode = WAL')
  const migrationCount = applyMigrations(db)
  seed(db, bookCount)

  const batched = makeBatchedStrategy(db)
  assertSameShape(strategyNPlusOne(db), batched())

  const nPlusOne = timeIt(() => strategyNPlusOne(db), runs)
  const batchedTime = timeIt(batched, runs)
  const delta = ((nPlusOne.medianMs - batchedTime.medianMs) / nPlusOne.medianMs) * 100

  console.log(`── ${bookCount} cuốn (${migrationCount} migration) ──`)
  console.log(
    `  n+1     = ${nPlusOne.medianMs.toFixed(2)}ms  (1 + 3×${bookCount} = ${1 + 3 * bookCount} truy vấn)  all=[${nPlusOne.all.join(', ')}]`,
  )
  console.log(
    `  batched = ${batchedTime.medianMs.toFixed(2)}ms  (4 truy vấn cố định)  all=[${batchedTime.all.join(', ')}]`,
  )
  console.log(`  → nhanh hơn ${delta.toFixed(1)}% (chặn main process ít hơn đúng chừng đó)`)
  console.log('')

  report.push({
    bookCount,
    nPlusOneMs: nPlusOne.medianMs,
    batchedMs: batchedTime.medianMs,
    improvementPct: delta,
  })

  db.close()
}

const outPath = path.join(os.tmpdir(), 'reading-book-perf-fixtures', 'last-library-bench.json')
fs.mkdirSync(path.dirname(outPath), { recursive: true })
fs.writeFileSync(outPath, JSON.stringify(report, null, 2), 'utf8')
console.log(`JSON: ${outPath}`)
