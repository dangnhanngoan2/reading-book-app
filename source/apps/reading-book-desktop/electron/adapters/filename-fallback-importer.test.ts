import { createHash, randomBytes } from 'node:crypto'
import fsp from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { DocumentFormat } from '@reading-book/domain'
import { buildImportResult } from './filename-fallback-importer'

let workDir: string

beforeEach(async () => {
  workDir = await fsp.mkdtemp(path.join(os.tmpdir(), 'rb-import-result-'))
})

afterEach(async () => {
  await fsp.rm(workDir, { recursive: true, force: true })
})

describe('buildImportResult', () => {
  it('dùng digest tính sẵn và KHÔNG đọc lại file (P1: một lượt đọc duy nhất)', async () => {
    // Đường dẫn cố tình không tồn tại: nếu hàm còn băm lại file, nó sẽ ném ENOENT.
    const ghostPath = path.join(workDir, 'khong-ton-tai', 'Sách Của Tôi.epub')

    const result = await buildImportResult(ghostPath, DocumentFormat.Epub, {
      sha256: 'a'.repeat(64),
      fileSizeBytes: 12345,
    })

    expect(result.sha256).toBe('a'.repeat(64))
    expect(result.fileSizeBytes).toBe(12345)
    expect(result.filePath).toBe(ghostPath)
    expect(result.title).toBe('Sách Của Tôi')
  })

  it('vẫn băm file khi không có digest tính sẵn (đường tương thích ngược)', async () => {
    const bytes = randomBytes(4096)
    const filePath = path.join(workDir, 'Tài liệu.txt')
    await fsp.writeFile(filePath, bytes)

    const result = await buildImportResult(filePath, DocumentFormat.Txt)

    expect(result.sha256).toBe(createHash('sha256').update(bytes).digest('hex'))
    expect(result.fileSizeBytes).toBe(bytes.byteLength)
  })

  it('giữ nguyên chuẩn hoá metadata khi có digest tính sẵn', async () => {
    const result = await buildImportResult(
      path.join(workDir, 'x.epub'),
      DocumentFormat.Epub,
      {
        sha256: 'b'.repeat(64),
        fileSizeBytes: 999,
        title: '  Tên Sách  ',
        authorNames: [' Nguyễn Văn A ', '', '   '],
        genreNames: ['Tiểu thuyết', 'Tiểu thuyết', ' Lịch sử '],
        description: '   ',
        pageCount: 12.7,
      },
    )

    expect(result.title).toBe('Tên Sách')
    expect(result.authorNames).toEqual(['Nguyễn Văn A'])
    expect(result.genreNames).toEqual(['Tiểu thuyết', 'Lịch sử'])
    expect(result.description).toBeUndefined()
    expect(result.pageCount).toBe(12)
  })

  it('bỏ qua digest tính sẵn không hợp lệ và băm lại file', async () => {
    const bytes = randomBytes(1024)
    const filePath = path.join(workDir, 'hop-le.txt')
    await fsp.writeFile(filePath, bytes)

    const result = await buildImportResult(filePath, DocumentFormat.Txt, {
      sha256: '   ',
      fileSizeBytes: -1,
    })

    expect(result.sha256).toBe(createHash('sha256').update(bytes).digest('hex'))
    expect(result.fileSizeBytes).toBe(bytes.byteLength)
  })
})
