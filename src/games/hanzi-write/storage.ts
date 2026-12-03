/** Lưu cấu hình, XP, chuỗi ngày và từ hay sai của trò Luyện viết chữ Hán (localStorage, có thể thay bằng API sau). */
import type { SourceTab } from './data'

export type Difficulty = 'trace' | 'faint' | 'blank'

export interface Config {
  tab: SourceTab
  /** Bộ từ vựng HSK của tab Cấp HSK (mặc định 3.0) */
  hsk?: '2.0' | '3.0'
  level: number
  topic: string
  radical: number
  lesson: number
  set: string
  /** Thu hẹp theo chủ đề lớn ('' = tất cả) */
  narrow: string
  difficulty: Difficulty
  countdown: boolean
  pinyin: boolean
}

const CFG = 'hw_config'
const XP = 'hw_xp'
const STREAK = 'hw_streak'
const WEAK = 'hw_weak'
const MUTE = 'hw_muted'

export const defaultConfig: Config = {
  tab: 'hsk',
  level: 1,
  topic: 'family',
  radical: 1,
  lesson: 1,
  set: '',
  narrow: '',
  difficulty: 'blank',
  countdown: true,
  pinyin: true,
}

const read = <T,>(key: string, fallback: T): T => {
  try {
    const raw = localStorage.getItem(key)
    return raw === null ? fallback : (JSON.parse(raw) as T)
  } catch {
    return fallback
  }
}
const write = (key: string, v: unknown) => localStorage.setItem(key, JSON.stringify(v))

export const loadConfig = (): Config => ({ ...defaultConfig, ...read<Partial<Config>>(CFG, {}) })
export const saveConfig = (c: Config) => write(CFG, c)

export const loadXp = () => read<number>(XP, 0)
export const loadMuted = () => read<boolean>(MUTE, false)
export const saveMuted = (m: boolean) => write(MUTE, m)

const today = () => new Date().toLocaleDateString('sv') // yyyy-mm-dd theo giờ máy

export function loadStreak(): number {
  const s = read<{ last: string; count: number } | null>(STREAK, null)
  if (!s) return 0
  const diff = (Date.parse(today()) - Date.parse(s.last)) / 86400000
  return diff <= 1 ? s.count : 0
}

/** Cộng XP và cập nhật chuỗi ngày sau một lượt; trả về { xp, streak } mới. */
export function addProgress(xpGain: number) {
  const xp = loadXp() + xpGain
  write(XP, xp)
  const s = read<{ last: string; count: number } | null>(STREAK, null)
  const t = today()
  let count = 1
  if (s) {
    const diff = Math.round((Date.parse(t) - Date.parse(s.last)) / 86400000)
    count = diff === 0 ? s.count : diff === 1 ? s.count + 1 : 1
  }
  write(STREAK, { last: t, count })
  return { xp, streak: count }
}

/** Từ hay sai: chữ Hán → điểm yếu (tăng khi được ít sao, giảm khi viết tốt). */
export const loadWeak = () => read<Record<string, number>>(WEAK, {})
export function recordWeak(results: { hanzi: string; stars: number }[]) {
  const w = loadWeak()
  for (const r of results) {
    const v = (w[r.hanzi] ?? 0) + (r.stars >= 3 ? -1 : r.stars === 2 ? 0 : 2 - r.stars)
    if (v > 0) w[r.hanzi] = Math.min(v, 9)
    else delete w[r.hanzi]
  }
  write(WEAK, w)
}
