import clsx from 'clsx'
import {
  ArrowRight,
  BookHeart,
  BookOpen,
  Brush,
  Check,
  ClipboardCheck,
  Clock,
  Layers,
  Lock,
  Play,
  RotateCcw,
  ScrollText,
  Sparkles,
  type LucideIcon,
} from 'lucide-react'
import { useState } from 'react'
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import Page from '../components/layout/Page'
import {
  courseById,
  courseExtras,
  isCourseComingSoon,
  loadLesson,
  moduleColor,
  modulePath,
  modules,
  READY_LESSONS,
  stageById,
  stageColor,
  type ModuleId,
  type PathLesson,
} from '../courses/data'
import { useCourseProgress } from '../courses/progress'
import { ProgressBar, useAddToReview } from '../courses/ui'

const fmt = (n: number) => n.toLocaleString('vi-VN')

type LevelTab = 'vocab' | 'grammar' | 'hanzi' | 'reading' | 'exam'
const LEVEL_TABS: { id: LevelTab; name: string; icon: LucideIcon; to: string; text: string }[] = [
  { id: 'vocab', name: 'Từ vựng', icon: BookOpen, to: '/vocabulary', text: 'Danh sách từ vựng HSK 3.0 của cấp này, kèm pinyin, Hán Việt, nghĩa và câu ví dụ.' },
  { id: 'grammar', name: 'Ngữ pháp', icon: ScrollText, to: '/grammar', text: 'Các chủ điểm ngữ pháp theo cấp, có công thức, ví dụ và bài luyện.' },
  { id: 'hanzi', name: 'Chữ Hán', icon: Brush, to: '/strokes', text: 'Xem thứ tự nét và tập viết lại từng chữ của cấp này.' },
  { id: 'reading', name: 'Bài khóa', icon: BookHeart, to: '/stories', text: 'Đọc truyện ngắn theo cấp HSK, có pinyin, nghĩa và nghe đọc.' },
  { id: 'exam', name: 'Thi thử', icon: ClipboardCheck, to: '/test', text: 'Đề thi đúng cấu trúc, đếm giờ và chấm điểm ngay.' },
]
const WIND = [0, 36, 64, 36, 0, -0] // độ lệch (px) của các nút để lộ trình uốn lượn

/** Trang một khóa: tổng quan, tab 4 module + tab theo cấp, lộ trình bài dạng đường uốn lượn. */
export default function CourseDetail() {
  const { courseId } = useParams()
  const course = courseById(courseId)
  const [params, setParams] = useSearchParams()
  const { progress, isDone, doneCount } = useCourseProgress()
  if (!course) return <Navigate to="/courses" replace />

  const tab = (params.get('m') ?? 'grammar-listen') as ModuleId | LevelTab
  const setTab = (t: string) => setParams({ m: t }, { replace: true })
  const module = modules.find((m) => m.id === tab)
  const levelTab = LEVEL_TABS.find((t) => t.id === tab)
  const done = doneCount(`${course.id}-`)
  const st = stageById(course.stage)
  const soon = isCourseComingSoon(course.id)

  return (
    <Page
      feature="courses"
      size="default"
      title={course.title}
      description={course.desc}
      crumbs={[{ label: course.title }]}
      meta={
        <>
          <span className={clsx('tag', stageColor[course.stage])}>{st.name}</span>
          {soon && (
            <span className="tag bg-lilac">
              <Clock size={12} /> Sắp có
            </span>
          )}
        </>
      }
    >
      {soon && (
        <section className="box mb-5 flex flex-wrap items-center gap-4 border-dashed bg-lilac/40 p-5">
          <span className="sticker bg-lilac p-3">
            <Clock size={22} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-xl font-extrabold">{course.title} sắp có</h2>
            <p className="text-sm text-ink-soft">Bài học của khóa này đang được chuẩn bị. Trong lúc chờ, bạn có thể học các khóa HSK 1–4.</p>
          </div>
          <Link to="/courses" className="btn px-4 py-2 text-sm">
            Xem khóa khác
            <ArrowRight size={15} />
          </Link>
        </section>
      )}
      {/* Tổng quan */}
      <section className="box p-5" aria-label="Tổng quan khóa học">
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ['Tổng bài', fmt(course.lessons)],
            ['Tổng từ', fmt(course.words)],
            ['Tổng giờ', `≈${course.hours}`],
            ['XP có thể nhận', `+${fmt(course.lessons * 15)}`],
          ].map(([k, v]) => (
            <div key={k} className="rounded-2xl bg-paper px-3 py-2">
              <dt className="text-xs font-bold text-ink-soft">{k}</dt>
              <dd className="text-2xl font-extrabold tabular-nums">{v}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-4 flex items-center gap-3">
          <ProgressBar value={done} max={course.lessons} label="Tiến độ khóa học" className="flex-1" />
          <span className="text-sm font-bold tabular-nums">
            {done}/{course.lessons} bài đã học
          </span>
        </div>
      </section>

      {/* Tab */}
      <div className="mt-6 -mx-1 overflow-x-auto px-1 pb-2 [scrollbar-width:thin]">
        <div role="tablist" aria-label="Phần của khóa học" className="flex w-max gap-2">
          {modules.map((m) => (
            <button
              key={m.id}
              type="button"
              role="tab"
              aria-selected={tab === m.id}
              onClick={() => setTab(m.id)}
              className={clsx('btn min-h-11 px-4 py-1.5 text-sm', tab === m.id ? moduleColor[m.id] : 'bg-card', tab === m.id && 'ring-2 ring-ink')}
            >
              {m.name}
              <span className="text-xs text-ink-soft tabular-nums">
                {doneCount(`${course.id}-${m.id}-`)}/{course.modules[m.id]}
              </span>
            </button>
          ))}
          <span aria-hidden="true" className="mx-1 w-0.5 self-stretch rounded bg-line" />
          {LEVEL_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={clsx('btn min-h-11 px-4 py-1.5 text-sm', tab === t.id && 'bg-sand ring-2 ring-ink')}
            >
              <t.icon size={15} />
              {t.name}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4" role="tabpanel">
        {module && (
          <ModulePath
            courseId={course.id}
            moduleId={module.id}
            moduleName={module.name}
            total={course.modules[module.id]}
            isDone={isDone}
            currentId={progress.current?.lesson}
          />
        )}
        {levelTab && (
          <section className="box flex flex-wrap items-center gap-4 p-5">
            <span className="sticker bg-sand p-3">
              <levelTab.icon size={22} />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="text-xl font-extrabold">
                {levelTab.name} · {course.title}
              </h2>
              <p className="text-sm text-ink-soft">{levelTab.text}</p>
            </div>
            <Link to={levelTab.to} className="btn btn-primary px-4 py-2">
              Mở {levelTab.name.toLowerCase()}
              <ArrowRight size={16} />
            </Link>
          </section>
        )}
      </div>
    </Page>
  )
}

function ModulePath({
  courseId,
  moduleId,
  moduleName,
  total,
  isDone,
  currentId,
}: {
  courseId: string
  moduleId: ModuleId
  moduleName: string
  total: number
  isDone: (id: string) => boolean
  currentId?: string
}) {
  const list = modulePath(courseId, moduleId)
  if (!list.length)
    return (
      <section className="box flex flex-wrap items-center gap-4 border-dashed p-6">
        <span className={clsx('sticker p-3', moduleColor[moduleId])}>
          <Clock size={22} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-xl font-extrabold">{moduleName} {isCourseComingSoon(courseId) ? 'sắp có' : 'đang được soạn'}</h2>
          <p className="text-sm text-ink-soft">
            {total} bài · ≈{Math.round((total * 12) / 60)} giờ · +{fmt(total * 15)} XP khi hoàn thành.{' '}
            {isCourseComingSoon(courseId) ? 'Trong lúc chờ, bạn có thể học các khóa HSK 1–4.' : 'Bạn có thể học module Ngữ pháp & Nghe trước.'}
          </p>
        </div>
      </section>
    )

  // Bài "đang học": bài mở gần nhất trong module (nếu chưa xong), không thì bài sẵn sàng đầu tiên chưa học.
  const inModule = list.find((l) => l.id === currentId && !isDone(l.id))
  const current = inModule ?? list.find((l) => READY_LESSONS.has(l.id) && !isDone(l.id))
  const done = list.filter((l) => isDone(l.id)).length
  const hours = Math.round((list.length * 12) / 60)

  return (
    <>
      <p className="mb-4 flex flex-wrap items-center gap-2 text-sm text-ink-soft">
        <span className={clsx('tag', moduleColor[moduleId])}>{moduleName}</span>
        {list.length} bài · ≈{hours} giờ · +{fmt(list.length * 15)} XP · {done} bài đã xong
      </p>
      <ol className="space-y-3" aria-label={`Lộ trình ${moduleName}`}>
        {list.map((l, i) => (
          <PathRow key={l.id} lesson={l} courseId={courseId} offset={WIND[i % WIND.length]} done={isDone(l.id)} current={current?.id === l.id} />
        ))}
      </ol>
      <Extras courseId={courseId} moduleId={moduleId} list={list} isDone={isDone} />
    </>
  )
}

function PathRow({ lesson: l, courseId, offset, done, current }: { lesson: PathLesson; courseId: string; offset: number; done: boolean; current: boolean }) {
  const ready = READY_LESSONS.has(l.id)
  const status = done ? 'Hoàn thành' : current ? 'Đang học' : ready ? 'Chưa bắt đầu' : isCourseComingSoon(courseId) ? 'Sắp có' : 'Đang soạn'
  const body = (
    <>
      <span
        aria-hidden="true"
        className={clsx(
          'flex h-10 w-10 shrink-0 items-center sm:h-12 sm:w-12 justify-center rounded-full border-2 border-ink text-lg font-extrabold shadow-block-sm',
          done ? 'bg-sage' : current ? 'animate-pulse bg-brick text-white motion-reduce:animate-none' : ready ? 'bg-card' : 'bg-lilac',
        )}
      >
        {done ? <Check size={22} /> : !ready ? <Lock size={18} /> : l.number}
      </span>
      <span
        className={clsx(
          'flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl border-2 px-4 py-2.5',
          done ? 'border-ink bg-sage/60' : current ? 'border-ink bg-brick-soft shadow-block-sm' : ready ? 'border-dashed border-ink bg-card' : 'border-ink-muted bg-lilac/40',
        )}
      >
        <span className="min-w-0 flex-1 basis-full sm:basis-0">
          <span className="block text-xs font-bold text-ink-soft">Bài {l.number}</span>
          <span className="block font-extrabold">{l.title}</span>
          <span lang="zh-CN" className="tag mt-1 bg-card text-[13px] whitespace-nowrap">
            {l.grammar}
          </span>
        </span>
        <span className="flex flex-wrap gap-x-3 text-xs font-bold text-ink-soft">
          <span>{l.items} mục</span>
          <span>{l.minutes} phút</span>
          <span className="text-brick">+{l.xp} XP</span>
        </span>
        <span className={clsx('tag', done ? 'bg-sage' : current ? 'bg-sand' : 'bg-card')}>
          {done ? <Check size={12} /> : !ready ? <Clock size={12} /> : current ? <Play size={12} /> : null}
          {status}
        </span>
      </span>
    </>
  )
  return (
    <li className="ml-0 md:ml-[var(--off)]" style={{ ['--off' as string]: `${offset}px` }}>
      {ready ? (
        <Link to={`/courses/${courseId}/${l.id}`} className="group flex items-center gap-3 rounded-2xl focus-visible:outline-3 focus-visible:outline-lilac">
          {body}
        </Link>
      ) : (
        <div className="flex items-center gap-3 opacity-90" aria-disabled="true">
          {body}
        </div>
      )}
    </li>
  )
}

/** Từ vựng mở rộng (ngoài lộ trình) và Tổng ôn ở cuối module. */
function Extras({ courseId, moduleId, list, isDone }: { courseId: string; moduleId: ModuleId; list: PathLesson[]; isDone: (id: string) => boolean }) {
  const extras = moduleId === 'grammar-listen' ? courseExtras(courseId) : []
  const review = useAddToReview()
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const doneIds = list.filter((l) => isDone(l.id) && READY_LESSONS.has(l.id)).map((l) => l.id)

  const reviewAll = async () => {
    setBusy(true)
    const lessons = await Promise.all(doneIds.map(loadLesson))
    review.add(lessons.flatMap((l) => l?.vocab.map((v) => v.hanzi) ?? []))
    setBusy(false)
    navigate('/flashcard')
  }

  return (
    <div className="mt-8 grid gap-5 md:grid-cols-2">
      {extras.length > 0 && (
        <section className="box p-5" aria-labelledby="extras-title">
          <h2 id="extras-title" className="text-lg font-extrabold">
            Từ vựng mở rộng
          </h2>
          <p className="text-xs text-ink-soft">Ngoài lộ trình, học khi nào cũng được.</p>
          <ul className="mt-3 space-y-2">
            {extras.map((e) => (
              <li key={e.title} className="flex items-center gap-3 rounded-xl border-2 border-ink-muted bg-lilac/40 px-3 py-2 text-sm">
                <Clock size={15} className="shrink-0 text-ink-soft" />
                <span className="flex-1 font-bold">{e.title}</span>
                <span className="text-xs text-ink-soft">{e.words} từ · Đang soạn</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="box flex flex-col p-5" aria-labelledby="review-title">
        <h2 id="review-title" className="flex items-center gap-2 text-lg font-extrabold">
          <Sparkles size={18} /> Tổng ôn
        </h2>
        <p className="mt-1 flex-1 text-sm text-ink-soft">
          Đưa toàn bộ từ của {doneIds.length} bài đã học vào Flashcard và ôn theo lịch lặp lại ngắt quãng.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className="btn btn-primary px-4 py-2 text-sm" disabled={!doneIds.length || busy || !review.ready} onClick={reviewAll}>
            <RotateCcw size={15} />
            {doneIds.length ? 'Ôn tất cả bài đã học' : 'Học xong 1 bài để mở'}
          </button>
          <Link to="/flashcard" className="btn px-4 py-2 text-sm">
            <Layers size={15} /> Mở Flashcard
          </Link>
        </div>
      </section>
    </div>
  )
}
