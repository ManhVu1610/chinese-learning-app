// Tạo src/data/generated/vocabulary-v3.json (từ vựng HSK 3.0, cấp 1–9)
// từ data-src/hsk3/tu-vung-hsk-3.0.md (bảng của xuehanyu.net).
// Từ nào trùng chữ Hán với bộ HSK 2.0 (vocabulary.json) thì mượn thêm
// Hán Việt, loại từ, nghĩa tiếng Anh và câu ví dụ.
// Chạy: node scripts/build-hsk3.mjs
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const src = readFileSync(join(root, 'data-src/hsk3/tu-vung-hsk-3.0.md'), 'utf8')
const v2 = JSON.parse(readFileSync(join(root, 'src/data/generated/vocabulary.json'), 'utf8'))

const byHanzi = new Map()
for (const w of v2) if (!byHanzi.has(w.hanzi)) byHanzi.set(w.hanzi, w)

const out = []
let level = 0
let enriched = 0
for (const line of src.split(/\r?\n/)) {
  const h = line.match(/^## HSK (\d+)/)
  if (h) {
    level = Number(h[1])
    continue
  }
  const m = line.match(/^\| (\d+) \| (.+?) \| (.*?) \| (.*) \|$/)
  if (!m || !level) continue
  const [, n, hanzi, pinyin, meaning] = m
  const old = byHanzi.get(hanzi)
  const w = { id: `v3-${level}-${n}`, hanzi, pinyin, meaning_vi: meaning, meaning_en: old?.meaning_en ?? '', hsk_level: level }
  if (old) {
    enriched++
    for (const k of ['han_viet', 'word_type', 'example', 'example_pinyin', 'example_vi']) if (old[k]) w[k] = old[k]
  }
  out.push(w)
}

writeFileSync(join(root, 'src/data/generated/vocabulary-v3.json'), JSON.stringify(out))
const counts = {}
for (const w of out) counts[w.hsk_level] = (counts[w.hsk_level] ?? 0) + 1
console.log(`HSK 3.0: ${out.length} từ`, counts, `(${enriched} từ có thêm dữ liệu từ bộ 2.0)`)
