import type { HSKLevel, Word } from '../types'

/**
 * Từ điển = bộ từ vựng HSK 2.0 (cấp 1–6, mặc định) và HSK 3.0 (cấp 1–9).
 * Nguồn: src/data/generated/vocabulary.json và vocabulary-v3.json (giữ id cũ để tiến độ Flashcard không mất).
 * Lúc build, scripts/split-vocab.mjs tách thành public/data/vocab/<v2|v3>-<cấp>.json:
 * trang chỉ tải cấp đang xem; cần cả bộ thì tải song song mọi cấp (mỗi cấp chỉ tải một lần).
 */
export type DictVersion = '2.0' | '3.0'
const KEY: Record<DictVersion, string> = { '2.0': 'v2', '3.0': 'v3' }

type VocabIndex = Record<string, Record<string, number>>
let indexP: Promise<VocabIndex> | null = null
const levelCache = new Map<string, Promise<Word[]>>()
const allCache = new Map<DictVersion, Promise<Word[]>>()

const getJson = <T,>(url: string): Promise<T> =>
  fetch(url).then((r) => {
    if (!r.ok) throw new Error(`Không tải được ${url} (${r.status})`)
    return r.json() as Promise<T>
  })

/** Số từ mỗi cấp của từng bộ (tệp rất nhỏ). */
export function loadVocabIndex(): Promise<VocabIndex> {
  indexP ??= getJson<VocabIndex>('/data/vocab/index.json').catch((e) => {
    indexP = null
    throw e
  })
  return indexP
}

export function levelCounts(version: DictVersion): Promise<Record<number, number>> {
  return loadVocabIndex().then((idx) => Object.fromEntries(Object.entries(idx[KEY[version]] ?? {}).map(([k, v]) => [Number(k), v])))
}

/** Từ của một cấp. */
export function loadLevel(version: DictVersion, level: HSKLevel): Promise<Word[]> {
  const id = `${KEY[version]}-${level}`
  let p = levelCache.get(id)
  if (!p) {
    p = getJson<Word[]>(`/data/vocab/${id}.json`).catch((e) => {
      levelCache.delete(id)
      throw e
    })
    levelCache.set(id, p)
  }
  return p
}

/** Toàn bộ một bộ từ (mọi cấp, theo thứ tự cấp). */
export function loadAll(version: DictVersion): Promise<Word[]> {
  let p = allCache.get(version)
  if (!p) {
    p = levelCounts(version)
      .then((counts) => Promise.all(Object.keys(counts).map((lv) => loadLevel(version, Number(lv) as HSKLevel))))
      .then((lists) => lists.flat())
      .catch((e) => {
        allCache.delete(version)
        throw e
      })
    allCache.set(version, p)
  }
  return p
}

export const loadDictionary = (): Promise<Word[]> => loadAll('2.0')

/** Từ vựng HSK 3.0 (cấp 1–9, 11.470 từ). Chỉ trang Từ vựng và hộp "Lấy từ" dùng; các trang khác dùng bộ 2.0. */
export const loadDictionaryV3 = (): Promise<Word[]> => loadAll('3.0')

/** Bỏ dấu, viết thường, bỏ khoảng trắng: để "ni hao" khớp "nǐ hǎo", "xin chao" khớp "Xin chào". */
export const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/ü/g, 'u')
    .replace(/\s+/g, '')

export function searchWords(words: Word[], query: string, limit = 60): Word[] {
  const raw = query.trim()
  if (!raw) return []
  const q = normalize(raw)
  const scored: { w: Word; score: number }[] = []
  for (const w of words) {
    let score = -1
    if (w.hanzi === raw) score = 0
    else if (w.hanzi.includes(raw)) score = 1
    else {
      const p = normalize(w.pinyin)
      const vi = normalize(w.meaning_vi)
      const en = normalize(w.meaning_en)
      const hv = w.han_viet ? normalize(w.han_viet) : ''
      if (p === q || hv === q) score = 2
      else if (p.startsWith(q)) score = 3
      else if (vi.includes(q) || hv.includes(q)) score = 4
      else if (p.includes(q) || en.includes(q)) score = 5
    }
    if (score >= 0) scored.push({ w, score })
  }
  return scored
    .sort((a, b) => a.score - b.score || a.w.hsk_level - b.w.hsk_level || a.w.hanzi.length - b.w.hanzi.length)
    .slice(0, limit)
    .map((x) => x.w)
}
