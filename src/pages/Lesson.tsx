import clsx from 'clsx'
import { ArrowLeft, ArrowRight, BookOpen, Check, Clock, Dumbbell, Lightbulb, MessagesSquare, ScrollText, Sparkles, type LucideIcon } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import Page from '../components/layout/Page'
import { courseById, findPathLesson, loadLesson, moduleById, type LessonData } from '../courses/data'
import Dialogue from '../courses/lesson/Dialogue'
import { GrammarStep, Lecture } from '../courses/lesson/Explain'
import Practice, { type PracticeResult } from '../courses/lesson/Practice'
import Result from '../courses/lesson/Result'
import { useDisplay } from '../courses/lesson/shared'
import VocabStep from '../courses/lesson/VocabStep'
import { useCourseProgress } from '../courses/progress'
import { stopSpeech } from '../courses/speech'
import { useDictIndex, type WordInfo } from '../courses/ui'
import { recordLesson } from '../lib/studyLog'

const STEPS: { id: string; name: string; icon: LucideIcon }[] = [
  { id: 'dialogue', name: 'Hội thoại', icon: MessagesSquare },
  { id: 'lecture', name: 'Bài giảng', icon: Lightbulb },
  { id: 'grammar', name: 'Ngữ pháp', icon: ScrollText },
  { id: 'vocab', name: 'Từ vựng', icon: BookOpen },
  { id: 'practice', name: 'Luyện tập', icon: Dumbbell },
]

/** Màn hình bài học: 5 bước Hội thoại → Bài giảng → Ngữ pháp → Từ vựng → Luyện tập (bỏ qua được), rồi màn kết quả. */
export default function Lesson() {
  const { courseId, lessonId } = useParams()
  const course = courseById(courseId)
  const [lesson, setLesson] = useState<LessonData | null | undefined>(undefined)
  const [step, setStep] = useState(0)
  const [seen, setSeen] = useState<Set<number>>(new Set([0]))
  const [display, setDisplay] = useDisplay()
  const [result, setResult] = useState<PracticeResult | null>(null)
  const [xpGained, setXpGained] = useState(false)
  const [retry, setRetry] = useState<number[] | undefined>(undefined)
  const [run, setRun] = useState(0)
  const { setCurrent, complete } = useCourseProgress()
  const dict = useDictIndex()
  const found = lessonId ? findPathLesson(lessonId) : null

  useEffect(() => {
    if (!lessonId) return
    setLesson(undefined)
    setStep(0)
    setSeen(new Set([0]))
    setResult(null)
    setRetry(undefined)
    loadLesson(lessonId).then(setLesson)
    return () => stopSpeech()
  }, [lessonId])

  useEffect(() => {
    if (lesson && course) setCurrent(course.id, lesson.module, lesson.id)
  }, [lesson, course, setCurrent])

  // Từ để tách câu khi chạm: từ của bài, tên nhân vật và từ điển HSK.
  const known = useMemo(() => {
    const s = new Set<string>(dict ? dict.keys() : [])
    lesson?.vocab.forEach((v) => s.add(v.hanzi))
    if (lesson) Object.values(lesson.speakers).forEach((sp) => s.add(sp.name))
    return s
  }, [dict, lesson])

  const lookup = useCallback(
    (word: string, pinyin: string): WordInfo => {
      const v = lesson?.vocab.find((x) => x.hanzi === word)
      const d = dict?.get(word)
      if (v) return { hanzi: v.hanzi, pinyin: v.pinyin, hanViet: v.hanViet, vi: v.vi, pos: v.pos, dictId: d?.id }
      const sp = lesson && Object.values(lesson.speakers).find((x) => x.name === word)
      if (sp) return { hanzi: word, pinyin, hanViet: sp.hanViet, vi: `Tên nhân vật: ${sp.hanViet}` }
      if (d) return { hanzi: word, pinyin: d.pinyin, hanViet: d.han_viet, vi: d.meaning_vi, pos: d.word_type, dictId: d.id }
      return { hanzi: word, pinyin, vi: '' }
    },
    [lesson, dict],
  )

  if (!course) return <Navigate to="/courses" replace />
  const module = moduleById(found?.module ?? lesson?.module ?? 'grammar-listen')
  // Module Đọc: bước đầu là bài khóa (một người đọc), không phải hội thoại.
  const isReading = lesson?.module === 'reading'
  const steps = isReading ? STEPS.map((s, i) => (i === 0 ? { ...s, name: 'Bài khóa' } : s)) : STEPS

  const go = (i: number) => {
    stopSpeech()
    setStep(i)
    setSeen((s) => new Set(s).add(i))
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  const finish = (r: PracticeResult) => {
    const pct = r.total ? Math.round((r.correct / r.total) * 100) : 100
    // Ôn lại chỗ sai không tính là học lại cả bài.
    if (!retry) {
      setXpGained(complete(lesson!.id, pct, lesson!.xp))
      // Chuỗi ngày học / mục tiêu hôm nay: chỉ tính khi làm xong cả bài.
      recordLesson(lesson!.id)
    } else setXpGained(false)
    setResult(r)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const title = lesson ? `Bài ${lesson.number}: ${lesson.title}` : found ? `Bài ${found.lesson.number}: ${found.lesson.title}` : 'Bài học'
  const crumbs = [
    { label: course.title, to: `/courses/${course.id}` },
    ...(module ? [{ label: module.name, to: `/courses/${course.id}?m=${module.id}` }] : []),
    { label: title },
  ]

  if (lesson === null)
    return (
      <Page feature="courses" size="narrow" title={title} description="Bài này đang được soạn." crumbs={crumbs}>
        <div className="box flex flex-wrap items-center gap-4 p-6">
          <Clock size={22} />
          <p className="flex-1">Nội dung bài chưa sẵn sàng. Bạn quay lại lộ trình để học bài khác nhé.</p>
          <Link to={`/courses/${course.id}`} className="btn btn-primary px-4 py-2">
            Về lộ trình
          </Link>
        </div>
      </Page>
    )

  return (
    <Page
      feature="courses"
      size="default"
      title={title}
      description={lesson?.desc}
      crumbs={crumbs}
      meta={
        lesson && (
          <>
            <span lang="zh-CN" className="tag bg-sky text-sm">
              {lesson.grammar}
            </span>
            <span className="tag bg-card">
              <Clock size={12} /> {lesson.minutes} phút
            </span>
            <span className="tag bg-sand">
              <Sparkles size={12} /> +{lesson.xp} XP
            </span>
          </>
        )
      }
    >
      {!lesson ? (
        <p className="box p-6 text-center text-ink-soft">Đang tải bài…</p>
      ) : result ? (
        <Result
          lesson={lesson}
          result={result}
          xpGained={xpGained}
          next={found?.next}
          onRetryWrong={() => {
            setRetry(result.wrong)
            setResult(null)
            setRun((n) => n + 1)
            go(4)
          }}
          onRestart={() => {
            setRetry(undefined)
            setResult(null)
            setRun((n) => n + 1)
            setSeen(new Set([0]))
            go(0)
          }}
        />
      ) : (
        <>
          <p className="-mt-2 mb-4 text-sm font-bold text-ink-soft">
            {lesson.dialogue.length} {isReading ? 'câu' : 'hội thoại'} · {lesson.vocab.length} từ · {lesson.exercises.length} bài tập
          </p>

          {/* Thanh các bước (trên điện thoại cuộn ngang, đi tuần tự bằng nút Tiếp) */}
          <nav aria-label="Các bước của bài" className="-mx-1 overflow-x-auto px-1 pb-2 [scrollbar-width:thin]">
            <ol className="flex w-max gap-2 sm:w-full">
              {steps.map((s, i) => {
                const Icon = s.icon
                const done = seen.has(i) && i !== step
                return (
                  <li key={s.id} className="sm:flex-1">
                    <button
                      type="button"
                      onClick={() => go(i)}
                      aria-current={step === i ? 'step' : undefined}
                      className={clsx(
                        'btn min-h-11 w-full px-3 py-1.5 text-sm',
                        step === i ? 'bg-brick text-white' : done ? 'bg-sage' : 'bg-card',
                      )}
                    >
                      <span className="flex h-5 w-5 items-center justify-center rounded-full border-2 border-current text-[11px]">
                        {done ? <Check size={11} /> : i + 1}
                      </span>
                      <Icon size={15} />
                      {s.name}
                    </button>
                  </li>
                )
              })}
            </ol>
          </nav>

          <div className="mt-4">
            {step === 0 && <Dialogue lesson={lesson} display={display} setDisplay={setDisplay} known={known} lookup={lookup} />}
            {step === 1 && <Lecture lesson={lesson} />}
            {step === 2 && <GrammarStep lesson={lesson} display={display} setDisplay={setDisplay} known={known} />}
            {step === 3 && <VocabStep lesson={lesson} display={display} setDisplay={setDisplay} known={known} />}
            {step === 4 && <Practice key={run} exercises={lesson.exercises} only={retry} onFinish={finish} />}
          </div>

          {step < 4 && (
            <div className="mt-6 flex items-center justify-between gap-3">
              <button type="button" className="btn min-h-11 px-4" onClick={() => go(step - 1)} disabled={step === 0}>
                <ArrowLeft size={16} /> {step > 0 ? steps[step - 1].name : 'Quay lại'}
              </button>
              <button type="button" className="btn btn-accent min-h-11 px-5" onClick={() => go(step + 1)}>
                Tiếp: {steps[step + 1].name} <ArrowRight size={16} />
              </button>
            </div>
          )}
        </>
      )}
    </Page>
  )
}
