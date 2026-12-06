import clsx from 'clsx'
import { BookMarked, BookOpen, Layers, LibraryBig, Shapes, Tags } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import SettingsSection from '../components/ui/SettingsSection'
import { commonRadicals } from '../data/radicals'
import { useDictionary } from '../hooks/useDictionary'
import { UNCATEGORIZED, useNotebook } from '../hooks/useNotebook'
import type { Word } from '../types'
import { dedupe, loadCharParts, loadLessons, topicIndex, TOPICS, topicName, type Lesson, type SourceTab } from './hanzi-write/data'
import { onlyHanText } from './util'
import { courseById, loadLesson, moduleById, READY_LESSONS, type LessonData } from '../courses/data'
import { lessonWords } from '../courses/lesson/VocabStep'

/**
 * Phần "Lấy từ" dùng chung cho các trò chơi cần nguồn từ:
 * tab Cấp HSK (bộ 2.0 cấp 1–6 hoặc 3.0 cấp 1–9), Chủ đề (27 nhóm), Bộ thủ (50 bộ), Khoá học (từ của các bài đã soạn),
 * Sổ từ (các bộ trong Sổ tay); thu hẹp thêm theo chủ đề. Lựa chọn lưu ở localStorage.
 */

export type HskVersion = '2.0' | '3.0'

export interface WordSourceConfig {
  tab: SourceTab
  hsk?: HskVersion
  level: number
  topic: string
  radical: number
  set: string
  /** Bài trong Khoá học (id bài, vd hsk1-grammar-listen-01) */
  courseLesson?: string
  /** Thu hẹp theo chủ đề lớn ('' = tất cả) */
  narrow: string
}

export const defaultWordSource: WordSourceConfig = { tab: 'hsk', hsk: '3.0', level: 1, topic: 'family', radical: 1, set: '', narrow: '' }

const TABS: { value: SourceTab; label: string; icon: typeof BookOpen; soon?: boolean }[] = [
  { value: 'hsk', label: 'Cấp HSK', icon: BookOpen },
  { value: 'topic', label: 'Chủ đề', icon: Tags },
  { value: 'radical', label: 'Bộ thủ', icon: Shapes },
  { value: 'course', label: 'Khoá học', icon: LibraryBig },
  { value: 'set', label: 'Sổ từ', icon: BookMarked },
]
const LEVELS: Record<HskVersion, number[]> = { '2.0': [1, 2, 3, 4, 5, 6], '3.0': [1, 2, 3, 4, 5, 6, 7, 8, 9] }

/** Ô chọn (cấp HSK, chủ đề, bộ thủ). */
const tile = (on: boolean) =>
  clsx(
    'flex flex-col items-center rounded-xl border-2 px-2 py-1.5 transition-colors disabled:cursor-not-allowed disabled:opacity-40',
    on ? 'border-ink bg-sand shadow-block-sm' : 'border-line bg-card hover:border-ink',
  )

const KEY = 'game_word_source'
const readSaved = (): WordSourceConfig => {
  try {
    return { ...defaultWordSource, ...JSON.parse(localStorage.getItem(KEY) || '{}') } as WordSourceConfig
  } catch {
    return defaultWordSource
  }
}

/** Lựa chọn nguồn từ chung cho các trò (lưu ở localStorage). */
export function useSavedWordSource() {
  const [config, setConfig] = useState<WordSourceConfig>(readSaved)
  const update = (c: WordSourceConfig) => {
    setConfig(c)
    localStorage.setItem(KEY, JSON.stringify(c))
  }
  return [config, update] as const
}

/** Tính danh sách từ của nguồn đang chọn (bỏ trùng, có nghĩa tiếng Việt, qua bộ lọc riêng của trò). */
export function useWordPool(config: WordSourceConfig, filter?: (w: Word) => boolean) {
  const { t } = useTranslation()
  const version: HskVersion = config.hsk === '2.0' ? '2.0' : '3.0'
  const { words: dictionary, loading } = useDictionary(version)
  const { sets } = useNotebook()
  const [lessons, setLessons] = useState<Lesson[]>([])
  const [parts, setParts] = useState<Record<string, { r?: number[] }>>({})
  const [courseLessons, setCourseLessons] = useState<LessonData[] | null>(null)
  useEffect(() => {
    loadLessons().then(setLessons)
    loadCharParts().then(setParts)
  }, [])
  useEffect(() => {
    if (config.tab !== 'course' || courseLessons) return
    Promise.all([...READY_LESSONS].map(loadLesson)).then((all) => setCourseLessons(all.filter((l): l is LessonData => Boolean(l))))
  }, [config.tab, courseLessons])
  const courseLesson = courseLessons?.find((l) => l.id === config.courseLesson) ?? courseLessons?.[0]

  const tab: SourceTab = config.tab
  const tIndex = useMemo(() => topicIndex(lessons), [lessons])
  const usableSets = useMemo(() => sets.filter((s) => s.words.length), [sets])
  const radical = commonRadicals.find((r) => r.id === config.radical) ?? commonRadicals[0]
  const ok = (w: Word) => !filter || filter(w)

  const levelCount = useMemo(() => {
    const c: Record<number, number> = {}
    for (const w of dedupe(dictionary)) if (ok(w)) c[w.hsk_level] = (c[w.hsk_level] ?? 0) + 1
    return c
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dictionary])
  const topicCount = useMemo(() => {
    const c: Record<string, Set<string>> = {}
    for (const l of lessons) for (const tp of l.topics) for (const w of l.words) if (ok(w)) (c[tp] ??= new Set()).add(onlyHanText(w.hanzi))
    return Object.fromEntries(Object.entries(c).map(([k, v]) => [k, v.size]))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lessons])

  const base = useMemo((): Word[] => {
    switch (tab) {
      case 'topic':
        return lessons.filter((l) => l.topics.includes(config.topic)).flatMap((l) => l.words)
      case 'radical': {
        const ref = radical?.ref214
        if (ref == null) return []
        return dictionary.filter((w) => [...onlyHanText(w.hanzi)].some((c) => parts[c]?.r?.includes(ref)))
      }
      case 'set':
        return usableSets.find((s) => s.id === config.set)?.words ?? usableSets[0]?.words ?? []
      case 'course':
        return courseLesson ? lessonWords(courseLesson, null) : []
      default:
        return dictionary.filter((w) => w.hsk_level === config.level)
    }
  }, [tab, config.level, config.topic, config.set, dictionary, lessons, radical, parts, usableSets, courseLesson])

  const pool = useMemo(() => {
    let list = dedupe(base).filter(ok)
    if (config.narrow && tab !== 'topic') list = list.filter((w) => tIndex.get(onlyHanText(w.hanzi))?.has(config.narrow))
    return list
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [base, config.narrow, tab, tIndex, filter])

  const setName = (id: string) => {
    const s = usableSets.find((x) => x.id === id) ?? usableSets[0]
    return s ? (s.id === UNCATEGORIZED ? t('notebook.uncategorized') : s.name) : 'Sổ từ'
  }
  const main =
    tab === 'topic'
      ? topicName(config.topic)
      : tab === 'radical'
        ? radical
          ? `Bộ ${radical.radical} (${radical.han_viet})`
          : 'Bộ thủ'
        : tab === 'set'
          ? setName(config.set)
          : tab === 'course'
            ? courseLesson
              ? `${courseById(courseLesson.course)?.title ?? ''} · Bài ${courseLesson.number}: ${courseLesson.title}`
              : 'Khoá học'
            : `HSK ${version} · cấp ${config.level}`
  const label = main + (config.narrow && tab !== 'topic' ? ` · ${topicName(config.narrow)}` : '')

  return {
    pool,
    label,
    loading: (loading && (tab === 'hsk' || tab === 'radical')) || (tab === 'course' && !courseLessons),
    tab,
    version,
    levelCount,
    topicCount,
    usableSets,
    courseLessons: courseLessons ?? [],
    courseLesson,
  }
}

export type WordPool = ReturnType<typeof useWordPool>

/** Hộp "Lấy từ": các tab nguồn, ô chọn, thu hẹp theo chủ đề và số từ đang có. */
export function WordSourcePanel({
  value,
  onChange,
  data,
  storageKey = 'game_source_open',
}: {
  value: WordSourceConfig
  onChange: (c: WordSourceConfig) => void
  data: WordPool
  storageKey?: string
}) {
  const { t } = useTranslation()
  const set = (patch: Partial<WordSourceConfig>) => onChange({ ...value, ...patch })
  const { tab, version, levelCount, topicCount, usableSets, pool, label, loading, courseLessons, courseLesson } = data
  const levels = LEVELS[version]

  return (
    <SettingsSection title={t('practice.source')} summary={`${label} · ${pool.length} từ`} defaultOpen storageKey={storageKey}>
      <div className="overflow-hidden rounded-2xl border-2 border-ink">
        {/* Chọn kiểu nguồn */}
        <div className="flex flex-wrap gap-1.5 border-b-2 border-ink bg-paper/60 p-2" role="tablist" aria-label="Nguồn từ">
          {TABS.map((tb) => {
            const Icon = tb.icon
            return (
              <button
                key={tb.value}
                type="button"
                role="tab"
                aria-selected={tab === tb.value}
                disabled={tb.soon}
                title={tb.soon ? 'Sắp có' : undefined}
                onClick={() => set({ tab: tb.value })}
                className={clsx(
                  'btn flex-1 px-2.5 py-1.5 text-sm whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-40',
                  tab === tb.value && 'bg-sand',
                )}
              >
                <Icon size={15} />
                {tb.label}
              </button>
            )
          })}
        </div>

        <div className="p-3">
          {tab === 'hsk' && (
            <>
              <div role="radiogroup" aria-label="Bộ từ vựng HSK" className="mb-3 flex gap-2">
                {(['3.0', '2.0'] as HskVersion[]).map((v) => (
                  <button
                    key={v}
                    type="button"
                    role="radio"
                    aria-checked={version === v}
                    onClick={() => set({ hsk: v, level: Math.min(value.level, LEVELS[v].length) })}
                    className={clsx('btn px-4 py-1.5 text-sm', version === v && 'bg-sand')}
                  >
                    HSK {v}
                    <span className="text-xs font-semibold text-ink-muted">{v === '3.0' ? 'cấp 1–9' : 'cấp 1–6'}</span>
                  </button>
                ))}
              </div>
              <div className={clsx('grid grid-cols-3 gap-2', version === '3.0' ? 'sm:grid-cols-5' : 'sm:grid-cols-6')}>
                {levels.map((l) => {
                  const n = levelCount[l] ?? 0
                  return (
                    <button
                      key={l}
                      type="button"
                      disabled={!loading && !n}
                      aria-pressed={value.level === l}
                      onClick={() => set({ level: l })}
                      className={tile(value.level === l)}
                    >
                      <span className="text-sm font-extrabold">HSK {l}</span>
                      <span className="text-[11px] text-ink-muted tabular-nums">{loading ? '…' : n ? `${n} từ` : 'chưa có'}</span>
                    </button>
                  )
                })}
              </div>
            </>
          )}

          {tab === 'topic' && (
            <div className="grid max-h-72 grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3 [scrollbar-width:thin]">
              {TOPICS.map((tp) => (
                <button
                  key={tp.key}
                  type="button"
                  aria-pressed={value.topic === tp.key}
                  onClick={() => set({ topic: tp.key })}
                  className={clsx(tile(value.topic === tp.key), 'items-start text-left')}
                >
                  <span className="text-[13px] leading-tight font-bold">{tp.name}</span>
                  <span className="text-[11px] text-ink-muted tabular-nums">{topicCount[tp.key] ?? '…'} từ</span>
                </button>
              ))}
            </div>
          )}

          {tab === 'radical' && (
            <div className="grid max-h-72 grid-cols-4 gap-2 overflow-y-auto pr-1 sm:grid-cols-6 [scrollbar-width:thin]">
              {commonRadicals.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  aria-pressed={value.radical === r.id}
                  onClick={() => set({ radical: r.id })}
                  className={tile(value.radical === r.id)}
                  title={r.meaning_vi}
                >
                  <span className="font-kai text-2xl leading-none">{r.radical}</span>
                  <span className="text-[11px] text-ink-muted capitalize">{r.han_viet}</span>
                </button>
              ))}
            </div>
          )}

          {tab === 'course' &&
            (loading ? (
              <p className="py-1 text-sm text-ink-muted">{t('common.loading')}</p>
            ) : courseLessons.length ? (
              <div className="grid max-h-72 gap-2 overflow-y-auto pr-1 sm:grid-cols-2 [scrollbar-width:thin]">
                {courseLessons.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    aria-pressed={courseLesson?.id === l.id}
                    onClick={() => set({ courseLesson: l.id })}
                    className={clsx(tile(courseLesson?.id === l.id), 'items-start text-left')}
                  >
                    <span className="text-[11px] font-bold text-ink-muted">
                      {courseById(l.course)?.title} · {moduleById(l.module)?.name}
                    </span>
                    <span className="text-[13px] leading-tight font-bold">
                      Bài {l.number}: {l.title}
                    </span>
                    <span className="text-[11px] text-ink-muted tabular-nums">{l.vocab.length} từ</span>
                  </button>
                ))}
              </div>
            ) : (
              <p className="py-1 text-sm text-ink-muted">Chưa có bài nào trong Khoá học.</p>
            ))}

          {tab === 'set' &&
            (usableSets.length ? (
              <select
                className="field w-full px-3 py-2 text-sm"
                value={value.set || usableSets[0].id}
                aria-label="Sổ từ"
                onChange={(e) => set({ set: e.target.value })}
              >
                {usableSets.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.id === UNCATEGORIZED ? t('notebook.uncategorized') : s.name} ({s.words.length} từ)
                  </option>
                ))}
              </select>
            ) : (
              <p className="py-1 text-sm text-ink-muted">{t('practice.no_sets')}</p>
            ))}

          {tab !== 'topic' && (
            <label className="mt-3 block">
              <span className="text-xs font-extrabold text-ink-soft uppercase">Thu hẹp theo chủ đề (tuỳ chọn)</span>
              <select className="field mt-1 w-full px-3 py-2 text-sm" value={value.narrow} onChange={(e) => set({ narrow: e.target.value })}>
                <option value="">Tất cả chủ đề</option>
                {TOPICS.map((tp) => (
                  <option key={tp.key} value={tp.key}>
                    {tp.name}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>

        <div className={clsx('flex items-center gap-2 border-t-2 border-ink px-3 py-2 text-sm font-bold', pool.length ? 'bg-sage/40' : 'bg-apricot/50')}>
          <Layers size={15} />
          {loading ? t('common.loading') : `${pool.length} từ trong nguồn đã chọn`}
        </div>
      </div>
    </SettingsSection>
  )
}
