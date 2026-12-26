import clsx from 'clsx'
import { ArrowRight, ChevronRight, Flame, GraduationCap, Layers, PlayCircle, ScrollText, Search, Star, Target, type LucideIcon } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { useCourseProgress, type CourseProgress } from '../courses/progress'
import { featureGroups, visibleFeatures, type Feature } from '../data/features'
import { useFlashcard } from '../hooks/useFlashcard'
import { useGrammarProgress } from '../hooks/useGrammarProgress'
import { useSavedWords } from '../hooks/useSavedWords'
import { GOAL_OPTIONS, useStudyStats } from '../lib/studyLog'

/** Bài mở đầu khi chưa học bài nào. */
const FIRST_LESSON = 'hsk1-grammar-listen-01'

interface NextLesson {
  id: string
  course: string
  module: string
  number: number
  title: string
  courseTitle: string
  moduleName: string
  /** Bài gần nhất đã xong và chưa có bài kế tiếp sẵn sàng: mở lộ trình để chọn */
  done: boolean
}

/**
 * Bài tiếp theo: bài đang học dở; nếu bài đó đã xong thì bài kế tiếp (nếu đã có nội dung);
 * chưa học gì thì bài 1 HSK 1. Trả về null nếu không tìm thấy bài trong lộ trình.
 */
function pickNextLesson(m: typeof import('../courses/data'), p: CourseProgress): NextLesson | null {
  const cur = p.current
  let id = cur?.lesson ?? FIRST_LESSON
  let done = false
  if (cur && p.lessons[cur.lesson]?.done) {
    const after = m.findPathLesson(cur.lesson)?.next
    if (after && m.READY_LESSONS.has(after.id)) id = after.id
    else done = true
  }
  const found = m.findPathLesson(id)
  if (!found) return null
  return {
    id,
    course: found.course,
    module: found.module,
    number: found.lesson.number,
    title: found.lesson.title,
    courseTitle: m.courseById(found.course)?.title ?? '',
    moduleName: m.moduleById(found.module)?.name ?? '',
    done,
  }
}

/**
 * Trang chủ dạng bảng điều khiển:
 *  - Hàng trên: lời chào + ô tra nhanh (trái) và "Hôm nay" (phải): bài tiếp theo, chuỗi ngày học, mục tiêu
 *  - Hàng dưới: 4 nhóm tính năng (data/features.ts), mỗi nhóm một cột
 */
export default function Home() {
  const { t, i18n } = useTranslation()
  const { user } = useAuth()
  const { stats } = useFlashcard()
  const { saved } = useSavedWords()
  const { learned } = useGrammarProgress()
  const { progress: course, totalXp } = useCourseProgress()
  const study = useStudyStats()
  const s = stats()
  // Đường dẫn "Nhóm" ở các trang trỏ về /#nhóm: cuộn tới đúng nhóm.
  const { hash } = useLocation()
  useEffect(() => {
    if (!hash) return
    // Đợi trang chủ vẽ xong rồi mới cuộn.
    const id = setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start' }), 60)
    return () => clearTimeout(id)
  }, [hash])
  // Tổng số bài ngữ pháp: nạp sau để trang chủ không phải tải cả dữ liệu ngữ pháp ngay.
  const [grammarTotal, setGrammarTotal] = useState<number | null>(null)
  useEffect(() => {
    // Tải lúc trình duyệt rảnh, sau khi trang chủ đã hiện xong.
    const load = () => void import('../data/grammar').then((m) => setGrammarTotal(m.grammarPoints.length))
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }
    if (w.requestIdleCallback) w.requestIdleCallback(load, { timeout: 3000 })
    else setTimeout(load, 500)
  }, [])
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const name = user?.displayName?.split(' ').slice(-1)[0]

  const groups = useMemo(() => featureGroups.map((g) => ({ group: g, items: visibleFeatures.filter((f) => f.group === g) })), [])

  // Bài tiếp theo. Dữ liệu lộ trình (~250 KB) chỉ nạp sau khi trang chủ hiện, để trang chủ vẫn nhẹ.
  const [next, setNext] = useState<NextLesson | null | undefined>(undefined)
  useEffect(() => {
    let alive = true
    import('../courses/data').then((m) => alive && setNext(pickNextLesson(m, course)))
    return () => {
      alive = false
    }
  }, [course])
  // Khi chưa tính xong: bài đang học (nếu có) hoặc trang Khoá học.
  const nextTo = next
    ? next.done
      ? `/courses/${next.course}?m=${next.module}`
      : `/courses/${next.course}/${next.id}`
    : course.current
      ? `/courses/${course.current.course}/${course.current.lesson}`
      : '/courses'
  const hasStarted = Boolean(course.current)

  const rows: { key: string; icon: LucideIcon; color: string; value: string; to: string; cta: string }[] = [
    {
      key: 'due',
      icon: Layers,
      color: 'bg-sage',
      value: String(s.due),
      to: '/flashcard',
      cta: s.due ? t('home.review_now') : t('home.add_cards'),
    },
    { key: 'saved', icon: Star, color: 'bg-sand', value: String(saved.length), to: '/notebook', cta: t('home.open') },
    {
      key: 'grammar',
      icon: ScrollText,
      color: 'bg-apricot',
      value: grammarTotal ? `${learned.size}/${grammarTotal}` : String(learned.size),
      to: '/grammar',
      cta: t('home.continue'),
    },
  ]

  const search = (e: React.FormEvent) => {
    e.preventDefault()
    navigate(q.trim() ? `/dictionary?q=${encodeURIComponent(q.trim())}` : '/dictionary')
  }

  const goalPct = Math.min(100, Math.round((study.todayPoints / study.goal) * 100))
  const weekMax = Math.max(study.goal, ...study.last7.map((d) => d.points))

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      {/* Hàng trên: chào + tra nhanh | hôm nay */}
      <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
        <section className="box relative overflow-hidden bg-brick-soft p-6 md:p-8">
          <span aria-hidden="true" className="pointer-events-none absolute -right-10 -bottom-16 h-48 w-48 rounded-full bg-lilac/80" />
          <span aria-hidden="true" className="pointer-events-none absolute top-5 right-6 hidden text-6xl font-bold text-brick/15 sm:block">
            汉语
          </span>
          <div className="relative">
            <p className="text-sm font-bold text-ink-soft">{name ? t('home.hello_name', { name }) : t('home.hello')}</p>
            <h1 className="mt-1 text-3xl font-extrabold tracking-tight md:text-4xl">{t('home.title')}</h1>
            <p className="mt-2 max-w-lg text-ink-soft">{t('home.subtitle')}</p>

            <form onSubmit={search} className="relative mt-5 max-w-lg" role="search">
              <Search size={18} className="absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-muted" />
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={t('home.quick_search')}
                aria-label={t('home.quick_search')}
                className="field pr-24 pl-10"
              />
              <button type="submit" className="btn btn-accent absolute top-1/2 right-1.5 -translate-y-1/2 px-4 py-1.5 text-sm">
                {t('common.search')}
              </button>
            </form>

            <div className="mt-4 flex flex-wrap gap-2">
              <Link to={nextTo} className="btn btn-primary px-4 py-2 text-sm">
                <GraduationCap size={16} />
                {hasStarted ? t('home.continue_course') : t('home.start_course')}
              </Link>
              <Link to="/flashcard" className="btn px-4 py-2 text-sm">
                <Layers size={16} />
                {s.due ? t('home.review_due', { count: s.due }) : t('home.review')}
              </Link>
            </div>

            {/* Số liệu nhanh: thẻ cần ôn, từ đã lưu, ngữ pháp */}
            <ul className="mt-6 grid max-w-lg grid-cols-3 gap-2">
              {rows.map(({ key, icon: Icon, color, value, to, cta }) => (
                <li key={key}>
                  <Link to={to} className="group flex h-full flex-col rounded-2xl border-2 border-ink bg-card p-2.5 hover:bg-paper">
                    <span className="flex items-center justify-between gap-1">
                      <span className={clsx('sticker shrink-0 p-1', color)}>
                        <Icon size={14} />
                      </span>
                      <span className="text-base font-extrabold tabular-nums sm:text-lg">{value}</span>
                    </span>
                    <span className="mt-1.5 block text-xs leading-tight font-bold">{t(`home.stat.${key}`)}</span>
                    <span className="text-[11px] font-bold text-brick">{cta}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="box flex flex-col gap-4 p-5" aria-labelledby="home-today">
          <div className="flex items-baseline justify-between gap-2">
            <h2 id="home-today" className="text-xl font-extrabold">
              {t('home.today')}
            </h2>
            <Link to="/progress" className="text-xs font-bold text-brick hover:underline">
              {t('home.see_progress')}
            </Link>
          </div>

          {/* Bài tiếp theo */}
          <Link to={nextTo} className="group flex items-center gap-3 rounded-2xl border-2 border-ink bg-sand/60 p-3 hover:bg-sand">
            <span className="sticker shrink-0 bg-brick p-2 text-white">
              <PlayCircle size={20} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-bold text-ink-soft">
                {hasStarted ? t('home.next_title') : t('home.next_start')}
                {totalXp > 0 && <span className="ml-2 text-brick">{totalXp} XP</span>}
              </span>
              {next === undefined ? (
                <span aria-busy="true" className="mt-1 block h-4 w-40 animate-pulse rounded-full bg-line" />
              ) : next ? (
                <>
                  <span className="block truncate font-extrabold">
                    Bài {next.number}: {next.title}
                  </span>
                  <span className="block truncate text-xs text-ink-soft">
                    {next.done ? t('home.next_done_all') : `${next.courseTitle} · ${next.moduleName}`}
                  </span>
                </>
              ) : (
                <span className="block font-extrabold">{t('home.next_none')}</span>
              )}
            </span>
            <ArrowRight size={16} className="shrink-0 text-ink-muted transition-transform group-hover:translate-x-0.5" />
          </Link>
          {!hasStarted && (
            <Link to="/placement" className="-mt-2 text-xs font-bold text-brick hover:underline">
              {t('home.placement_cta')}
            </Link>
          )}

          {/* Chuỗi ngày học + mục tiêu hôm nay */}
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl border-2 border-line p-3">
              <p className="flex items-center gap-1.5 text-xs font-bold text-ink-soft">
                <Flame size={14} className={study.studiedToday ? 'text-brick' : 'text-ink-muted'} />
                {t('home.streak')}
              </p>
              <p className="mt-1 text-2xl font-extrabold tabular-nums">{t('home.streak_days', { count: study.streak })}</p>
              <p className="text-[11px] leading-snug text-ink-soft">
                {study.studiedToday ? t('home.streak_hint_today') : study.streak ? t('home.streak_hint_keep') : t('home.streak_hint_none')}
              </p>
            </div>
            <div className="rounded-2xl border-2 border-line p-3">
              <p className="flex items-center gap-1.5 text-xs font-bold text-ink-soft">
                <Target size={14} className={study.goalReached ? 'text-brick' : 'text-ink-muted'} />
                {t('home.goal')}
              </p>
              <p className="mt-1 text-lg font-extrabold tabular-nums">
                {study.goalReached ? t('home.goal_reached') : t('home.goal_points', { done: study.todayPoints, goal: study.goal })}
              </p>
              <div
                role="progressbar"
                aria-label={t('home.goal')}
                aria-valuemin={0}
                aria-valuemax={study.goal}
                aria-valuenow={Math.min(study.todayPoints, study.goal)}
                className="mt-1 h-2.5 overflow-hidden rounded-full border-2 border-ink bg-brick-soft"
              >
                <div className="h-full rounded-full bg-brick transition-[width] duration-300" style={{ width: `${goalPct}%` }} />
              </div>
              <label className="mt-1.5 flex flex-wrap items-center gap-1 text-[11px] text-ink-soft">
                {t('home.goal_choose')}:
                <select
                  value={study.goal}
                  onChange={(e) => study.setGoal(Number(e.target.value))}
                  className="rounded-lg border border-line bg-card px-1 py-0.5 text-[11px] font-bold"
                >
                  {GOAL_OPTIONS.map((n) => (
                    <option key={n} value={n}>
                      {t('home.goal_option', { count: n })}
                    </option>
                  ))}
                </select>
              </label>
              <p className="mt-0.5 text-[10px] leading-snug text-ink-muted">{t('home.goal_rule')}</p>
            </div>
          </div>

          {/* 7 ngày qua: cột cao theo điểm, vạch mục tiêu */}
          <div aria-label={t('home.week')}>
            <p className="text-xs font-bold text-ink-soft">{t('home.week')}</p>
            <ol className="mt-1.5 grid h-16 grid-cols-7 items-end gap-1.5">
              {study.last7.map((d, i) => {
                const h = d.points ? Math.max(12, Math.round((d.points / weekMax) * 100)) : 4
                const isToday = i === study.last7.length - 1
                return (
                  <li key={i} className="flex h-full flex-col items-center justify-end gap-0.5" title={`${d.date.toLocaleDateString()} · ${d.points}`}>
                    <span
                      className={clsx(
                        'w-full rounded-md border-2 border-ink',
                        d.points >= study.goal ? 'bg-brick' : d.points ? 'bg-coral' : 'border-line bg-paper',
                      )}
                      style={{ height: `${h}%` }}
                    />
                    <span className={clsx('text-[10px] font-bold', isToday ? 'text-ink' : 'text-ink-muted')}>
                      {d.date.toLocaleDateString(i18n.language, { weekday: 'narrow' })}
                    </span>
                  </li>
                )
              })}
            </ol>
          </div>
        </section>
      </div>

      {/* Hàng dưới: 4 nhóm, mỗi nhóm một ô */}
      <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {groups.map(({ group, items }) => (
          <section key={group} id={group} className="box flex scroll-mt-24 flex-col p-4" aria-labelledby={`home-${group}`}>
            <h2 id={`home-${group}`} className="flex items-baseline justify-between gap-2 text-lg font-extrabold">
              {t(`home.group.${group}`)}
              <span className="text-xs font-semibold text-ink-muted">{items.length}</span>
            </h2>
            <p className="text-xs text-ink-soft">{t(`home.group.${group}_hint`)}</p>
            <ul className="mt-3 flex-1 space-y-1">
              {items.map((f) => (
                <li key={f.key}>
                  <FeatureRow feature={f} />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  )
}

function FeatureRow({ feature: f }: { feature: Feature }) {
  const { t } = useTranslation()
  const Icon = f.icon
  return (
    <Link to={f.to} className="group flex items-start gap-3 rounded-2xl px-2 py-2 hover:bg-paper">
      <span className={clsx('sticker mt-0.5 shrink-0 p-1.5', f.color)}>
        <Icon size={16} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-1.5 text-sm font-extrabold">
          {t(f.label)}
          {f.soon && <span className="tag bg-paper px-1.5 text-[10px]">{t('home.soon')}</span>}
        </span>
        <span className="block text-xs leading-snug text-ink-soft">{t(f.desc)}</span>
      </span>
      <ChevronRight size={15} className="mt-1 shrink-0 text-ink-muted transition-transform group-hover:translate-x-0.5" />
    </Link>
  )
}
