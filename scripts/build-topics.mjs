// Đọc tài liệu chủ đề từ vựng (data-src/topics-v2/hsk1..6.md, do người dùng cung cấp) thành public/games/topics.json
// cho các màn chơi của trò Xếp từ. Định dạng tài liệu:
//   # TỔNG HỢP ... - HSK 1 (100 CHỦ ĐỀ)
//   ### Chủ đề 7: Các buổi trong ngày
//    1. 早上 (zǎoshang) - Buổi sáng
// Tên chủ đề tiếng Trung / tiếng Anh: data-src/topics-v2/titles.tsv (tên Việt gốc, bỏ đuôi "(HSK n …)", "(Nâng cao)"…).
// Chạy: npm run topics
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { pinyin } from 'pinyin-pro'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const dir = join(root, 'data-src', 'topics-v2')
const oldDir = join(root, 'data-src', 'topics')
const baseTitle = (s) => s.replace(/ *\(((Nâng cao|Mở rộng) ?)?(HSK [0-9])?( - [^)]*)?\) *$/, '').trim()
const titles = new Map()
for (const line of readFileSync(join(dir, 'titles.tsv'), 'utf8').split(/\r?\n/)) {
  const [vi, zh, en] = line.split('\t')
  if (vi && zh) titles.set(vi.trim(), { zh: zh.trim(), en: (en ?? '').trim() })
}

const topics = []
const problems = []
for (const file of readdirSync(dir).filter((f) => /^hsk\d\.md$/.test(f)).sort()) {
  let level = Number(file[3])
  let cur = null
  readFileSync(join(dir, file), 'utf8')
    .split(/\r?\n/)
    .forEach((raw, i) => {
      const line = raw.trim()
      let m
      if ((m = line.match(/^# .*HSK (\d)/))) level = Number(m[1])
      else if ((m = line.match(/^### Chủ đề (\d+):\s*(.+)$/))) {
        const vi = m[2].trim()
        const t = titles.get(baseTitle(vi))
        if (!t) problems.push(`thiếu tên Trung: #${m[1]} ${vi}`)
        cur = { id: Number(m[1]), hsk: level, vi, zh: t?.zh ?? vi, en: t?.en ?? '', words: [] }
        topics.push(cur)
      } else if ((m = line.match(/^\d+\.\s+(\S+)\s*\(([^()]+)\)\s*-\s*(.+?)\s*\/\s*(\S+)\s*\(([^()]+)\)\s*-\s*(.+)$/)) && cur) {
        // Cặp từ trái nghĩa trên một dòng: "左 (zuǒ) - Trái / 右 (yòu) - Phải" → một thẻ "左 · 右".
        cur.words.push([`${m[1]} · ${m[4]}`, `${m[2]} · ${m[5]}`, `${m[3]} · ${m[6]}`])
      } else if ((m = line.match(/^\d+\.\s+(.+?)\s*\(([^()]+)\)\s*[-–:]\s*(.+)$/)) && cur) {
        // "deadline / 截止日期" → chỉ giữ phần chữ Hán; "..." → "…" cho gọn trên thẻ.
        const hz = m[1].replace(/^[A-Za-z ]+\/\s*/, '').replace(/\.{3}/g, '…').trim()
        cur.words.push([hz, m[2].replace(/\.{3}/g, '…').trim(), m[3].trim()])
      } else if (/^\d+\. /.test(line)) problems.push(`${file}:${i + 1} ${line}`)
    })
}

// Nghĩa tiếng Anh của từ: data-src/topics/en-*.tsv (viết tay cho bộ cũ), data-src/topics-v2/en-words.tsv (viết tay cho bộ mới),
// thiếu thì lấy meaning_en trong vocabulary.json.
const en = new Map()
for (const file of readdirSync(oldDir).filter((f) => /^en-.*\.tsv$/.test(f)))
  for (const line of readFileSync(join(oldDir, file), 'utf8').split(/\r?\n/)) {
    const [k, v] = line.split('\t')
    if (k && v && !k.startsWith('#')) en.set(k.trim(), v.trim())
  }
// Nghĩa tiếng Anh viết bổ sung cho từ của bộ chủ đề mới (chữ Hán<TAB>nghĩa).
for (const line of readFileSync(join(dir, 'en-words.tsv'), 'utf8').split(/\r?\n/)) {
  const [k, v] = line.split('\t')
  if (k && v && !en.has(k.trim())) en.set(k.trim(), v.trim())
}
const vocab = JSON.parse(readFileSync(join(root, 'src', 'data', 'generated', 'vocabulary.json'), 'utf8'))
for (const w of vocab)
  if (w.meaning_en?.trim() && !en.has(w.hanzi)) en.set(w.hanzi, w.meaning_en.split(/[;\n]/).slice(0, 2).join('; ').trim())
let missingEn = 0

topics.sort((a, b) => a.id - b.id)
for (const t of topics) {
  // Bỏ từ trùng trong cùng một chủ đề.
  const seen = new Set()
  t.words = t.words.filter(([h]) => !seen.has(h) && seen.add(h))
  t.py = pinyin(t.zh.replace(/[（）()]/g, ' ')).replace(/\s+/g, ' ').trim()
  for (const w of t.words) {
    const pair = w[0].includes(' · ') ? w[0].split(' · ') : null
    const e = en.get(w[0]) ?? (pair ? pair.map((h) => (en.get(h) ?? '').split(/[;,]/)[0].trim()).filter(Boolean).join(' · ') : '')
    if (!e) missingEn++
    w.push(e)
  }
}
mkdirSync(join(root, 'public', 'games'), { recursive: true })
writeFileSync(join(root, 'public', 'games', 'topics.json'), JSON.stringify(topics))
const total = topics.reduce((n, t) => n + t.words.length, 0)
const byLevel = [1, 2, 3, 4, 5, 6].map((l) => topics.filter((t) => t.hsk === l).length)
console.log(`topics: ${topics.length} chủ đề, ${total} từ; theo HSK ${byLevel.join('/')}`)
console.log(`có nghĩa tiếng Anh: ${total - missingEn}/${total}`)
const short = topics.filter((t) => t.words.length < 8)
if (short.length) console.log('chủ đề ít hơn 8 từ:', short.map((t) => `${t.id}(${t.words.length})`).join(' '))
const lens = topics.flatMap((t) => t.words.map((w) => [...w[0]].length))
console.log('độ dài từ lớn nhất:', Math.max(...lens), 'số từ ≥5 chữ:', lens.filter((n) => n >= 5).length)
if (problems.length) console.log('vấn đề:\n' + problems.slice(0, 30).join('\n'))
