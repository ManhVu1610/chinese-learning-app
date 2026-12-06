import { useCallback, useEffect, useState } from 'react'

/**
 * Tiến độ khóa học, lưu trong localStorage 'course_progress' (đồng bộ giữa các tab):
 *  - lessons[id]: đã xong, điểm tốt nhất (%), XP đã nhận, lần học gần nhất
 *  - current: bài đang học gần nhất (cho thẻ "Đang học" / nút "Học tiếp")
 */
const KEY = 'course_progress'
const EVENT = 'course_progress_change'

export interface LessonProgress {
  done: boolean
  best: number
  xp: number
  at: number
  /** Số lần học xong */
  runs: number
}
export interface CourseProgress {
  lessons: Record<string, LessonProgress>
  current: { course: string; module: string; lesson: string } | null
}

const empty: CourseProgress = { lessons: {}, current: null }

const read = (): CourseProgress => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    return v && typeof v === 'object' ? { lessons: v.lessons ?? {}, current: v.current ?? null } : empty
  } catch {
    return empty
  }
}
const write = (p: CourseProgress) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(p))
  } catch {
    /* bộ nhớ đầy hoặc bị chặn: bỏ qua */
  }
  window.dispatchEvent(new Event(EVENT))
}

export function useCourseProgress() {
  const [progress, setProgress] = useState<CourseProgress>(read)

  useEffect(() => {
    const sync = () => setProgress(read())
    const onStorage = (e: StorageEvent) => e.key === KEY && sync()
    window.addEventListener(EVENT, sync)
    window.addEventListener('storage', onStorage)
    return () => {
      window.removeEventListener(EVENT, sync)
      window.removeEventListener('storage', onStorage)
    }
  }, [])

  /** Đánh dấu đang học bài này (mở bài). */
  const setCurrent = useCallback((course: string, module: string, lesson: string) => {
    const p = read()
    write({ ...p, current: { course, module, lesson } })
  }, [])

  /** Học xong một bài: lưu điểm tốt nhất, cộng XP lần đầu hoàn thành. */
  const complete = useCallback((lesson: string, score: number, xp: number) => {
    const p = read()
    const prev = p.lessons[lesson]
    const next: LessonProgress = {
      done: true,
      best: Math.max(prev?.best ?? 0, score),
      xp: prev?.done ? prev.xp : xp,
      at: Date.now(),
      runs: (prev?.runs ?? 0) + 1,
    }
    write({ ...p, lessons: { ...p.lessons, [lesson]: next } })
    return !prev?.done
  }, [])

  const isDone = useCallback((id: string) => Boolean(progress.lessons[id]?.done), [progress])
  const doneCount = useCallback(
    (prefix: string) => Object.entries(progress.lessons).filter(([id, l]) => l.done && id.startsWith(prefix)).length,
    [progress],
  )
  const totalXp = Object.values(progress.lessons).reduce((s, l) => s + (l.xp || 0), 0)

  return { progress, setCurrent, complete, isDone, doneCount, totalXp }
}
