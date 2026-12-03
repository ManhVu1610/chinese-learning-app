/**
 * Máy trạng thái của trò Luyện viết chữ Hán:
 *   setup → loading → playing ⇄ paused → word-result → (từ tiếp) playing … → finished
 * Mỗi lượt 8 từ; mỗi từ viết lần lượt từng chữ bằng HanziWriter (WritingBoard báo nét đúng / sai / xong chữ).
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { fetchStrokes, type StrokeData } from '../../lib/strokes'
import type { Word } from '../../types'
import { onlyHanText, shuffle } from '../util'
import { addProgress, loadWeak, recordWeak } from './storage'

export const WORDS_PER_ROUND = 8
export const MAX_STARS = 3
export const XP_PER_STAR = 5

export type Status = 'setup' | 'loading' | 'playing' | 'paused' | 'word-result' | 'finished'

export interface Item {
  word: Word
  chars: string[]
  data: StrokeData[]
  totalStrokes: number
}

export interface WordResult {
  word: Word
  stars: number
  /** Bỏ qua hoặc hết giờ */
  missed: boolean
  hints: number
  mistakes: number
}

/** Giới hạn thời gian của một từ theo tổng số nét: ~8 s + 3 s/nét, tối thiểu 20 s. */
export const timeLimitFor = (strokes: number) => Math.max(20, 8 + 3 * strokes)

/** Chọn tối đa 8 từ: ưu tiên vài từ hay sai, còn lại ngẫu nhiên; chỉ lấy từ mà mọi chữ đều có dữ liệu nét. */
async function pickItems(pool: Word[], n = WORDS_PER_ROUND): Promise<Item[]> {
  const weak = loadWeak()
  const usable = pool.filter((w) => {
    const k = onlyHanText(w.hanzi)
    return k.length >= 1 && k.length <= 4
  })
  const weakOnes = shuffle(usable.filter((w) => weak[onlyHanText(w.hanzi)])).slice(0, 3)
  const rest = shuffle(usable.filter((w) => !weakOnes.includes(w)))
  const order = [...weakOnes, ...rest]
  const out: Item[] = []
  for (let i = 0; i < order.length && out.length < n; i += 12) {
    const batch = order.slice(i, i + 12)
    const loaded = await Promise.all(
      batch.map(async (word) => {
        const chars = [...onlyHanText(word.hanzi)]
        const data = await Promise.all(chars.map((c) => fetchStrokes(c)))
        if (data.some((d) => !d)) return null // thiếu dữ liệu nét: loại khỏi trò
        const ok = data as StrokeData[]
        return { word, chars, data: ok, totalStrokes: ok.reduce((s, d) => s + d.strokes.length, 0) }
      }),
    )
    for (const it of loaded) if (it && out.length < n) out.push(it)
  }
  return shuffle(out)
}

export function useGame({ countdown, muted }: { countdown: boolean; muted: boolean }) {
  const [status, setStatus] = useState<Status>('setup')
  const [items, setItems] = useState<Item[]>([])
  const [index, setIndex] = useState(0)
  const [charIdx, setCharIdx] = useState(0)
  const [hints, setHints] = useState(0)
  const [mistakes, setMistakes] = useState<number[]>([])
  const [revealFrom, setRevealFrom] = useState<number | null>(null)
  const [timeLeft, setTimeLeft] = useState(0)
  const [results, setResults] = useState<WordResult[]>([])
  const [progress, setProgress] = useState<{ xp: number; streak: number } | null>(null)
  const poolRef = useRef<Word[]>([])
  const resultsRef = useRef<WordResult[]>([])
  useEffect(() => {
    resultsRef.current = results
  }, [results])
  const timers = useRef<number[]>([])
  const later = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms))
  const clearLater = () => {
    timers.current.forEach(clearTimeout)
    timers.current = []
  }
  useEffect(() => clearLater, [])

  const item = items[index] as Item | undefined
  const timeLimit = item ? timeLimitFor(item.totalStrokes) : 0
  const totalStars = results.reduce((s, r) => s + r.stars, 0)
  const revealing = revealFrom !== null

  const beginWord = useCallback((it: Item | undefined) => {
    setCharIdx(0)
    setHints(0)
    setMistakes(it ? it.chars.map(() => 0) : [])
    setRevealFrom(null)
    setTimeLeft(it ? timeLimitFor(it.totalStrokes) : 0)
  }, [])

  const startWith = useCallback(
    async (pool: Word[]) => {
      clearLater()
      poolRef.current = pool
      setStatus('loading')
      setResults([])
      setProgress(null)
      const picked = await pickItems(pool)
      setItems(picked)
      setIndex(0)
      beginWord(picked[0])
      setStatus(picked.length ? 'playing' : 'setup')
      return picked.length
    },
    [beginWord],
  )

  // Đồng hồ đếm ngược (dừng khi tạm dừng, đang hiện đáp án hoặc tắt đếm ngược).
  useEffect(() => {
    if (status !== 'playing' || !countdown || revealing) return
    const id = window.setInterval(() => setTimeLeft((t) => Math.max(0, +(t - 0.25).toFixed(2))), 250)
    return () => clearInterval(id)
  }, [status, countdown, revealing, index])

  const finishWord = useCallback(
    (stars: number, missed: boolean) => {
      if (!item) return
      const r: WordResult = { word: item.word, stars, missed, hints, mistakes: mistakes.reduce((a, b) => a + b, 0) }
      setResults((list) => [...list, r])
      setStatus('word-result')
      later(() => {
        const next = index + 1
        if (next < items.length) {
          setIndex(next)
          beginWord(items[next])
          setStatus('playing')
        } else {
          const all = resultsRef.current
          const gained = all.reduce((s, x) => s + x.stars, 0) * XP_PER_STAR
          setProgress(addProgress(gained))
          recordWeak(all.map((x) => ({ hanzi: onlyHanText(x.word.hanzi), stars: x.stars })))
          setStatus('finished')
        }
      }, 1200)
    },
    [item, hints, mistakes, index, items, beginWord],
  )

  /** Hiện đáp án (Bỏ qua / hết giờ): viết mẫu các chữ còn lại, từ được 0★. */
  const reveal = useCallback(() => {
    if (status !== 'playing' || revealing || !item) return
    setRevealFrom(charIdx)
  }, [status, revealing, item, charIdx])

  // Hết giờ → hiện đáp án.
  useEffect(() => {
    if (countdown && status === 'playing' && !revealing && item && timeLeft <= 0 && timeLimit > 0) reveal()
  }, [timeLeft, countdown, status, revealing, item, timeLimit, reveal])

  const onRevealDone = useCallback(() => {
    if (!item) return
    if (charIdx < item.chars.length - 1) later(() => setCharIdx((c) => c + 1), 250)
    else later(() => finishWord(0, true), 350)
  }, [item, charIdx, finishWord])

  const onMistake = useCallback(() => {
    setMistakes((m) => m.map((v, i) => (i === charIdx ? v + 1 : v)))
  }, [charIdx])

  const onCharComplete = useCallback(() => {
    if (!item || revealing) return
    if (charIdx < item.chars.length - 1) {
      later(() => setCharIdx((c) => c + 1), 550)
      return
    }
    let stars = MAX_STARS - hints
    if (mistakes.some((m) => m >= 3)) stars -= 1
    if (countdown && timeLeft < timeLimit * 0.2) stars -= 1
    finishWord(Math.max(0, Math.min(MAX_STARS, Math.round(stars))), false)
  }, [item, revealing, charIdx, hints, mistakes, countdown, timeLeft, timeLimit, finishWord])

  const takeHint = useCallback(() => {
    if (status !== 'playing' || revealing) return false
    setHints((h) => h + 1)
    return true
  }, [status, revealing])

  const pause = useCallback(() => setStatus((s) => (s === 'playing' ? 'paused' : s)), [])
  const resume = useCallback(() => setStatus((s) => (s === 'paused' ? 'playing' : s)), [])
  const exit = useCallback(() => {
    clearLater()
    setStatus('setup')
  }, [])

  const replay = useCallback(() => startWith(poolRef.current), [startWith])
  const wrongWords = results.filter((r) => r.missed || r.stars < 2).map((r) => r.word)
  const retryWrong = useCallback(async () => {
    clearLater()
    const list = results.filter((r) => r.missed || r.stars < 2).map((r) => r.word)
    if (!list.length) return
    setStatus('loading')
    setResults([])
    setProgress(null)
    const picked = await pickItems(list, list.length)
    setItems(picked)
    setIndex(0)
    beginWord(picked[0])
    setStatus(picked.length ? 'playing' : 'setup')
  }, [results, beginWord])

  return {
    status,
    items,
    index,
    item,
    charIdx,
    hints,
    mistakes,
    revealFrom,
    revealing,
    timeLeft,
    timeLimit,
    results,
    totalStars,
    progress,
    muted,
    wrongWords,
    startWith,
    reveal,
    onRevealDone,
    onMistake,
    onCharComplete,
    takeHint,
    pause,
    resume,
    exit,
    replay,
    retryWrong,
  }
}

export type Game = ReturnType<typeof useGame>
