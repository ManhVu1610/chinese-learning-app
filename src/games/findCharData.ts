/**
 * Dữ liệu, chọn màn và tính điểm cho trò Tìm chữ trong chữ (字中找字).
 * Dữ liệu dựng sẵn bởi scripts/build-find-char.mjs → public/games/find-char.json. Mô tả: docs/games/tim-chu.md
 */
import type { StrokeData } from '../lib/strokes'

/** Chữ ẩn: [chữ, strokeSets] — mỗi strokeSet là một nhóm chỉ số nét của chữ gốc ghép thành chữ đó. */
export type HiddenChar = [string, number[][]]

export interface FindCharData {
  /** chữ gốc → [số nét, chữ ẩn[], 1 = có trong từ vựng HSK] */
  puzzles: Record<string, [number, HiddenChar[], number?]>
  /** chữ ẩn → [pinyin, Hán Việt, nghĩa] */
  info: Record<string, [string, string, string]>
}

let loading: Promise<FindCharData> | null = null
export const loadFindChar = () => (loading ??= fetch('/games/find-char.json').then((r) => r.json() as Promise<FindCharData>))

export type Level = 'easy' | 'normal' | 'hard'
export const LEVELS: Level[] = ['easy', 'normal', 'hard']
export const TARGET: Record<Level, number> = { easy: 3, normal: 5, hard: 7 }
export type Rounds = '1' | '3' | '5'
export const ROUND_OPTIONS: Rounds[] = ['1', '3', '5']

/** Kho chữ gốc của một độ khó: đủ số chữ ẩn, số nét hợp mức. Ưu tiên chữ có trong từ vựng HSK. */
export function poolFor(data: FindCharData, level: Level): string[] {
  const need = TARGET[level]
  const fits = ([n, parts]: [number, HiddenChar[], number?]) =>
    parts.length >= need && (level === 'easy' ? n >= 5 && n <= 10 : level === 'normal' ? n >= 6 && n <= 14 : n >= 10)
  const all = Object.entries(data.puzzles).filter(([, p]) => fits(p))
  const common = all.filter(([, p]) => p[2])
  return (common.length >= 30 ? common : all).map(([c]) => c).sort()
}

/** Chọn k chữ khác nhau trong kho bằng hàm ngẫu nhiên cho trước. */
export function pickChars(pool: string[], k: number, rand: () => number = Math.random): string[] {
  const a = [...pool]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a.slice(0, k)
}

/** Hết thưởng thời gian sau 3 phút. */
export const BONUS_SECONDS = 180

/**
 * Điểm một màn (tối đa 1000): tìm chữ tối đa 700, chia đều cho N chữ (chữ dùng trợ giúp = 0);
 * thưởng thời gian tối đa 300, giảm tuyến tính tới 0 sau 3 phút, nhân tỉ lệ số chữ tự tìm.
 */
export function scoreRound(own: number, n: number, ms: number) {
  const k = Math.min(own, n)
  const find = Math.round((700 * k) / n)
  const bonus = k > 0 ? Math.round(300 * Math.max(0, 1 - ms / 1000 / BONUS_SECONDS) * (k / n)) : 0
  return { find, bonus, total: find + bonus }
}

export const setKey = (a: number[]) => [...a].sort((x, y) => x - y).join(',')

type Pt = [number, number]

function resample(pts: number[][], n = 8): Pt[] {
  const seg: number[] = []
  let total = 0
  for (let i = 1; i < pts.length; i++) {
    const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])
    seg.push(d)
    total += d
  }
  if (!total) return Array.from({ length: n }, () => [pts[0][0], pts[0][1]] as Pt)
  const out: Pt[] = []
  for (let k = 0; k < n; k++) {
    let t = (total * k) / (n - 1)
    let i = 0
    while (i < seg.length - 1 && t > seg[i]) t -= seg[i++]
    const r = seg[i] ? Math.min(1, t / seg[i]) : 0
    out.push([pts[i][0] + (pts[i + 1][0] - pts[i][0]) * r, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * r])
  }
  return out
}

/** Đưa nhóm nét về khung đơn vị, co giãn riêng từng trục (thành phần trong chữ ghép thường bị ép dẹt). */
function normalize(strokes: Pt[][]): Pt[][] {
  let x0 = Infinity,
    y0 = Infinity,
    x1 = -Infinity,
    y1 = -Infinity
  for (const s of strokes)
    for (const [x, y] of s) {
      x0 = Math.min(x0, x)
      y0 = Math.min(y0, y)
      x1 = Math.max(x1, x)
      y1 = Math.max(y1, y)
    }
  const w = Math.max(x1 - x0, 60)
  const h = Math.max(y1 - y0, 60)
  return strokes.map((s) => s.map(([x, y]) => [(x - x0) / w, (y - y0) / h] as Pt))
}

/**
 * Độ lệch hình giữa các nét đã chọn của chữ gốc (theo thứ tự nét) và một chữ ẩn: trung bình khoảng cách
 * giữa các điểm của đường giữa nét sau khi chuẩn hoá. Nhỏ hơn ~0.16 là cùng hình.
 */
export function shapeDistance(big: StrokeData, picked: number[], part: StrokeData): number {
  if (picked.length !== part.medians.length || picked.length < 2) return Infinity
  const a = normalize([...picked].sort((x, y) => x - y).map((i) => resample(big.medians[i])))
  const b = normalize(part.medians.map((m) => resample(m)))
  let sum = 0
  for (let i = 0; i < a.length; i++)
    for (let j = 0; j < a[i].length; j++) sum += Math.hypot(a[i][j][0] - b[i][j][0], a[i][j][1] - b[i][j][1])
  return sum / (a.length * a[0].length)
}

export const SHAPE_OK = 0.16

/** Khoảng cách từ điểm tới đường gấp khúc (đường giữa nét). */
export function distToPolyline(x: number, y: number, pts: number[][]) {
  let best = Infinity
  for (let i = 0; i < pts.length; i++) {
    const [ax, ay] = pts[i]
    const [bx, by] = pts[Math.min(i + 1, pts.length - 1)]
    const dx = bx - ax
    const dy = by - ay
    const l = dx * dx + dy * dy
    const t = l ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l)) : 0
    best = Math.min(best, Math.hypot(x - (ax + t * dx), y - (ay + t * dy)))
  }
  return best
}
