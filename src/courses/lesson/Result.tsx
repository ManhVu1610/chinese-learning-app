import clsx from 'clsx'
import { ArrowRight, Check, Plus, RotateCcw, Sparkles, Trophy } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { READY_LESSONS, type LessonData, type PathLesson } from '../data'
import { useAddToReview } from '../ui'
import type { PracticeResult } from './Practice'

/** Màn hình cuối bài: độ chính xác, XP, từ mới đã nạp, từ cần ôn và các nút đi tiếp. */
export default function Result({
  lesson,
  result,
  xpGained,
  next,
  onRetryWrong,
  onRestart,
}: {
  lesson: LessonData
  result: PracticeResult
  xpGained: boolean
  next?: PathLesson
  onRetryWrong: () => void
  onRestart: () => void
}) {
  const review = useAddToReview()
  const [added, setAdded] = useState<number | null>(null)
  const pct = result.total ? Math.round((result.correct / result.total) * 100) : 100
  // Từ cần ôn: từ của bài xuất hiện trong các câu làm sai.
  // Từ dài: có trong câu hỏi/đáp án là tính; chữ đơn: chỉ tính khi chính nó là đáp án (ô điền, ô sắp xếp, ô ghép).
  const sentences: string[] = []
  const keys = new Set<string>()
  for (const i of result.wrong) {
    const e = lesson.exercises[i]
    if (e.type === 'listen-choice') sentences.push(e.audio)
    else if (e.type === 'choice') sentences.push(e.prompt, e.options[e.answer])
    else if (e.type === 'fill') keys.add(e.options[e.answer])
    else if (e.type === 'order') e.tokens.forEach((tk) => keys.add(tk))
    else if (e.type === 'match') e.pairs.forEach(([h]) => keys.add(h))
    else keys.add(e.hanzi)
  }
  const toReview = lesson.vocab.filter((v) => keys.has(v.hanzi) || ([...v.hanzi].length > 1 && sentences.some((s) => s.includes(v.hanzi))))
  const nextReady = next && READY_LESSONS.has(next.id)

  return (
    <div className="mx-auto max-w-2xl">
      <section className="box relative overflow-hidden bg-brick-soft p-6 text-center">
        <span className="sticker mx-auto bg-sand p-3">
          <Trophy size={28} />
        </span>
        <h2 className="mt-3 text-2xl font-extrabold">Hoàn thành bài {lesson.number}!</h2>
        <p className="text-ink-soft">{lesson.title}</p>
        <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ['Chính xác', `${pct}%`],
            ['XP', xpGained ? `+${lesson.xp}` : 'Đã nhận'],
            ['Từ mới đã nạp', String(lesson.vocab.length)],
            ['Từ cần ôn', String(toReview.length)],
          ].map(([k, v]) => (
            <div key={k} className="rounded-2xl border-2 border-ink bg-card px-2 py-2">
              <dt className="text-[11px] font-bold text-ink-soft">{k}</dt>
              <dd className="text-xl font-extrabold tabular-nums">{v}</dd>
            </div>
          ))}
        </dl>
        {toReview.length > 0 && (
          <p className="mt-4 flex flex-wrap items-center justify-center gap-1.5 text-sm">
            <span className="font-bold">Nên ôn:</span>
            {toReview.map((v) => (
              <span key={v.hanzi} lang="zh-CN" className="tag bg-sand font-kai text-base">
                {v.hanzi}
              </span>
            ))}
          </p>
        )}
      </section>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        {nextReady ? (
          <Link to={`/courses/${lesson.course}/${next!.id}`} className="btn btn-accent min-h-12 px-5">
            Bài tiếp theo <ArrowRight size={16} />
          </Link>
        ) : (
          <Link to={`/courses/${lesson.course}?m=${lesson.module}`} className="btn btn-accent min-h-12 px-5">
            {next ? `Bài ${next.number} đang soạn · Về lộ trình` : 'Về lộ trình'} <ArrowRight size={16} />
          </Link>
        )}
        <button type="button" className="btn min-h-12 px-5" onClick={onRetryWrong} disabled={!result.wrong.length}>
          <RotateCcw size={16} />
          {result.wrong.length ? `Ôn lại chỗ sai (${result.wrong.length})` : 'Không có câu sai'}
        </button>
        <button
          type="button"
          className={clsx('btn min-h-12 px-5', added != null && 'bg-sage')}
          disabled={!review.ready}
          onClick={() => setAdded(review.add(lesson.vocab.map((v) => v.hanzi)))}
        >
          {added != null ? <Check size={16} /> : <Plus size={16} />}
          {added != null ? (added ? `Đã thêm ${added} từ vào ôn tập` : 'Cả bài đã có trong ôn tập') : 'Thêm cả bài vào ôn tập'}
        </button>
        <button type="button" className="btn min-h-12 px-5" onClick={onRestart}>
          <Sparkles size={16} /> Học lại bài này
        </button>
      </div>
    </div>
  )
}
