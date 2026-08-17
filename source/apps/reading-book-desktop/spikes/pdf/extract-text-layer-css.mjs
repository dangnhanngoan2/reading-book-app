import fs from 'node:fs'
import path from 'node:path'

const ROOT = '/Users/admin/Desktop/AppApus/ApusOS/reading-book-app/source'
const PKG = path.join(ROOT, 'node_modules/pdfjs-dist')
const OUT = path.join(
  ROOT,
  'apps/reading-book-desktop/src/reader/renderers/pdf/text-layer.css',
)

const css = fs.readFileSync(path.join(PKG, 'web/pdf_viewer.css'), 'utf8')
const version = JSON.parse(fs.readFileSync(path.join(PKG, 'package.json'), 'utf8')).version

/** Cắt đúng một khối rule cân bằng ngoặc, bắt đầu từ selector cho trước. */
function extractBlock(text, selector) {
  const start = text.indexOf(selector)
  if (start < 0) throw new Error(`khong tim thay selector: ${selector}`)
  let depth = 0
  for (let i = start; i < text.length; i += 1) {
    if (text[i] === '{') depth += 1
    else if (text[i] === '}') {
      depth -= 1
      if (depth === 0) return text.slice(start, i + 1)
    }
  }
  throw new Error(`ngoac khong can bang cho: ${selector}`)
}

const header = `/*
 * Lop text cua pdf.js - TRICH NGUYEN VAN tu \`pdfjs-dist/web/pdf_viewer.css\` (v${version}).
 *
 * KHONG sua tay. Chi lay khoi \`.textLayer\` thay vi import ca stylesheet viewer
 * (900+ dong, kem annotation layer / toolbar) de khong dung do style cua app.
 * Nang cap pdfjs-dist thi trich lai bang \`spikes/pdf/extract-text-layer-css.mjs\`.
 *
 * Toa do chu dua tren bien \`--total-scale-factor\`; \`PdfRenderer\` dat bien nay
 * tren khung moi trang. Thieu no la chu nam lech khoi anh trang.
 */

`

const block = extractBlock(css, '.textLayer{')
fs.writeFileSync(OUT, header + block + '\n')
console.log(`da trich ${block.split('\n').length} dong CSS -> ${path.relative(ROOT, OUT)}`)
