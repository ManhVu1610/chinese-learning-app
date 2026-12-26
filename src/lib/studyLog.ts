import { useCallback, useEffect, useMemo, useState } from 'react'

/**
 * Chuỗi ngày học và mục tiêu mỗi ngày.
 *
 * Nguồn dữ liệu (chỉ trên trình duyệt này):
 *  - Bài học xong: localStorage 'lesson_log_v1' (ghi ở đây, khi học xong một bài).
 *  - Lượt ôn thẻ: localStorage 'srs_log_v1' (useReviewLog ghi, ở đây chỉ đọc).
 * Một ngày được tính là "có học" khi có ít nhất 1 bài xong hoặc 1 lượt ôn thẻ.
 * Điểm trong ngày: 1 bài = 10 điểm, 1 lượt ôn thẻ = 1 điểm.
 * Ngày tính theo giờ máy (0h địa phương), dùng khoá "YYYY-M-D" nên không lệch khi đổi giờ mùa hè.
 */
const LESSON_KEY = 'lesson_log_v1'
const REVIEW_KEY = 'srs_log_v1'
const GOAL_KEY = 'study_goal_v1'
const EVENT = 'study_log_change'
const REVIEW_EVENT = 'srs_log_change'
const MAX_LESSONS = 3000

export const LESSON_POINTS = 10
export const GOAL_OPTIONS = [10, 20, 30, 50] as const
const DEFAULT_GOAL = 20

interface LessonEntry {
  t: number
  id: string
}

const readArray = <T,>(key: string): T[] => {
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? '[]')
    return Array.isArray(v) ? v : []
  } catch {
    return []
  }
}

const readGoal = (): number => {
  const n = Number(localStorage.getItem(GOAL_KEY))
  return (GOAL_OPTIONS as readonly number[]).includes(n) ? n : DEFAULT_GOAL
}

/** Khoá ngày theo giờ máy. */
export const dayKey = (t: number | Date) => {
  const d = new Date(t)
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`
}

/** Ghi nhận học xong một bài (gọi mỗi lần hoàn thành, kể cả học lại). */
export function recordLesson(id: string) {
  try {
    const next = [...readArray<LessonEntry>(LESSON_KEY), { t: Date.now(), id }].slice(-MAX_LESSONS)
    localStorage.setItem(LESSON_KEY, JSON.stringify(next))
  } catch {
    /* bộ nhớ đầy hoặc bị chặn: bỏ qua */
  }
  window.dispatchEvent(new Event(EVENT))
}

/** Số ngày liên tiếp có học, tính tới hôm nay (hoặc tới hôm qua nếu hôm nay chưa học). */
export function computeStreak(days: Set<string>, now = new Date()): number {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  if (!days.has(dayKey(d))) d.setDate(d.getDate() - 1)
  let streak = 0
  while (days.has(dayKey(d))) {
    streak++
    d.setDate(d.getDate() - 1)
  }
  return streak
}

/** Chuỗi ngày học, điểm hôm nay và 7 ngày gần nhất; tự cập nhật khi có bài/thẻ mới (kể cả ở tab khác). */
export function useStudyStats() {
  const [lessons, setLessons] = useState(() => readArray<LessonEntry>(LESSON_KEY))
  const [reviews, setReviews] = useState(() => readArray<{ t: number }>(REVIEW_KEY))
  const [goal, setGoalState] = useState(readGoal)
  // Đổi ngày khi tab mở qua đêm: tính lại lúc quay lại tab.
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const syncLessons = () => setLessons(readArray(LESSON_KEY))
    const syncReviews = () => setReviews(readArray(REVIEW_KEY))
    const onStorage = (e: StorageEvent) => {
      if (e.key === LESSON_KEY) syncLessons()
      else if (e.key === REVIEW_KEY) syncReviews()
      else if (e.key === GOAL_KEY) setGoalState(readGoal())
    }
    const onVisible = () => document.visibilityState === 'visible' && setNow(Date.now())
    window.addEventListener(EVENT, syncLessons)
    window.addEventListener(REVIEW_EVENT, syncReviews)
    window.addEventListener('storage', onStorage)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.removeEventListener(EVENT, syncLessons)
      window.removeEventListener(REVIEW_EVENT, syncReviews)
      window.removeEventListener('storage', onStorage)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [])

  const setGoal = useCallback((n: number) => {
    if (!(GOAL_OPTIONS as readonly number[]).includes(n)) return
    try {
      localStorage.setItem(GOAL_KEY, String(n))
    } catch {
      /* bỏ qua */
    }
    setGoalState(n)
  }, [])

  const stats = useMemo(() => {
    const points = new Map<string, number>()
    const add = (t: number, p: number) => {
      if (typeof t !== 'number' || !Number.isFinite(t)) return
      const k = dayKey(t)
      points.set(k, (points.get(k) ?? 0) + p)
    }
    for (const e of lessons) add(e.t, LESSON_POINTS)
    for (const e of reviews) add(e.t, 1)
    const today = dayKey(now)
    const todayLessons = lessons.filter((e) => dayKey(e.t) === today).length
    const todayReviews = reviews.filter((e) => dayKey(e.t) === today).length
    const todayPoints = points.get(today) ?? 0
    const base = new Date(now)
    const lastDays = (n: number) =>
      Array.from({ length: n }, (_, i) => {
        const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() - (n - 1 - i))
        return { date: d, points: points.get(dayKey(d)) ?? 0 }
      })
    const days = new Set(points.keys())
    // Chuỗi dài nhất từng có: duyệt các ngày có học theo thứ tự thời gian.
    let best = 0
    let run = 0
    let prev: Date | null = null
    const sorted = [...days]
      .map((k) => {
        const [y, m, d] = k.split('-').map(Number)
        return new Date(y, m - 1, d)
      })
      .sort((a, b) => a.getTime() - b.getTime())
    for (const d of sorted) {
      const expected = prev ? new Date(prev.getFullYear(), prev.getMonth(), prev.getDate() + 1) : null
      run = expected && dayKey(expected) === dayKey(d) ? run + 1 : 1
      best = Math.max(best, run)
      prev = d
    }
    return {
      streak: computeStreak(days, new Date(now)),
      bestStreak: best,
      activeDays: days.size,
      totalLessons: lessons.length,
      studiedToday: todayPoints > 0,
      todayPoints,
      todayLessons,
      todayReviews,
      last7: lastDays(7),
      last30: lastDays(30),
    }
  }, [lessons, reviews, now])

  return { ...stats, goal, setGoal, goalReached: stats.todayPoints >= goal }
}
