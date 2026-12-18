/**
 * Tách từ vựng (src/data/generated/vocabulary*.json) thành tệp theo cấp trong public/data/vocab/
 * để trang chỉ tải cấp đang xem, không nhúng 3,4 MB từ vựng vào bundle JS.
 *   v2-<cấp>.json, v3-<cấp>.json  (mảng từ, bỏ trường rỗng)
 *   index.json                     ({ v2: { "1": số từ, ... }, v3: { ... } })
 * Chạy tự động trước dev/build (npm predev/prebuild). Thư mục đầu ra không đưa lên git.
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = join(root, 'public', 'data', 'vocab')
rmSync(outDir, { recursive: true, force: true })
mkdirSync(outDir, { recursive: true })

const clean = (w) => Object.fromEntries(Object.entries(w).filter(([, v]) => v !== null && v !== undefined && v !== ''))

const index = {}
for (const [key, file] of [['v2', 'vocabulary.json'], ['v3', 'vocabulary-v3.json']]) {
  const words = JSON.parse(readFileSync(join(root, 'src', 'data', 'generated', file), 'utf8'))
  const byLevel = new Map()
  for (const w of words) {
    if (!byLevel.has(w.hsk_level)) byLevel.set(w.hsk_level, [])
    byLevel.get(w.hsk_level).push(clean(w))
  }
  index[key] = {}
  for (const [level, list] of [...byLevel].sort((a, b) => a[0] - b[0])) {
    writeFileSync(join(outDir, `${key}-${level}.json`), JSON.stringify(list))
    index[key][level] = list.length
  }
}
writeFileSync(join(outDir, 'index.json'), JSON.stringify(index))
console.log('public/data/vocab:', JSON.stringify(index))
