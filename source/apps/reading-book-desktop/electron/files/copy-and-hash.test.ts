import { createHash, randomBytes } from 'node:crypto'
import fsp from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { copyFileAndHash } from './copy-and-hash'
import { hashFile } from './file-hash'

let workDir: string

beforeEach(async () => {
  workDir = await fsp.mkdtemp(path.join(os.tmpdir(), 'rb-copy-hash-'))
})

afterEach(async () => {
  await fsp.rm(workDir, { recursive: true, force: true })
})

async function writeSample(name: string, bytes: number): Promise<string> {
  const filePath = path.join(workDir, name)
  await fsp.writeFile(filePath, randomBytes(bytes))
  return filePath
}

describe('copyFileAndHash', () => {
  it('sao chép đúng từng byte và trả sha256 khớp với hashFile', async () => {
    const source = await writeSample('source.bin', 3 * 1024 * 1024 + 17)
    const dest = path.join(workDir, 'dest.bin')

    const result = await copyFileAndHash(source, dest)

    const sourceBytes = await fsp.readFile(source)
    const destBytes = await fsp.readFile(dest)
    expect(destBytes.equals(sourceBytes)).toBe(true)

    const expected = createHash('sha256').update(sourceBytes).digest('hex')
    expect(result.sha256).toBe(expected)
    expect(result.fileSizeBytes).toBe(sourceBytes.byteLength)

    // Phải khớp với đường băm cũ để dedup BR-03 không đổi hành vi.
    const viaHashFile = await hashFile(source)
    expect(result.sha256).toBe(viaHashFile.sha256)
    expect(result.fileSizeBytes).toBe(viaHashFile.fileSizeBytes)
  })

  it('không đụng vào file nguồn (BR-01)', async () => {
    const source = await writeSample('readonly.bin', 64 * 1024)
    const before = await fsp.readFile(source)
    const statBefore = await fsp.stat(source)

    await copyFileAndHash(source, path.join(workDir, 'out.bin'))

    const after = await fsp.readFile(source)
    const statAfter = await fsp.stat(source)
    expect(after.equals(before)).toBe(true)
    expect(statAfter.size).toBe(statBefore.size)
    expect(statAfter.mtimeMs).toBe(statBefore.mtimeMs)
  })

  it('báo tiến trình tăng dần, kết thúc đúng bằng kích thước file', async () => {
    const size = 5 * 1024 * 1024
    const source = await writeSample('progress.bin', size)
    const seen: number[] = []

    const result = await copyFileAndHash(source, path.join(workDir, 'p.bin'), {
      highWaterMark: 256 * 1024,
      onProgress: (bytesDone) => seen.push(bytesDone),
    })

    expect(seen.length).toBeGreaterThan(1)
    for (let i = 1; i < seen.length; i += 1) {
      expect(seen[i]).toBeGreaterThan(seen[i - 1])
    }
    expect(seen[seen.length - 1]).toBe(size)
    expect(result.fileSizeBytes).toBe(size)
  })

  it('xử lý file rỗng', async () => {
    const source = await writeSample('empty.bin', 0)
    const dest = path.join(workDir, 'empty-out.bin')

    const result = await copyFileAndHash(source, dest)

    expect(result.fileSizeBytes).toBe(0)
    expect(result.sha256).toBe(createHash('sha256').digest('hex'))
    await expect(fsp.stat(dest)).resolves.toBeTruthy()
  })

  it('huỷ được qua AbortSignal', async () => {
    const source = await writeSample('abort.bin', 8 * 1024 * 1024)
    const controller = new AbortController()

    const pending = copyFileAndHash(source, path.join(workDir, 'abort-out.bin'), {
      highWaterMark: 64 * 1024,
      signal: controller.signal,
      onProgress: () => controller.abort(),
    })

    await expect(pending).rejects.toThrow()
  })

  it('ném lỗi khi nguồn không tồn tại', async () => {
    await expect(
      copyFileAndHash(path.join(workDir, 'khong-ton-tai.bin'), path.join(workDir, 'x.bin')),
    ).rejects.toThrow()
  })
})
