// Đọc data-src/idioms/idioms.tsv (chữ Hán <TAB> nghĩa tiếng Việt) thành public/games/idioms.json cho trò "Ghép thành ngữ".
// Pinyin tạo bằng pinyin-pro (có từ điển thành ngữ). Cấp: "HSK6" nếu thành ngữ có trong từ vựng HSK 1–6 của app, còn lại "HSK7-9".
// Chạy: npm run idioms
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { pinyin } from 'pinyin-pro'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const vocab = JSON.parse(readFileSync(join(root, 'src', 'data', 'generated', 'vocabulary.json'), 'utf8'))
const hsk = new Map(vocab.map((w) => [w.hanzi, w.hsk_level]))
const seen = new Set()
const out = []
const bad = []
for (const line of readFileSync(join(root, 'data-src', 'idioms', 'idioms.tsv'), 'utf8').split(/\r?\n/)) {
  if (!line.trim() || line.startsWith('#')) continue
  const [chars, vi] = line.split('\t').map((s) => s?.trim())
  if (!chars || !vi || [...chars].length !== 4 || !/^\p{Script=Han}{4}$/u.test(chars)) {
    bad.push(line)
    continue
  }
  if (seen.has(chars)) continue
  seen.add(chars)
  const lv = hsk.get(chars)
  out.push({ id: out.length + 1, chars, pinyin: pinyin(chars, { toneSandhi: false }), vi, level: lv && lv <= 6 ? 'HSK6' : 'HSK7-9' })
}
mkdirSync(join(root, 'public', 'games'), { recursive: true })
writeFileSync(join(root, 'public', 'games', 'idioms.json'), JSON.stringify(out))
console.log(`idioms: ${out.length} thành ngữ (HSK6: ${out.filter((x) => x.level === 'HSK6').length})`)
if (bad.length) console.log('dòng bỏ qua:\n' + bad.join('\n'))
