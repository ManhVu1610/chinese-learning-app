import clsx from 'clsx'
import { ArrowRight, BookMarked, CalendarDays, ClipboardCheck, Flame, GraduationCap, Layers, ScrollText, Sparkles, Star, Trophy, type LucideIcon } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import Page from '../components/layout/Page'
import { courses, READY_LESSONS } from '../courses/data'
import { useCourseProgress } from '../courses/progress'
import { ProgressBar } from '../courses/ui'
import { loadHistory } from '../exam/storage'
import { cardStage, isGrammarId, useFlashcard, type CardStage } from '../hooks/useFlashcard'
import { useGrammarProgress } from '../hooks/useGrammarProgress'
import { useNotebook } from '../hooks/useNotebook'
import { useReviewLog } from '../hooks/useReviewLog'
import { useSavedWords } from '../hooks/useSavedWords'
import { loadPlacement } from '../lib/placement'
import { useStudyStats } from '../lib/studyLog'

const STAGES: { key: CardStage; color: string }[] = [
  { key: 'new', color: 'bg-sky' },
  { key: 'learning', color: 'bg-sand' },
  { key: 'young', color: 'bg-sage' },
  { key: 'mature', color: 'bg-brick' },
]

/** Trang "Tiến độ của tôi": gom chuỗi ngày học, khoá học, flashcard, ngữ pháp, sổ tay và thi thử vào một chỗ. */
export default function Progress() {
  const { t, i18n } = useTranslation()
  const study = useStudyStats()
  const { progress, totalXp, doneCount } = useCourseProgress()
  const fc = useFlashcard()
  const { summary } = useReviewLog('vocab')
  const { learned } = useGrammarProgress()
  const { saved } = useSavedWords()
  const { sets } = useNotebook()
  const [grammarTotal, setGrammarTotal] = useState<number | null>(null)
  useEffect(() => {
    let alive = true
    import('../data/grammar').then((m) => alive && setGrammarTotal(m.grammarPoints.length))
    return () => {
      alive = false
    }
  }, [])
  const exams = useMemo(() => loadHistory().length, [])
  const placement = useMemo(() => loadPlacement(), [])

  const lessonsDone = Object.values(progress.lessons).filter((l) => l.done).length
  const vocabCards = fc.cards.filter((c) => !isGrammarId(c.wordId))
  const stageCount = STAGES.map((s) => ({ ...s, n: vocabCards.filter((c) => cardStage(c) === s.key).length }))
  const known = stageCount.filter((s) => s.key === 'young' || s.key === 'mature').reduce((a, s) => a + s.n, 0)
  const good = summary.ratings.good + summary.ratings.easy
  const accuracy = summary.total ? Math.round((good / summary.total) * 100) : null

  const courseRows = courses.map((c) => {
    const ready = [...READY_LESSONS].filter((id) => id.startsWith(`${c.id}-`)).length
    return { id: c.id, title: c.title, done: doneCount(`${c.id}-`), ready }
  })
  const max30 = Math.max(study.goal, ...study.last30.map((d) => d.points))

  const tiles: { icon: LucideIcon; color: string; label: string; value: string }[] = [
    { icon: Flame, color: 'bg-coral', label: t('progress.streak'), value: t('home.streak_days', { count: study.streak }) },
    { icon: Trophy, color: 'bg-sand', label: t('progress.best_streak'), value: t('home.streak_days', { count: study.bestStreak }) },
    { icon: CalendarDays, color: 'bg-sky', label: t('progress.active_days'), value: String(study.activeDays) },
    { icon: Sparkles, color: 'bg-lilac', label: t('progress.xp'), value: String(totalXp) },
    { icon: GraduationCap, color: 'bg-brick-soft', label: t('progress.lessons_done'), value: String(lessonsDone) },
    { icon: Layers, color: 'bg-sage', label: t('progress.words_known'), value: String(known) },
  ]

  return (
    <Page feature="progress" size="wide">
      <p className="mb-4 text-xs text-ink-muted">{t('progress.local_note')}</p>

      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {tiles.map(({ icon: Icon, color, label, value }) => (
          <li key={label} className="box flex flex-col gap-1 p-3">
            <span className={clsx('sticker w-fit p-1.5', color)}>
              <Icon size={16} />
            </span>
            <span className="text-xs font-bold text-ink-soft">{label}</span>
            <span className="text-xl font-extrabold tabular-nums">{value}</span>
          </li>
        ))}
      </ul>

      {/* 30 ngày qua */}
      <section className="box mt-5 p-5" aria-labelledby="pg-30">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="pg-30" className="text-lg font-extrabold">
            {t('progress.last30')}
          </h2>
          <span className="text-xs text-ink-soft">
            {t('home.goal_rule')} · {t('progress.goal_line', { goal: study.goal })}
          </span>
        </div>
        <ol className="mt-4 flex h-32 items-end gap-[3px]">
          {study.last30.map((d, i) => {
            const h = d.points ? Math.max(6, Math.round((d.points / max30) * 100)) : 2
            return (
              <li
                key={i}
                className="flex h-full flex-1 items-end"
                title={`${d.date.toLocaleDateString(i18n.language)} · ${d.points} ${t('progress.points')}`}
              >
                <span
                  className={clsx(
                    'w-full rounded-t-md border-2 border-b-0',
                    d.points >= study.goal ? 'border-ink bg-brick' : d.points ? 'border-ink bg-coral' : 'border-line bg-paper',
                  )}
                  style={{ height: `${h}%` }}
                />
              </li>
            )
          })}
        </ol>
        <div className="mt-1 flex justify-between text-[10px] font-bold text-ink-muted">
          <span>{study.last30[0].date.toLocaleDateString(i18n.language, { day: 'numeric', month: 'numeric' })}</span>
          <span>{t('progress.today')}</span>
        </div>
      </section>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        {/* Khoá học */}
        <section className="box p-5" aria-labelledby="pg-courses">
          <h2 id="pg-courses" className="text-lg font-extrabold">
            {t('progress.courses')}
          </h2>
          {placement && (
            <p className="mt-1 text-sm text-ink-soft">
              {t('progress.placement', { level: placement.level })}{' '}
              <Link to="/placement" className="font-bold text-brick hover:underline">
                {t('progress.placement_retake')}
              </Link>
            </p>
          )}
          <ul className="mt-3 space-y-2.5">
            {courseRows.map((c) => (
              <li key={c.id}>
                <Link to={`/courses/${c.id}`} className="group block rounded-2xl px-2 py-1 hover:bg-paper">
                  <span className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="font-bold">{c.title}</span>
                    <span className="text-xs text-ink-soft tabular-nums">
                      {c.done}/{c.ready}
                    </span>
                  </span>
                  <ProgressBar value={c.done} max={c.ready} label={c.title} className="mt-1 h-3" />
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <div className="flex flex-col gap-5">
          {/* Flashcard */}
          <section className="box p-5" aria-labelledby="pg-cards">
            <div className="flex items-baseline justify-between gap-2">
              <h2 id="pg-cards" className="text-lg font-extrabold">
                {t('progress.cards')}
              </h2>
              <Link to="/flashcard" className="text-sm font-bold text-brick hover:underline">
                {t('home.open')}
              </Link>
            </div>
            {vocabCards.length ? (
              <>
                <div className="mt-3 flex h-4 overflow-hidden rounded-full border-2 border-ink" role="img" aria-label={t('progress.cards')}>
                  {stageCount.map((s) =>
                    s.n ? <span key={s.key} className={s.color} style={{ width: `${(s.n / vocabCards.length) * 100}%` }} /> : null,
                  )}
                </div>
                <ul className="mt-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
                  {stageCount.map((s) => (
                    <li key={s.key} className="flex items-center gap-1.5">
                      <span className={clsx('h-3 w-3 rounded-full border-2 border-ink', s.color)} />
                      {t(`progress.stage.${s.key}`)}
                      <b className="tabular-nums">{s.n}</b>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="mt-2 text-sm text-ink-soft">{t('progress.no_cards')}</p>
            )}
            <p className="mt-3 text-sm text-ink-soft">
              {t('progress.reviews', { count: summary.total })}
              {accuracy != null && ` · ${t('progress.accuracy', { pct: accuracy })}`}
            </p>
          </section>

          {/* Khác */}
          <section className="box p-5" aria-labelledby="pg-other">
            <h2 id="pg-other" className="text-lg font-extrabold">
              {t('progress.other')}
            </h2>
            <ul className="mt-2">
              {(
                [
                  { icon: ScrollText, color: 'bg-apricot', label: t('home.stat.grammar'), value: grammarTotal ? `${learned.size}/${grammarTotal}` : String(learned.size), to: '/grammar' },
                  { icon: Star, color: 'bg-sand', label: t('home.stat.saved'), value: String(saved.length), to: '/notebook' },
                  { icon: BookMarked, color: 'bg-coral', label: t('home.stat.sets'), value: String(sets.length), to: '/notebook' },
                  { icon: ClipboardCheck, color: 'bg-sky', label: t('progress.exams'), value: String(exams), to: '/test' },
                ] as const
              ).map(({ icon: Icon, color, label, value, to }) => (
                <li key={label}>
                  <Link to={to} className="group flex items-center gap-3 rounded-2xl px-2 py-2 hover:bg-paper">
                    <span className={clsx('sticker shrink-0 p-1.5', color)}>
                      <Icon size={15} />
                    </span>
                    <span className="flex-1 text-sm font-bold">{label}</span>
                    <span className="text-lg font-extrabold tabular-nums">{value}</span>
                    <ArrowRight size={15} className="text-ink-muted transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </Page>
  )
}
