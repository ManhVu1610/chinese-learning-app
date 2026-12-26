import clsx from 'clsx'
import { BookOpen, GraduationCap, Search } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate } from 'react-router-dom'
import { visibleFeatures } from '../data/features'
import Modal from './Modal'

/** Bỏ dấu, đ → d, chữ thường: để gõ "tu vung" vẫn ra "Từ vựng". */
const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .trim()

interface LessonHit {
  id: string
  course: string
  label: string
  sub: string
  key: string
}

interface Item {
  id: string
  icon: ReactNode
  label: string
  sub?: string
  to: string
}

const MAX_LESSONS = 6

/**
 * Ô tìm nhanh (Ctrl+K / ⌘K): tìm trang tính năng, bài học đã có nội dung, hoặc tra từ điển.
 * Danh sách bài học chỉ nạp khi mở ô tìm lần đầu.
 */
export default function QuickSearch() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [active, setActive] = useState(0)
  const [lessons, setLessons] = useState<LessonHit[] | null>(null)
  const listRef = useRef<HTMLUListElement>(null)

  // Phím tắt Ctrl+K / ⌘K ở mọi trang.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setOpen((o) => !o)
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  // Đổi trang thì đóng.
  useEffect(() => setOpen(false), [pathname])

  // Mở lần đầu: nạp danh sách bài học (chỉ bài đã có nội dung).
  useEffect(() => {
    if (!open || lessons) return
    let alive = true
    import('../courses/data').then((m) => {
      if (!alive) return
      const out: LessonHit[] = []
      for (const c of m.courses)
        for (const mod of m.modules)
          for (const l of m.modulePath(c.id, mod.id))
            if (m.READY_LESSONS.has(l.id))
              out.push({
                id: l.id,
                course: c.id,
                label: `${c.title} · Bài ${l.number}: ${l.title}`,
                sub: `${mod.name} · ${l.grammar}`,
                key: norm(`${c.title} ${l.title} ${l.grammar}`),
              })
      setLessons(out)
    })
    return () => {
      alive = false
    }
  }, [open, lessons])

  const items = useMemo<Item[]>(() => {
    const nq = norm(q)
    const words = nq.split(/\s+/).filter(Boolean)
    const match = (key: string) => words.every((w) => key.includes(w))
    const pages: Item[] = visibleFeatures
      .filter((f) => !words.length || match(norm(`${t(f.label)} ${t(f.desc)} ${f.key}`)))
      .map((f) => {
        const Icon = f.icon
        return {
          id: `f:${f.key}`,
          icon: (
            <span className={clsx('sticker p-1', f.color)}>
              <Icon size={15} />
            </span>
          ),
          label: t(f.label),
          sub: t(f.desc),
          to: f.to,
        }
      })
    const lessonItems: Item[] =
      nq.length >= 2 && lessons
        ? lessons
            .filter((l) => match(l.key))
            .slice(0, MAX_LESSONS)
            .map((l) => ({
              id: `l:${l.id}`,
              icon: (
                <span className="sticker bg-brick-soft p-1">
                  <GraduationCap size={15} />
                </span>
              ),
              label: l.label,
              sub: l.sub,
              to: `/courses/${l.course}/${l.id}`,
            }))
        : []
    const dict: Item[] = q.trim()
      ? [
          {
            id: 'dict',
            icon: (
              <span className="sticker bg-sage p-1">
                <BookOpen size={15} />
              </span>
            ),
            label: t('search.dict', { q: q.trim() }),
            to: `/dictionary?q=${encodeURIComponent(q.trim())}`,
          },
        ]
      : []
    return [...pages, ...lessonItems, ...dict]
  }, [q, lessons, t])

  // Giữ mục đang chọn trong vùng nhìn thấy.
  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [active])

  const close = () => {
    setOpen(false)
    setQ('')
    setActive(0)
  }
  const go = (item?: Item) => {
    const to = item?.to ?? (q.trim() ? `/dictionary?q=${encodeURIComponent(q.trim())}` : null)
    if (!to) return
    close()
    navigate(to)
  }
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((a) => (items.length ? (a + 1) % items.length : 0))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((a) => (items.length ? (a - 1 + items.length) % items.length : 0))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      go(items[active])
    }
  }

  const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        title={`${t('search.open')} (${isMac ? '⌘' : 'Ctrl'}+K)`}
        aria-label={t('search.open')}
        className="btn px-2.5 py-1.5 text-sm"
      >
        {/* Phím tắt Ctrl+K ghi trong title; không in nhãn trên nút để thanh menu không bị chật. */}
        <Search size={16} />
      </button>

      {open && (
        <Modal title={t('search.open')} onClose={close} wide>
          <div className="relative">
            <Search size={18} className="absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-muted" />
            <input
              type="search"
              value={q}
              onChange={(e) => {
                setQ(e.target.value)
                // Gõ lại thì chọn mục đầu.
                setActive(0)
              }}
              onKeyDown={onKeyDown}
              placeholder={t('search.placeholder')}
              aria-label={t('search.placeholder')}
              aria-controls="quick-search-list"
              aria-activedescendant={items[active] ? `qs-${active}` : undefined}
              className="field pl-10"
              autoComplete="off"
            />
          </div>
          {items.length ? (
            <ul id="quick-search-list" ref={listRef} role="listbox" className="mt-3 max-h-[55vh] space-y-0.5 overflow-y-auto pr-1">
              {items.map((it, i) => (
                <li
                  key={it.id}
                  id={`qs-${i}`}
                  data-index={i}
                  role="option"
                  aria-selected={i === active}
                  onMouseMove={() => i !== active && setActive(i)}
                  onClick={() => go(it)}
                  className={clsx('flex cursor-pointer items-center gap-3 rounded-2xl px-2 py-2', i === active ? 'bg-coral' : 'hover:bg-paper')}
                >
                  {it.icon}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold">{it.label}</span>
                    {it.sub && <span className="block truncate text-xs text-ink-soft">{it.sub}</span>}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-center text-sm text-ink-soft">{t('search.empty')}</p>
          )}
          <p className="mt-3 hidden text-center text-[11px] text-ink-muted sm:block">{t('search.hint')}</p>
        </Modal>
      )}
    </>
  )
}
