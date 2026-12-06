import { AlertTriangle, Lightbulb } from 'lucide-react'
import type { LessonData } from '../data'
import { DisplayToggles, SentenceRow, type Display } from './shared'

/** Bước 2 – Bài giảng: tối đa 5 ý ngắn bằng tiếng Việt. */
export function Lecture({ lesson }: { lesson: LessonData }) {
  return (
    <section className="box p-5" aria-label="Bài giảng">
      <p className="flex items-center gap-2 text-lg font-extrabold">
        <span className="sticker bg-sand p-1.5">
          <Lightbulb size={16} />
        </span>
        Những điều cần nhớ
      </p>
      <ol className="mt-4 space-y-3">
        {lesson.lecture.slice(0, 5).map((p, i) => (
          <li key={i} className="flex gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-ink bg-sky text-sm font-extrabold">
              {i + 1}
            </span>
            <p className="pt-1 leading-relaxed">{p}</p>
          </li>
        ))}
      </ol>
    </section>
  )
}

/** Bước 3 – Ngữ pháp: thẻ công thức có ví dụ nghe được, hộp "Lưu ý / Lỗi hay gặp". */
export function GrammarStep({
  lesson,
  display,
  setDisplay,
  known,
}: {
  lesson: LessonData
  display: Display
  setDisplay: (d: Display) => void
  known: Set<string>
}) {
  return (
    <div>
      <div className="flex flex-wrap gap-2">
        <DisplayToggles display={display} setDisplay={setDisplay} />
      </div>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        {lesson.grammarPoints.map((g) => (
          <section key={g.formula} className="box flex flex-col p-4">
            <p className="text-xs font-extrabold tracking-wide text-ink-soft uppercase">{g.title}</p>
            <p lang="zh-CN" className="mt-2 rounded-2xl border-2 border-ink bg-sky px-4 py-3 text-center font-kai text-2xl font-bold shadow-block-sm">
              {g.formula}
            </p>
            <div className="mt-3 space-y-2">
              {g.examples.map((e) => (
                <SentenceRow key={e.hanzi} s={e} display={display} known={known} />
              ))}
            </div>
          </section>
        ))}
      </div>
      {lesson.notes.length > 0 && (
        <section className="mt-4 rounded-3xl border-2 border-ink bg-sand p-4 shadow-block" aria-label="Lưu ý">
          <p className="flex items-center gap-2 font-extrabold">
            <AlertTriangle size={18} /> Lưu ý · Lỗi hay gặp
          </p>
          <ul className="mt-2 list-disc space-y-1.5 pl-5">
            {lesson.notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
