import clsx from 'clsx'
import { ArrowRight, Check, GraduationCap, RotateCcw, X } from 'lucide-react'
import { useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import Page from '../components/layout/Page'
import { loadLevel } from '../data/dictionary'
import { loadPlacement, recommendLevel, savePlacement, type PlacementResult } from '../lib/placement'
import type { HSKLevel, Word } from '../types'

/** Mỗi cấp 5 câu; đúng từ 4 câu thì lên cấp tiếp theo. */
const PER_LEVEL = 5
const PASS = 4
const MAX_LEVEL = 9

interface Question {
  word: Word
  options: string[]
  answer: number
}

/** Nghĩa ngắn: phần đầu trước dấu ; để các lựa chọn gọn và dễ so. */
const shortMeaning = (w: Word) => (w.meaning_vi || '').split(/[;；]/)[0].trim()

function shuffle<T>(a: T[]): T[] {
  const r = [...a]
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[r[i], r[j]] = [r[j], r[i]]
  }
  return r
}

/** Tạo câu hỏi cho một cấp: chữ Hán → chọn nghĩa đúng trong 4 nghĩa khác nhau. */
function buildQuestions(words: Word[], n = PER_LEVEL): Question[] {
  const usable = words.filter((w) => shortMeaning(w))
  const picks = shuffle(usable).slice(0, n)
  return picks.map((word) => {
    const right = shortMeaning(word)
    const seen = new Set([right.toLowerCase()])
    const wrong: string[] = []
    for (const w of shuffle(usable)) {
      const m = shortMeaning(w)
      if (w.id === word.id || seen.has(m.toLowerCase())) continue
      seen.add(m.toLowerCase())
      wrong.push(m)
      if (wrong.length === 3) break
    }
    const options = shuffle([right, ...wrong])
    return { word, options, answer: options.indexOf(right) }
  })
}

type Phase = 'intro' | 'loading' | 'quiz' | 'done' | 'error'

/** Bài kiểm tra xếp lớp: làm lần lượt từ HSK 1 lên, dừng ở cấp đầu tiên chưa đạt và gợi ý khoá học nên bắt đầu. */
export default function Placement() {
  const { t } = useTranslation()
  const [phase, setPhase] = useState<Phase>('intro')
  const [level, setLevel] = useState(1)
  const [questions, setQuestions] = useState<Question[]>([])
  const [index, setIndex] = useState(0)
  const [picked, setPicked] = useState<number | null>(null)
  const [correct, setCorrect] = useState(0)
  const [scores, setScores] = useState<PlacementResult['scores']>([])
  const [result, setResult] = useState<PlacementResult | null>(() => loadPlacement())

  const startLevel = useCallback(async (lv: number) => {
    setPhase('loading')
    try {
      const words = await loadLevel('3.0', lv as HSKLevel)
      const qs = buildQuestions(words)
      if (qs.length < PER_LEVEL) throw new Error('not enough words')
      setLevel(lv)
      setQuestions(qs)
      setIndex(0)
      setPicked(null)
      setCorrect(0)
      setPhase('quiz')
    } catch {
      setPhase('error')
    }
  }, [])

  const begin = () => {
    setScores([])
    void startLevel(1)
  }

  const finish = (all: PlacementResult['scores']) => {
    const r: PlacementResult = { level: recommendLevel(all, PASS, MAX_LEVEL), scores: all, at: Date.now() }
    savePlacement(r)
    setResult(r)
    setPhase('done')
  }

  /** Chọn đáp án (-1 = không biết). */
  const choose = (i: number) => {
    if (picked != null) return
    setPicked(i)
    if (i === questions[index].answer) setCorrect((c) => c + 1)
  }

  const next = () => {
    if (picked == null) return
    if (index + 1 < questions.length) {
      setIndex(index + 1)
      setPicked(null)
      return
    }
    // Hết cấp: tính điểm cấp này (correct đã gồm câu cuối vì setCorrect chạy trước khi bấm Tiếp).
    const all = [...scores, { level, correct, total: questions.length }]
    setScores(all)
    if (correct >= PASS && level < MAX_LEVEL) void startLevel(level + 1)
    else finish(all)
  }

  const q = questions[index]

  return (
    <Page feature="placement" size="narrow">
      {phase === 'intro' && (
        <div className="box p-6">
          <p>{t('placement.intro', { per: PER_LEVEL, pass: PASS })}</p>
          <p className="mt-2 text-sm text-ink-soft">{t('placement.intro_hint')}</p>
          {result && (
            <p className="mt-4 rounded-2xl border-2 border-line bg-paper p-3 text-sm">
              {t('placement.last', { level: result.level, date: new Date(result.at).toLocaleDateString() })}{' '}
              <Link to={`/courses/hsk${result.level}`} className="font-bold text-brick hover:underline">
                {t('placement.open_course', { level: result.level })}
              </Link>
            </p>
          )}
          <button type="button" className="btn btn-accent mt-5 min-h-11 px-5" onClick={begin}>
            {result ? t('placement.retake') : t('placement.start')} <ArrowRight size={16} />
          </button>
        </div>
      )}

      {phase === 'loading' && <p className="box p-6 text-center text-ink-soft">{t('common.loading')}</p>}

      {phase === 'error' && (
        <div className="box p-6 text-center">
          <p>{t('placement.error')}</p>
          <button type="button" className="btn mt-4 px-4" onClick={() => void startLevel(level)}>
            <RotateCcw size={16} /> {t('placement.retry')}
          </button>
        </div>
      )}

      {phase === 'quiz' && q && (
        <div className="box p-6">
          <div className="flex items-center justify-between gap-2 text-sm font-bold text-ink-soft">
            <span className="tag bg-sky">HSK {level}</span>
            <span>
              {t('placement.question', { n: index + 1, total: questions.length })}
            </span>
          </div>
          <div className="mt-5 text-center">
            <p lang="zh-CN" className="font-kai text-6xl leading-tight">
              {q.word.hanzi}
            </p>
            <p className="mt-1 text-ink-soft">{q.word.pinyin}</p>
          </div>
          <p className="mt-5 text-sm font-bold">{t('placement.ask')}</p>
          <ul className="mt-2 grid gap-2 sm:grid-cols-2">
            {q.options.map((opt, i) => {
              const state = picked == null ? null : i === q.answer ? 'right' : i === picked ? 'wrong' : null
              return (
                <li key={i}>
                  <button
                    type="button"
                    onClick={() => choose(i)}
                    disabled={picked != null}
                    className={clsx(
                      'btn min-h-12 w-full justify-start px-4 text-left text-sm',
                      state === 'right' && 'bg-sage',
                      state === 'wrong' && 'bg-coral',
                    )}
                  >
                    {state === 'right' && <Check size={16} />}
                    {state === 'wrong' && <X size={16} />}
                    {opt}
                  </button>
                </li>
              )
            })}
          </ul>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <button type="button" className="btn px-4 py-1.5 text-sm" onClick={() => choose(-1)} disabled={picked != null}>
              {t('placement.dont_know')}
            </button>
            <button type="button" className="btn btn-accent min-h-11 px-5" onClick={next} disabled={picked == null}>
              {t('placement.next')} <ArrowRight size={16} />
            </button>
          </div>
        </div>
      )}

      {phase === 'done' && result && (
        <div className="box bg-brick-soft p-6 text-center">
          <span className="sticker mx-auto bg-sand p-3">
            <GraduationCap size={28} />
          </span>
          <h2 className="mt-3 text-2xl font-extrabold">{t('placement.result', { level: result.level })}</h2>
          <p className="mt-1 text-ink-soft">{t('placement.result_hint')}</p>
          <ul className="mx-auto mt-4 flex max-w-md flex-wrap justify-center gap-2">
            {result.scores.map((s) => (
              <li key={s.level} className={clsx('tag', s.correct >= PASS ? 'bg-sage' : 'bg-coral')}>
                HSK {s.level}: {s.correct}/{s.total}
              </li>
            ))}
          </ul>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <Link to={`/courses/hsk${result.level}`} className="btn btn-accent min-h-11 px-5">
              {t('placement.open_course', { level: result.level })} <ArrowRight size={16} />
            </Link>
            <button type="button" className="btn min-h-11 px-5" onClick={begin}>
              <RotateCcw size={16} /> {t('placement.retake')}
            </button>
          </div>
        </div>
      )}
    </Page>
  )
}
