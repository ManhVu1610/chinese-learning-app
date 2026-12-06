import clsx from 'clsx'
import { ArrowRight, Briefcase, ClipboardCheck, Clock, Compass, Film, GraduationCap, Plane, Play, Search, Sparkles } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Modal from '../components/Modal'
import Page from '../components/layout/Page'
import {
  courseById,
  courses,
  findPathLesson,
  isCourseComingSoon,
  modulePath,
  moduleById,
  moduleColor,
  modules,
  stageById,
  stageColor,
  stages,
  type Course,
  type StageId,
} from '../courses/data'
import { useCourseProgress } from '../courses/progress'
import { ProgressBar } from '../courses/ui'

const fmt = (n: number) => n.toLocaleString('vi-VN')

/** Trang Khóa học: thẻ "Đang học", lọc theo chặng, tìm khóa, 9 thẻ khóa HSK 1–9. */
export default function Courses() {
  const { progress, doneCount, totalXp } = useCourseProgress()
  const [stage, setStage] = useState<StageId | 'all'>('all')
  const [q, setQ] = useState('')
  const [goalOpen, setGoalOpen] = useState(false)

  const list = useMemo(() => {
    const k = q.trim().toLowerCase()
    return courses.filter(
      (c) =>
        (stage === 'all' || c.stage === stage) &&
        (!k || `${c.title} ${c.desc} ${stageById(c.stage).name}`.toLowerCase().includes(k) || String(c.level) === k),
    )
  }, [stage, q])

  return (
    <Page
      feature="courses"
      size="wide"
      actions={
        <>
          <Link to="/test" className="btn px-4 py-2 text-sm">
            <ClipboardCheck size={16} />
            Kiểm tra trình độ 10 phút
          </Link>
          <button type="button" className="btn btn-primary px-4 py-2 text-sm" onClick={() => setGoalOpen(true)}>
            <Compass size={16} />
            Chọn lộ trình theo mục tiêu
          </button>
        </>
      }
    >
      <ContinueCard current={progress.current} totalXp={totalXp} />

      <div className="mt-6 flex flex-wrap items-center gap-2">
        <div role="radiogroup" aria-label="Lọc theo chặng" className="flex flex-wrap gap-2">
          {[{ id: 'all' as const, name: 'Tất cả', color: 'bg-card' }, ...stages.map((s) => ({ ...s, color: stageColor[s.id] }))].map((s) => (
            <button
              key={s.id}
              type="button"
              role="radio"
              aria-checked={stage === s.id}
              onClick={() => setStage(s.id)}
              className={clsx('btn min-h-11 px-4 py-1.5 text-sm', stage === s.id ? (s.id === 'all' ? 'bg-sand' : s.color) : 'bg-card', stage === s.id && 'ring-2 ring-ink')}
            >
              {s.name}
              {'levels' in s && <span className="text-xs font-semibold text-ink-soft">HSK {s.levels.join('–').replace(/–\d–/, '–')}</span>}
            </button>
          ))}
        </div>
        <label className="relative ml-auto w-full sm:w-64">
          <Search size={16} className="absolute top-1/2 left-3 -translate-y-1/2 text-ink-muted" />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm khóa học…" aria-label="Tìm khóa học" className="field min-h-11 pl-9" />
        </label>
      </div>

      {list.length ? (
        <div className="mt-5 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {list.map((c) => (
            <CourseCard key={c.id} course={c} done={doneCount(`${c.id}-`)} doneOf={(m) => doneCount(`${c.id}-${m}-`)} />
          ))}
        </div>
      ) : (
        <p className="box mt-5 p-6 text-center text-ink-soft">Không có khóa học nào khớp “{q}”.</p>
      )}

      {goalOpen && <GoalDialog onClose={() => setGoalOpen(false)} />}
    </Page>
  )
}

function ContinueCard({ current, totalXp }: { current: { course: string; module: string; lesson: string } | null; totalXp: number }) {
  const found = current ? findPathLesson(current.lesson) : null
  const course = courseById(found?.course ?? 'hsk1')!
  const module = moduleById(found?.module ?? 'grammar-listen')!
  const lesson = found?.lesson ?? modulePath('hsk1', 'grammar-listen')[0]
  const { isDone } = useCourseProgress()
  const list = found?.list ?? modulePath('hsk1', 'grammar-listen')
  const done = list.filter((l) => isDone(l.id)).length
  // Bài vừa học đã xong thì gợi ý bài kế tiếp.
  const target = isDone(lesson.id) && found?.next ? found.next : lesson
  const started = Boolean(current)

  return (
    <section className="box relative overflow-hidden bg-brick-soft p-5 md:p-6" aria-labelledby="continue-title">
      <span aria-hidden="true" className="pointer-events-none absolute -right-8 -bottom-14 h-40 w-40 rounded-full bg-lilac/80" />
      <div className="relative flex flex-wrap items-center gap-5">
        <div className="min-w-0 flex-1">
          <p className="tag bg-card">{started ? 'ĐANG HỌC' : 'BẮT ĐẦU TỪ ĐÂY'}</p>
          <h2 id="continue-title" className="mt-2 text-2xl font-extrabold">
            {course.title} · {module.name}
          </h2>
          <p className="mt-1 text-ink-soft">
            Bài {target.number}: {target.title} <span lang="zh-CN">· {target.grammar}</span>
          </p>
          <div className="mt-3 flex max-w-md items-center gap-3">
            <ProgressBar value={done} max={list.length} label="Tiến độ module" className="flex-1" />
            <span className="text-sm font-bold tabular-nums">
              {done}/{list.length}
            </span>
          </div>
        </div>
        <div className="flex flex-col items-start gap-2 sm:items-end">
          <span className="tag bg-sand">
            <Sparkles size={13} /> {fmt(totalXp)} XP
          </span>
          <Link to={`/courses/${course.id}/${target.id}`} className="btn btn-accent px-5 py-2.5">
            <Play size={16} />
            {started ? 'Học tiếp' : 'Học bài 1'}
          </Link>
        </div>
      </div>
    </section>
  )
}

function CourseCard({ course: c, done, doneOf }: { course: Course; done: number; doneOf: (m: string) => number }) {
  const st = stageById(c.stage)
  const soon = isCourseComingSoon(c.id)
  const first = soon ? undefined : modulePath(c.id, 'grammar-listen')[0]
  return (
    <article className={clsx('box flex flex-col p-5', soon && 'border-dashed')}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <span className={clsx('tag', stageColor[c.stage])}>{st.name}</span>
          {soon && (
            <span className="tag ml-2 bg-lilac">
              <Clock size={12} /> Sắp có
            </span>
          )}
          <h3 className="mt-2 text-2xl font-extrabold">{c.title}</h3>
          <p className="mt-1 text-sm text-ink-soft">{c.desc}</p>
        </div>
        <span aria-hidden="true" className={clsx('sticker shrink-0 px-3 py-2 text-2xl font-extrabold', stageColor[c.stage])}>
          {c.level}
        </span>
      </div>

      <div className="mt-4 flex items-center gap-3">
        <ProgressBar value={done} max={c.lessons} label={`Tiến độ ${c.title}`} className="flex-1" />
        <span className="text-xs font-bold tabular-nums">
          {done}/{c.lessons} bài
        </span>
      </div>

      <ul className="mt-4 grid grid-cols-2 gap-2">
        {modules.map((m) => (
          <li key={m.id}>
            <Link
              to={`/courses/${c.id}?m=${m.id}`}
              className={clsx('flex items-center justify-between rounded-xl border-2 border-ink px-2.5 py-1.5 text-xs font-bold hover:-translate-y-px', moduleColor[m.id])}
            >
              <span className="truncate">{m.name}</span>
              <span className="tabular-nums">
                {doneOf(m.id)}/{c.modules[m.id]}
              </span>
            </Link>
          </li>
        ))}
      </ul>

      <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
        {[
          ['Bài', fmt(c.lessons)],
          ['Từ', fmt(c.words)],
          ['Giờ', `≈${c.hours}`],
        ].map(([k, v]) => (
          <div key={k} className="rounded-xl bg-paper px-2 py-1.5">
            <dt className="text-[11px] font-bold text-ink-soft">{k}</dt>
            <dd className="text-lg font-extrabold tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-4 flex flex-wrap gap-2 pt-1">
        {first ? (
          <Link to={`/courses/${c.id}/${first.id}`} className="btn btn-accent flex-1 px-4 py-2 text-sm">
            <Play size={15} />
            {done ? 'Học tiếp' : 'Bắt đầu'}
          </Link>
        ) : (
          <span className="btn flex-1 cursor-default px-4 py-2 text-sm text-ink-soft" aria-disabled="true">
            <Clock size={15} /> {soon ? 'Sắp có' : 'Đang soạn bài'}
          </span>
        )}
        <Link to={`/courses/${c.id}`} className="btn flex-1 px-4 py-2 text-sm">
          Lộ trình
          <ArrowRight size={15} />
        </Link>
      </div>
    </article>
  )
}

const GOALS = [
  {
    icon: Briefcase,
    title: 'Đi làm',
    text: 'Giao tiếp ở văn phòng, gọi điện, họp ngắn. Học HSK 1–2 cho chắc rồi tập trung HSK 3–4, ưu tiên module Luyện nói và Ngữ pháp & Nghe.',
    course: 'hsk3',
    module: 'speaking',
  },
  {
    icon: Plane,
    title: 'Du lịch',
    text: 'Hỏi đường, gọi món, mua sắm, đặt phòng. HSK 1–2 là đủ, ưu tiên module Luyện nói và Ngữ pháp & Nghe.',
    course: 'hsk1',
    module: 'grammar-listen',
  },
  {
    icon: GraduationCap,
    title: 'Thi HSK',
    text: 'Làm bài kiểm tra trình độ trước, rồi học đúng cấp của mình. Mỗi tuần làm một đề thi thử để quen giờ làm bài.',
    course: 'hsk1',
    module: 'grammar-listen',
  },
  {
    icon: Film,
    title: 'Xem phim, nghe nhạc',
    text: 'Cần nghe nhiều. Học HSK 1–3 module Ngữ pháp & Nghe, kết hợp Shadowing với video theo chủ đề.',
    course: 'hsk2',
    module: 'grammar-listen',
  },
]

function GoalDialog({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate()
  return (
    <Modal title="Chọn lộ trình theo mục tiêu" onClose={onClose} wide>
      <p className="text-sm text-ink-soft">Mỗi ngày 20 phút: Nghe 5–8 phút → Nói 5–8 phút → Đọc hoặc Viết 5 phút.</p>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2">
        {GOALS.map((g) => {
          const Icon = g.icon
          const c = courseById(g.course)!
          const m = moduleById(g.module)!
          return (
            <li key={g.title} className="flex flex-col rounded-2xl border-2 border-ink bg-card p-4">
              <p className="flex items-center gap-2 text-lg font-extrabold">
                <span className="sticker bg-sand p-1.5">
                  <Icon size={16} />
                </span>
                {g.title}
              </p>
              <p className="mt-2 flex-1 text-sm text-ink-soft">{g.text}</p>
              <button
                type="button"
                className="btn mt-3 px-3 py-1.5 text-sm"
                onClick={() => navigate(g.title === 'Thi HSK' ? '/test' : `/courses/${c.id}?m=${m.id}`)}
              >
                {g.title === 'Thi HSK' ? 'Làm bài kiểm tra trình độ' : `Mở ${c.title} · ${m.name}`}
                <ArrowRight size={15} />
              </button>
            </li>
          )
        })}
      </ul>
    </Modal>
  )
}
