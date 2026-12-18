/**
 * Tạo font web nhỏ gọn từ font gốc trong fonts-src/ (không đưa lên git):
 *  - Playpen Sans (chữ Việt, Anh, pinyin): chỉ giữ ký tự Latin + tiếng Việt + dấu thanh pinyin.
 *  - AR PL UKai CN (chữ Hán, giấy phép Arphic Public License; lấy mặt CN trong ukai.ttc của gói fonts-arphic-ukai):
 *    chỉ giữ những chữ Hán app thực sự hiển thị, chia nhiều mảnh ~220 chữ theo độ thông dụng (k2-NN.woff2).
 * Mỗi phần có unicode-range riêng nên trình duyệt chỉ tải phần cần cho trang đang xem.
 * Chạy lại sau khi thêm dữ liệu: node scripts/build-fonts.mjs
 */
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import subsetFont from 'subset-font'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const srcDir = join(root, 'fonts-src')
const outDir = join(root, 'public', 'fonts')
mkdirSync(outDir, { recursive: true })

const isHan = (c) => /\p{Script=Han}/u.test(c)
const hanOf = (s) => [...s].filter(isHan)

// ---------- Ký tự Latin / tiếng Việt / pinyin ----------
const ranges = [
  [0x20, 0x7e], // ASCII
  [0xa0, 0xff], // Latin-1 (à á â ã è é ê ì í ò ó ô õ ù ú ý ü …)
  [0x102, 0x103], [0x110, 0x111], [0x128, 0x129], [0x168, 0x169], [0x1a0, 0x1a1], [0x1af, 0x1b0], // ă đ ĩ ũ ơ ư
  [0x1ea0, 0x1ef9], // tiếng Việt có dấu (ạ ả ấ … ỹ)
  [0x300, 0x303], [0x309, 0x309], [0x323, 0x323], // dấu tổ hợp
  [0x2010, 0x2027], [0x2030, 0x203a], [0x20ab, 0x20ac], [0x2190, 0x2193], [0x2212, 0x2212], [0x2713, 0x2713], // – — ‘ ’ “ ” … • ₫ € → ✓
]
const pinyinExtra = 'āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜüÜĀÁǍÀĒÉĚÈĪÍǏÌŌÓǑÒŪÚǓÙ'
let latin = pinyinExtra
for (const [a, b] of ranges) for (let c = a; c <= b; c++) latin += String.fromCodePoint(c)

// ---------- Chữ Hán app hiển thị ----------
const vocab = JSON.parse(readFileSync(join(root, 'src/data/generated/vocabulary.json'), 'utf8'))
const radicals = JSON.parse(readFileSync(join(root, 'src/data/generated/radicals.json'), 'utf8'))
const samples = JSON.parse(readFileSync(join(root, 'src/data/generated/pinyin_chars.json'), 'utf8'))

/** Đọc mọi tệp mã nguồn (trừ dữ liệu sinh tự động) để lấy chữ Hán trong giao diện, ngữ pháp, từ mẫu… */
function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) {
      if (name !== 'generated') walk(p, out)
    } else if (/\.(tsx?|json)$/.test(name)) out.push(readFileSync(p, 'utf8'))
  }
  return out
}

// Chia chữ Hán thành nhiều mảnh nhỏ (~SLICE chữ) theo độ thông dụng: tầng (cấp HSK) trước, rồi tần suất xuất hiện.
// Mỗi mảnh có unicode-range riêng nên trang chỉ tải những mảnh chứa chữ đang hiện (như cách Google Fonts chia font CJK).
const SLICE = 220
const tier = new Map() // chữ -> tầng nhỏ nhất (0 = thông dụng nhất)
const freq = new Map()
const add = (s, t, w = 1) => {
  for (const c of hanOf(s ?? '')) {
    tier.set(c, Math.min(tier.get(c) ?? 9, t))
    freq.set(c, (freq.get(c) ?? 0) + w)
  }
}
const tierOf = (level) => (level <= 1 ? 0 : level <= 2 ? 1 : level <= 3 ? 2 : level <= 4 ? 3 : level <= 6 ? 4 : 5)
for (const w of vocab) { add(w.hanzi, tierOf(w.hsk_level), 5); add(w.example, tierOf(w.hsk_level) + 1) }
for (const c of Object.values(samples)) add(c, 0, 5)
try {
  const v3 = JSON.parse(readFileSync(join(root, 'src/data/generated/vocabulary-v3.json'), 'utf8'))
  for (const w of v3) { add(w.hanzi, tierOf(w.hsk_level ?? w.level ?? 9), 2); add(w.example, 5) }
} catch { /* không có bản 3.0 */ }
for (const src of walk(join(root, 'src'))) add(src, 3)
for (const r of radicals) [r.radical, ...r.variants].forEach((s) => add(s, 3))
const radicals50 = JSON.parse(readFileSync(join(root, 'src/data/generated/radicals50.json'), 'utf8'))
for (const r of radicals50) [r.radical, ...r.variants, ...r.examples.map((e) => e.hanzi)].forEach((s) => add(s, 3))
const grammar = JSON.parse(readFileSync(join(root, 'src/data/generated/grammar.json'), 'utf8'))
for (const g of grammar)
  [g.title, g.structure, g.explanation_vi, g.tip ?? '', g.note ?? '', ...g.examples.map((e) => e.hanzi)].forEach((s) => add(s, tierOf(g.level)))
// Nội dung tải lúc chạy (bài học, trò chơi, truyện, shadowing) cũng cần font.
for (const dir of ['courses', 'games', 'stories', 'shadowing']) {
  try { for (const src of walk(join(root, 'public', dir))) add(src, 5) } catch { /* thư mục không có */ }
}

// Dấu câu tiếng Trung đi cùng mảnh đầu.
const cjkPunct = '。，、？！：；“”‘’（）《》〈〉【】…—·「」～'
const ordered = [...tier.keys()].sort((a, b) => tier.get(a) - tier.get(b) || freq.get(b) - freq.get(a))
const slices = []
for (let i = 0; i < ordered.length; i += SLICE) slices.push(ordered.slice(i, i + SLICE).join(''))

const toRange = (chars) => {
  const cps = [...new Set([...chars].map((c) => c.codePointAt(0)))].sort((a, b) => a - b)
  const parts = []
  for (let i = 0; i < cps.length; ) {
    let j = i
    while (j + 1 < cps.length && cps[j + 1] === cps[j] + 1) j++
    const hex = (n) => n.toString(16).toUpperCase()
    parts.push(i === j ? `U+${hex(cps[i])}` : `U+${hex(cps[i])}-${hex(cps[j])}`)
    i = j + 1
  }
  return parts.join(', ')
}

/** Tạo font; tên tệp có mã băm nội dung (vd k2-01.3fa9c1d2.woff2) để cache vĩnh viễn mà không bao giờ dính bản cũ. Trả về tên tệp. */
async function build(srcFile, outBase, text, opts = {}) {
  const buf = await subsetFont(readFileSync(join(srcDir, srcFile)), text, { targetFormat: 'woff2', ...opts })
  const outFile = `${outBase}.${createHash('sha1').update(buf).digest('hex').slice(0, 8)}.woff2`
  writeFileSync(join(outDir, outFile), buf)
  console.log(`${outFile}: ${[...new Set(text)].length} ký tự, ${(buf.length / 1024).toFixed(0)} KB`)
  return outFile
}

// noLayoutClosure: không kéo theo glyph thay thế/ghép chữ không dùng tới (giảm ~75% dung lượng Playpen).
// noHinting: bỏ dữ liệu hinting (màn hình hiện đại không cần).
// wght 400–800: app chỉ dùng chữ thường → đậm nhất (font-normal … font-extrabold).
const lean = { noLayoutClosure: true, noHinting: true }
// Xoá font cũ rồi tạo mới.
for (const f of readdirSync(outDir)) if (f.endsWith('.woff2')) rmSync(join(outDir, f))
const playpen = await build('PlaypenSans-Variable.ttf', 'playpen-sans', latin, { ...lean, variationAxes: { wght: { min: 400, max: 800 } } })
const texts = slices.map((s, i) => s + (i === 0 ? cjkPunct : ''))
const pad = (n) => String(n).padStart(2, '0')
const kaiFiles = []
for (const [i, text] of texts.entries()) kaiFiles.push(await build('ARPLUKaiCN.ttf', `k2-${pad(i + 1)}`, text, lean))

// index.html preload: Playpen + mảnh chữ Hán thông dụng nhất.
const htmlPath = join(root, 'index.html')
writeFileSync(
  htmlPath,
  readFileSync(htmlPath, 'utf8')
    .replace(/\/fonts\/playpen-sans[^"]*\.woff2/, `/fonts/${playpen}`)
    .replace(/\/fonts\/k2-01[^"]*\.woff2/, `/fonts/${kaiFiles[0]}`),
)

// CSS @font-face với unicode-range để trình duyệt chỉ tải phần cần.
const css = `/* Sinh tự động bởi scripts/build-fonts.mjs — không sửa tay. */
@font-face {
  font-family: 'Playpen Sans';
  src: url('/fonts/${playpen}') format('woff2');
  font-weight: 400 800;
  font-display: swap;
  unicode-range: ${toRange(latin)};
}
${texts.map((text, i) => `@font-face {
  font-family: 'App Kai';
  src: url('/fonts/${kaiFiles[i]}') format('woff2');
  font-display: swap;
  unicode-range: ${toRange(text)};
}`).join('\n')}
`
writeFileSync(join(root, 'src', 'fonts.css'), css)
console.log('src/fonts.css: đã ghi')
