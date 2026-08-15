import { app } from 'electron'
import { randomUUID } from 'node:crypto'
import fs from 'node:fs'
import fsp from 'node:fs/promises'
import path from 'node:path'
import { copyFileAndHash } from './copy-and-hash'

/** Absolute path to `{userData}/books`. */
export function getBooksSandboxPath(): string {
  return path.join(app.getPath('userData'), 'books')
}

/** Create the books sandbox directory if missing; return its absolute path. */
export function ensureBooksSandbox(): string {
  const root = getBooksSandboxPath()
  fs.mkdirSync(root, { recursive: true })
  return root
}

function normalizeForCompare(p: string): string {
  const resolved = path.resolve(p)
  return process.platform === 'win32' ? resolved.toLowerCase() : resolved
}

/**
 * True if `candidate` resolves inside the books sandbox (or is the sandbox root).
 * Rejects path traversal (`..`) and paths outside the allowlist root.
 */
export function isPathInsideSandbox(candidate: string): boolean {
  const root = normalizeForCompare(getBooksSandboxPath())
  const resolved = normalizeForCompare(candidate)
  const relative = path.relative(root, resolved)
  return relative === '' || (!relative.startsWith('..') && !path.isAbsolute(relative))
}

/**
 * Throw if `candidate` is outside the sandbox; otherwise return the resolved absolute path.
 */
export function assertPathAllowed(candidate: string): string {
  const resolved = path.resolve(candidate)
  if (!isPathInsideSandbox(resolved)) {
    throw new Error(`Path not allowed outside books sandbox: ${resolved}`)
  }
  return resolved
}

export interface SandboxCopyResult {
  /** Đường dẫn tuyệt đối trong sandbox (đã qua `assertPathAllowed`). */
  destPath: string
  sha256: string
  fileSizeBytes: number
}

export interface SandboxCopyOptions {
  /** Số byte đã đi qua — dùng cho kênh `import:progress`. */
  onProgress?: (bytesDone: number) => void
  signal?: AbortSignal
}

/**
 * Copy a local file into `{userData}/books/{uuid}/{originalBasename}`.
 * Never moves or mutates the source (BR-01). Destination is set read-only.
 * On failure, removes the partial UUID folder.
 *
 * Băm SHA-256 **ngay trong lượt copy** (P1: một lượt đọc duy nhất cho cả lần import),
 * nên caller nhận luôn digest thay vì phải đọc lại file để băm.
 */
export async function copyIntoBooksSandbox(
  sourcePath: string,
  options: SandboxCopyOptions = {},
): Promise<SandboxCopyResult> {
  const root = ensureBooksSandbox()
  const basename = path.basename(sourcePath)
  if (!basename || basename === '.' || basename === '..') {
    throw new Error('Invalid source filename')
  }

  const destDir = path.join(root, randomUUID())
  const destPath = path.join(destDir, basename)

  try {
    await fsp.mkdir(destDir, { recursive: true })
    const { sha256, fileSizeBytes } = await copyFileAndHash(sourcePath, destPath, {
      onProgress: options.onProgress,
      signal: options.signal,
    })
    await fsp.chmod(destPath, 0o444)
    return { destPath: assertPathAllowed(destPath), sha256, fileSizeBytes }
  } catch (err) {
    await fsp.rm(destDir, { recursive: true, force: true }).catch(() => {})
    throw err
  }
}
