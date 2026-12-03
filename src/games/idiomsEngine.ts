/**
 * Bộ máy trò "Ghép thành ngữ 汉字消消乐": dựng bàn (tầng, hàng, ô khuyết, khay chữ) theo seed, tính điểm,
 * bảng xếp hạng lưu trên máy. Chi tiết: docs/games/ghep-thanh-ngu.md
 */

export interface Idiom {
  id: number
  chars: string
  pinyin: string
  vi: string
  level: 'HSK6' | 'HSK7-9'
}

export type Diff = 'easy' | 'normal' | 'hard'
export type Mode = 'free' | 'ranked' | 'daily'

/** Cấu hình độ khó: số hàng mỗi tầng, số chữ trong khay. Số quân = số hàng × 4. */
export const DIFFS: Record<Diff, { zh: string; tiers: number[]; tray: number; bars: number }> = {
  easy: { zh: '简单', tiers: [2], tray: 3, bars: 2 },
  normal: { zh: '普通', tiers: [2, 2], tray: 5, bars: 4 },
  hard: { zh: '困难', tiers: [3, 3, 4], tray: 7, bars: 6 },
}
export const rowsOf = (d: Diff) => DIFFS[d].tiers.reduce((a, b) => a + b, 0)
export const tilesOf = (d: Diff) => rowsOf(d) * 4

/** Điểm thành ngữ tối đa mỗi bàn, thưởng thời gian tối đa, số lần gợi ý. */
export const IDIOM_POINTS = 700
export const TIME_POINTS = 300
export const HINTS = 2
/** Mỗi lần chọn sai trừ 10% điểm tối đa của chính thành ngữ đó; sàn 10%. */
export const WRONG_PENALTY = 0.1
export const ROW_FLOOR = 0.1
/** Thời gian chuẩn mỗi hàng (s): thưởng = 300 × e^(−t / (21,25 × số hàng)); Dễ 27 s → ≈159. */
export const SEC_PER_ROW = 21.25

/* ---------- Số ngẫu nhiên có seed (để bàn "Hôm nay" giống nhau cho mọi người) ---------- */

export function hashSeed(s: string) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}
export function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
function shuffleR<T>(a: T[], r: () => number) {
  const out = [...a]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/* ---------- Dựng bàn ---------- */

export interface Row {
  idiom: Idiom
  /** vị trí các ô khuyết (0–3), theo thứ tự sẽ sáng */
  blanks: number[]
}
export interface Turn {
  row: number
  pos: number
  /** chữ trong khay cho lượt này (luôn có chữ đúng) */
  tray: string[]
}
export interface Board {
  diff: Diff
  seed: string
  rows: Row[]
  turns: Turn[]
}

/** Số ô khuyết của hàng i trong n hàng: hàng đầu 1 ô, hàng cuối 3 ô, ở giữa tăng dần. */
const blanksFor = (i: number, n: number) => (n <= 1 ? 2 : 1 + Math.round((2 * i) / (n - 1)))

export function makeBoard(all: Idiom[], diff: Diff, seed: string): Board {
  const r = rng(hashSeed(seed))
  const n = rowsOf(diff)
  // Dễ: ưu tiên thành ngữ HSK 6; Thường: trộn; Khó: lấy cả kho.
  const hsk6 = shuffleR(
    all.filter((x) => x.level === 'HSK6'),
    r,
  )
  const rest = shuffleR(
    all.filter((x) => x.level !== 'HSK6'),
    r,
  )
  const ordered = diff === 'easy' ? [...hsk6, ...rest] : diff === 'normal' ? shuffleR([...hsk6.slice(0, 20), ...rest.slice(0, 40)], r).concat(hsk6.slice(20), rest.slice(40)) : shuffleR(all, r)
  const picked = ordered.slice(0, n)
  const rows: Row[] = picked.map((idiom, i) => ({ idiom, blanks: shuffleR([0, 1, 2, 3], r).slice(0, blanksFor(i, n)) }))
  // Kho chữ nhiễu: chữ của các thành ngữ khác trong bàn trước, rồi chữ của cả kho.
  const boardChars = [...new Set(picked.flatMap((x) => [...x.chars]))]
  const allChars = [...new Set(all.flatMap((x) => [...x.chars]))]
  const size = DIFFS[diff].tray
  const turns: Turn[] = []
  rows.forEach((row, ri) => {
    for (const pos of row.blanks) {
      const correct = [...row.idiom.chars][pos]
      const own = new Set(row.idiom.chars)
      const decoys: string[] = []
      for (const c of [...shuffleR(boardChars.filter((c) => !own.has(c)), r), ...shuffleR(allChars, r)]) {
        if (decoys.length === size - 1) break
        if (c !== correct && !decoys.includes(c)) decoys.push(c)
      }
      turns.push({ row: ri, pos, tray: shuffleR([correct, ...decoys], r) })
    }
  })
  return { diff, seed, rows, turns }
}

/* ---------- Điểm ---------- */

/** Điểm tối đa của hàng i (0-based) trong n hàng: 700 × (i+1) / (1+2+…+n) — hàng sâu giá trị hơn. */
export const rowMax = (i: number, n: number) => (IDIOM_POINTS * (i + 1)) / ((n * (n + 1)) / 2)
export function rowScore(i: number, n: number, wrong: number, hinted: boolean) {
  if (hinted) return 0
  const max = rowMax(i, n)
  return Math.round(Math.max(max * ROW_FLOOR, max * (1 - WRONG_PENALTY * wrong)))
}
export const timeBonus = (ms: number, n: number) => Math.round(TIME_POINTS * Math.exp(-ms / 1000 / (SEC_PER_ROW * n)))

/* ---------- Bảng xếp hạng (lưu trên máy) ---------- */

export interface Entry {
  name: string
  score: number
  ms: number
  diff: Diff
  at: number
}
const LB_KEY = 'idioms_leaderboard'
export const today = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
/** Tuần ISO, vd "2026-W49". */
export function isoWeek(d = new Date()) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()))
  const day = t.getUTCDay() || 7
  t.setUTCDate(t.getUTCDate() + 4 - day)
  const y = t.getUTCFullYear()
  const w = Math.ceil(((t.getTime() - Date.UTC(y, 0, 1)) / 86400000 + 1) / 7)
  return `${y}-W${String(w).padStart(2, '0')}`
}
type LB = { daily: Record<string, Entry[]>; weekly: Record<string, Entry[]> }
const readLB = (): LB => {
  try {
    return { daily: {}, weekly: {}, ...JSON.parse(localStorage.getItem(LB_KEY) || '{}') }
  } catch {
    return { daily: {}, weekly: {} }
  }
}
const rank = (a: Entry, b: Entry) => b.score - a.score || a.ms - b.ms
export function board(kind: 'daily' | 'weekly'): Entry[] {
  const lb = readLB()
  return [...(kind === 'daily' ? (lb.daily[today()] ?? []) : (lb.weekly[isoWeek()] ?? []))].sort(rank)
}
export function submit(kind: 'daily' | 'weekly', e: Entry) {
  const lb = readLB()
  const key = kind === 'daily' ? today() : isoWeek()
  const list = (lb[kind][key] ??= [])
  list.push(e)
  list.sort(rank)
  lb[kind][key] = list.slice(0, 50)
  localStorage.setItem(LB_KEY, JSON.stringify(lb))
}

let loading: Promise<Idiom[]> | null = null
export const loadIdioms = () => (loading ??= fetch('/games/idioms.json').then((r) => r.json() as Promise<Idiom[]>))
