import clsx from 'clsx'
import {
  ArrowRight,
  CircleAlert,
  Check,
  Clock,
  Crown,
  Layers3,
  ListChecks,
  RefreshCw,
  Play,
  Info,
  X,
  Shuffle,
  Undo2,
  Volume2,
} from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import Page from '../components/layout/Page'
import { Choice } from '../components/practice/PracticeSetup'
import { useSpeech } from '../hooks/useSpeech'
import { playWrong } from '../lib/sfx'
import type { Word } from '../types'
import { artMap, fill, usePreloadArt } from './art'
import { gameSfx } from './gameSfx'
import { Burst, fmtTime, GameFrame, GameOver, GameSetup, Stat, useSetting, useStopwatch, type Phase } from './shared'
import {
  applyMove,
  buildCategories,
  buildStages,
  canDrop,
  hiddenForSlots,
  pullHidden,
  dealSolvable,
  isWon,
  loadTopics,
  moveBudget,
  pickUp,
  bestSolution,
  STAGE,
  STAGE_TIERS,
  stageLayout,
  stageCategories,
  type Category,
  type Grouping,
  type Level,
  type Move,
  type SCard,
  type Source,
  type Stage,
  type State,
  type Target,
} from './solitaireEngine'

/**
 * Xếp từ — solitaire theo nhóm. Hai cách chơi:
 *  - Màn chơi: mỗi màn gồm 5 chủ đề trong tài liệu chủ đề từ vựng (public/games/topics.json), thẻ ghi tiếng Trung;
 *  - Tự chọn từ: lấy từ HSK / Sổ tay, chia nhóm theo loại từ, chữ chung hoặc bộ trong Sổ tay.
 * Mỗi thẻ có nút thông tin (ⓘ) mở thẻ lớn ghi đủ chữ Hán, pinyin, nghĩa. Luật: solitaireEngine.ts, docs/games/xep-tu.md
 */

const art = artMap(import.meta.glob('./art/solitaire/*.webp', { eager: true, import: 'default' }))

/** Kích thước thẻ (px): chữ nhật đứng như lá bài, tỉ lệ cao/rộng 1.4, thu nhỏ trên màn hình hẹp. */
function useCardSize(cols: number) {
  const [vw, setVw] = useState(() => (typeof window === 'undefined' ? 1024 : window.innerWidth))
  useEffect(() => {
    const on = () => setVw(window.innerWidth)
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])
  const base = vw < 400 ? 66 : vw < 640 ? 74 : 92
  // Bề rộng còn lại trong bàn chơi (trừ lề trang, lề bàn, khoảng cách giữa các cột) chia đều cho số cột.
  const sm = vw >= 640
  const inner = Math.min(vw, 896) - (sm ? 32 : 24) - (sm ? 44 : 28)
  const gap = sm ? 12 : 8
  const w = Math.max(52, Math.min(base, Math.floor((Math.min(inner, 628) - gap * (cols - 1)) / cols)))
  // Thẻ hẹp (điện thoại, 5 cột) cao hơn một chút để chữ Hán dài + pinyin vẫn đủ chỗ.
  return { w, h: Math.round(w * (w < 70 ? 1.5 : 1.4)) }
}

const PEEK_DOWN = 16
const PROGRESS_KEY = 'game_sol_progress_v4'

const sameSource = (a: Source | null, b: Source) =>
  !!a && a.type === b.type && (a.type === 'waste' || (b.type === 'col' && a.col === b.col && a.index === b.index))

/** Số nước ít nhất đã thắng của từng màn: { "hsk-n": số nước } */
const readProgress = (): Record<string, number> => {
  try {
    return JSON.parse(localStorage.getItem(PROGRESS_KEY) ?? '{}')
  } catch {
    return {}
  }
}

export default function Solitaire() {
  const { t } = useTranslation()
  const { speak, supported } = useSpeech()
  usePreloadArt(art)
  const [phase, setPhase] = useState<Phase>('setup')
  const [mode, setMode] = useSetting<'stages' | 'custom'>('game_sol_mode', 'stages')
  const [level, setLevel] = useSetting<Level>('game_sol_level', 'normal')
  const [savedGrouping, setGrouping] = useSetting<Grouping>('game_sol_group', 'type')
  // Cách chia theo bộ trong Sổ tay đã bỏ khỏi giao diện; lựa chọn cũ đã lưu thì quay về loại từ.
  const grouping: Grouping = savedGrouping === 'set' ? 'type' : savedGrouping
  const [hskTab, setHskTab] = useSetting<number>('game_sol_hsk', 1)
  const [stages, setStages] = useState<Stage[]>([])
  const [stage, setStage] = useState<Stage | null>(null)
  const [progress, setProgress] = useState(readProgress)
  const [pool, setPool] = useState<Word[]>([])
  const [cats, setCats] = useState<Category[]>([])
  const [state, setState] = useState<State | null>(null)
  const [history, setHistory] = useState<State[]>([])
  const [sel, setSel] = useState<Source | null>(null)
  /** thẻ đang mở xem thông tin (thẻ lớn phủ bàn chơi) */
  const [info, setInfo] = useState<{ word?: Word; cat?: Category } | null>(null)
  const [hint, setHint] = useState<{ move: Move | null; none?: boolean; short?: number } | null>(null)
  const [hints, setHints] = useState(0)
  const [bad, setBad] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [game, setGame] = useState(0)
  const [budget, setBudget] = useState(999)
  /** ván bế tắc: không còn đường thắng (none) hoặc đường thắng dài hơn số lượt còn lại (short = số nước cần) */
  const [dead, setDead] = useState<{ none?: boolean; short?: number } | null>(null)
  /** số thẻ úp nhiều nhất trong một cột lúc chia bài (để tính chiều cao cố định của vùng cột) */
  const [maxDown, setMaxDown] = useState(0)
  // Hiệu ứng: thẻ vừa rút (trượt từ chồng bài sang), ô đích vừa hoàn thành nhóm (nổ sáng).
  const [drawnId, setDrawnId] = useState<string | null>(null)
  const [burstSlot, setBurstSlot] = useState<{ i: number; t: number; wand?: boolean } | null>(null)
  // Các thẻ đang úp ở lần vẽ trước: thẻ nào vừa lật ngửa thì chạy hiệu ứng lật.
  const prevDown = useRef(new Set<string>())
  // Đang kéo một chồng thẻ: nguồn, các thẻ, vị trí con trỏ, độ lệch so với góc thẻ, chỗ đang rê tới (data-drop).
  const [drag, setDrag] = useState<{
    src: Source
    cards: SCard[]
    /** thẻ được nhấn là thẻ thứ mấy trong chồng */
    pressed: number
    x: number
    y: number
    sx: number
    sy: number
    offX: number
    offY: number
    moved: boolean
    over: string | null
    ok: boolean
  } | null>(null)
  const dragRef = useRef(drag)
  dragRef.current = drag
  const ms = useStopwatch(phase === 'play', game)
  // Kéo thả: theo dõi con trỏ trên cả cửa sổ trong lúc kéo (chuột và cảm ứng như nhau, qua Pointer Events).
  useEffect(() => {
    if (!drag) return
    const parse = (id: string | null): Target | null =>
      !id ? null : id.startsWith('slot-') ? { type: 'slot', slot: Number(id.slice(5)) } : { type: 'col', col: Number(id.slice(4)) }
    const onMove = (e: PointerEvent) => {
      const d = dragRef.current
      if (!d || !state) return
      e.preventDefault()
      const moved = d.moved || Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 6
      if (moved && !d.moved) gameSfx.pick()
      const el = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-drop]')
      const over = el?.dataset.drop ?? null
      const to = parse(over)
      const sameCol = to?.type === 'col' && d.src.type === 'col' && to.col === d.src.col
      setDrag({
        ...d,
        x: e.clientX,
        y: e.clientY,
        moved,
        over: sameCol ? null : over,
        ok: !!to && !sameCol && canDrop(state, d.cards, to, cats),
      })
    }
    const onUp = () => {
      const d = dragRef.current
      setDrag(null)
      if (!d || !d.moved || !d.over) return
      const to = parse(d.over)
      if (to) dropTo(d.src, to, to.type === 'slot' ? `slot${to.slot}` : `col${to.col}`)
    }
    window.addEventListener('pointermove', onMove, { passive: false })
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drag !== null])

  // Sau mỗi lần vẽ: ghi lại các thẻ đang úp, để lần vẽ sau biết thẻ nào vừa lật ngửa.
  useEffect(() => {
    if (state)
      prevDown.current = new Set(
        state.cols
          .flat()
          .filter((c) => !c.up)
          .map((c) => c.id),
      )
  }, [state])
  const { w: W, h: H } = useCardSize(Math.max(state?.cols.length ?? 4, state?.slots.length ?? 4))
  // Phần lộ ra của thẻ ngửa bị đè: đủ thấy nhãn góc trên, không lộ chữ lớn ở giữa.
  // Phần lộ ra của thẻ ngửa bị đè: đủ cho nhãn góc 2 dòng (từ dài).
  const PEEK_UP = Math.max(32, Math.round(H * 0.3))

  useEffect(() => {
    loadTopics().then((ts) => setStages(buildStages(ts)))
  }, [])

  // Sau mỗi nước đi (chờ người chơi dừng tay một chút): cho bộ giải kiểm tra còn đường thắng không, hết thì báo bế tắc.
  useEffect(() => {
    setDead(null)
    if (phase !== 'play' || !state || isWon(state, cats) || state.moves >= budget) return
    const id = setTimeout(() => {
      const sol = bestSolution(state, cats)
      const left = budget - state.moves
      if (!sol || sol.length > left) {
        setDead(sol ? { short: sol.length } : { none: true })
        gameSfx.lose()
      }
    }, 400)
    return () => clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, phase])

  const startWith = (c: Category[], cfg: Level | typeof STAGE) => {
    setCats(c)
    const dealt = dealSolvable(c, cfg)
    setState(dealt.state)
    setMaxDown(Math.max(0, ...dealt.state.cols.map((col) => col.length - 1)))
    setBudget(moveBudget(dealt.solution, cfg))
    setHistory([])
    setSel(null)
    setInfo(null)
    setHint(null)
    setHints(0)
    setGame((g) => g + 1)
    setDrawnId(null)
    setBurstSlot(null)
    prevDown.current = new Set()
    setPhase('play')
    // Tiếng chia bài: mỗi thẻ trên cột một tiếng, khớp nhịp thẻ rơi.
    gameSfx.deal(dealt.state.cols.reduce((n, col) => n + col.length, 0))
  }

  const playStage = (s: Stage) => {
    setStage(s)
    startWith(stageCategories(s), stageLayout(s))
  }

  const begin = () => (stage ? playStage(stage) : beginCustom(pool))

  const beginCustom = (words: Word[]) => {
    const c = buildCategories(words, grouping, level)
    if (c.length < 2) {
      setError(t('game.solitaire.not_enough'))
      setPhase('setup')
      return
    }
    setError('')
    startWith(c, level)
  }

  /* ---------- Màn chọn ---------- */
  if ((phase === 'setup' || !state) && mode === 'custom')
    return (
      <GameSetup
        game="solitaire"
        onStart={(w) => {
          setStage(null)
          setPool(w)
          beginCustom(w)
        }}
      >
        <button type="button" onClick={() => setMode('stages')} className="btn w-full py-2 text-sm">
          <ListChecks size={16} />
          {t('game.solitaire.to_stages')}
        </button>
        <Choice
          label={t('game.solitaire.grouping')}
          value={grouping}
          options={(['type', 'char'] as Grouping[]).map((v) => ({ value: v, label: t(`game.solitaire.group_${v}`) }))}
          onChange={setGrouping}
        />
        <Choice
          label={t('game.level')}
          value={level}
          options={(['easy', 'normal', 'hard'] as Level[]).map((v) => ({
            value: v,
            label: t(`game.level_${v}`),
          }))}
          onChange={setLevel}
        />
        {error && <p className="rounded-2xl border-2 border-ink bg-apricot/60 px-3 py-2 text-sm font-semibold">{error}</p>}
      </GameSetup>
    )

  // Màn nên chơi tiếp: màn đầu tiên chưa qua của cấp HSK đang xem.
  const nextKey = stages.find((s) => s.hsk === hskTab && !progress[s.key])?.key

  if (phase === 'setup' || !state)
    return (
      <Page
        feature="games"
        size="default"
        title={t('game.solitaire.name')}
        description={t('game.solitaire.stages_intro')}
        crumbs={[{ label: t('game.solitaire.name') }]}
        actions={
          <button type="button" onClick={() => setMode('custom')} className="btn px-4 py-2 text-sm">
            <Layers3 size={16} />
            {t('game.solitaire.to_custom')}
          </button>
        }
      >
        <div className="flex flex-wrap gap-2">
          {[1, 2, 3, 4, 5, 6].map((l) => {
            const list = stages.filter((s) => s.hsk === l)
            const won = list.filter((s) => progress[s.key]).length
            return (
              <button
                key={l}
                type="button"
                onClick={() => setHskTab(l)}
                className={clsx('btn px-4 py-1.5 text-sm', hskTab === l && 'bg-sand')}
              >
                HSK {l}
                <span className="text-xs font-semibold text-ink-soft tabular-nums">
                  {won}/{list.length}
                </span>
              </button>
            )
          })}
        </div>
        {!stages.length && <p className="mt-6 text-ink-soft">{t('common.loading')}</p>}
        {STAGE_TIERS.map(([from, to]) => {
          const list = stages.filter((s) => s.hsk === hskTab && s.n >= from && s.n <= to)
          if (!list.length) return null
          return (
            <section key={from} className="mt-6">
              <h2 className="text-sm font-extrabold text-ink-soft">
                {t('game.solitaire.stage_range', { from, to, k: list[0].topics.length })}
              </h2>
              <ul className="mt-2 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
                {list.map((s, idx) => {
                  const best = progress[s.key]
                  const isNext = s.key === nextKey
                  return (
                    <li key={s.key} className="g-fade-up" style={{ animationDelay: `${Math.min(idx, 20) * 25}ms` }}>
                      <button
                        type="button"
                        onClick={() => playStage(s)}
                        className={clsx(
                          'group relative flex h-full w-full flex-col rounded-2xl border-2 border-ink p-3 text-left shadow-block-sm transition-transform hover:-translate-y-0.5',
                          best ? 'bg-sage' : isNext ? 'bg-sand ring-4 ring-amber-200' : 'bg-card',
                        )}
                      >
                        <span className="flex w-full items-center gap-1.5">
                          <span className="font-extrabold">{t('game.solitaire.stage_n', { n: s.n })}</span>
                          {best ? (
                            <span
                              className="ml-auto inline-flex items-center gap-0.5 rounded-full border-2 border-ink bg-card px-1.5 text-[11px] font-extrabold"
                              title={t('game.solitaire.best', { n: best })}
                            >
                              <Check size={12} strokeWidth={3} />
                              {t('game.solitaire.cleared')}
                            </span>
                          ) : isNext ? (
                            <span className="ml-auto inline-flex items-center gap-0.5 rounded-full border-2 border-ink bg-card px-1.5 text-[11px] font-extrabold">
                              <Play size={11} />
                              {t('game.solitaire.play_next')}
                            </span>
                          ) : (
                            <ArrowRight size={14} className="ml-auto text-ink-muted transition-transform group-hover:translate-x-0.5" />
                          )}
                        </span>
                        <span className="text-[11px] text-ink-soft">
                          {t('game.solitaire.stage_meta', { k: s.topics.length, c: stageLayout(s).cols })}
                          {best ? ` · ${t('game.solitaire.best', { n: best })}` : ''}
                        </span>
                        <span className="mt-1.5 line-clamp-2 font-kai text-xs">{s.topics.map((tp) => tp.zh).join(' · ')}</span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </section>
          )
        })}
      </Page>
    )

  /* ---------- Kết thúc ---------- */
  const allWords = cats.flatMap((c) => c.words)
  const won = isWon(state, cats)
  const nextStage = stage ? stages.find((s) => s.no === stage.no + 1) : undefined
  if (phase === 'over')
    return (
      <GameOver
        game="solitaire"
        win={won}
        loseText={t('game.solitaire.out_of_moves')}
        lines={[
          ...(stage ? [{ label: t('game.solitaire.stage'), value: `HSK ${stage.hsk} · ${stage.n}` }] : []),
          { label: t('game.time'), value: fmtTime(ms) },
          { label: t('game.solitaire.moves'), value: state.moves },
          { label: t('game.hints'), value: hints },
        ]}
        words={allWords}
        actions={
          won && nextStage ? (
            <button type="button" onClick={() => playStage(nextStage)} className="btn btn-accent px-4 py-2 text-sm">
              <ArrowRight size={15} />
              {t('game.solitaire.next_stage', { n: nextStage.n })}
            </button>
          ) : undefined
        }
        onReplay={() => begin()}
        onSetup={() => setPhase('setup')}
      />
    )

  /* ---------- Đang chơi ---------- */
  const finish = (next: State) => {
    if (stage && isWon(next, cats)) {
      const p = { ...readProgress() }
      if (!p[stage.key] || next.moves < p[stage.key]) p[stage.key] = next.moves
      localStorage.setItem(PROGRESS_KEY, JSON.stringify(p))
      setProgress(p)
    }
    setTimeout(() => setPhase('over'), 800)
  }

  const run = (m: Move): boolean => {
    const next = applyMove(state, m, cats)
    if (!next) return false
    const placedToSlot = m.kind === 'move' && m.to.type === 'slot'
    setHistory((h) => [...h.slice(-80), state])
    setState(next)
    setSel(null)
    setHint(null)
    setDrawnId(m.kind === 'draw' && next.waste.length > state.waste.length ? next.waste[next.waste.length - 1].id : null)
    if (next.done.length > state.done.length) {
      // Nhóm vừa hoàn thành: ô đích chứa nhóm đó trước nước đi này.
      const cat = next.done[next.done.length - 1]
      const i = state.slots.findIndex((sl) => sl?.cat === cat)
      if (i >= 0) {
        const t = performance.now()
        setBurstSlot({ i, t })
        setTimeout(() => setBurstSlot((b) => (b?.t === t ? null : b)), 800)
      }
    }
    // Âm thanh theo nước đi: rút / xếp lại chồng bài, đặt lên cột, lên ô đích, hoàn thành nhóm, lật thẻ úp.
    if (m.kind === 'draw') (next.waste.length > state.waste.length ? gameSfx.draw : gameSfx.shuffle)()
    else if (next.done.length > state.done.length) gameSfx.groupDone()
    else if (placedToSlot) gameSfx.slot()
    else gameSfx.place()
    const downs = (st: State) => st.cols.reduce((n, col) => n + col.filter((c) => !c.up).length, 0)
    if (downs(next) < downs(state)) setTimeout(() => gameSfx.flip(), 120)
    if (isWon(next, cats) || next.moves >= budget) finish(next)
    return true
  }

  /** Nút "Rút thẻ úp": đưa ngẫu nhiên một thẻ úp của nhóm đã mở lên ô đích tương ứng. */
  const pullCard = () => {
    const r = pullHidden(state, cats)
    if (!r) return
    setHistory((h) => [...h.slice(-80), state])
    setState(r.state)
    setSel(null)
    setHint(null)
    const t = performance.now()
    setBurstSlot({ i: r.slot, t, wand: r.state.done.length === state.done.length })
    setTimeout(() => setBurstSlot((b) => (b?.t === t ? null : b)), 800)
    ;(r.state.done.length > state.done.length ? gameSfx.groupDone : gameSfx.slot)()
    if (isWon(r.state, cats) || r.state.moves >= budget) finish(r.state)
  }

  const fail = (id: string) => {
    playWrong()
    setBad(id)
    setTimeout(() => setBad(null), 400)
    setSel(null)
  }

  /** Thả chồng thẻ đang kéo vào một nơi đặt (cột / ô đích). */
  const dropTo = (src: Source, to: Target, id: string) => {
    const cards = pickUp(state, src)
    if (!cards) return
    if (!canDrop(state, cards, to, cats)) return fail(id)
    run({ kind: 'move', from: src, to })
  }

  /** Bắt đầu kéo: nhấn giữ một thẻ ngửa (trong cột thì nhấc cả chồng cùng nhóm tính từ thẻ dưới cùng). */
  const startDrag = (src: Source, e: React.PointerEvent, pressed: number) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return
    const cards = pickUp(state, src)
    if (!cards) return
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
    setHint(null)
    setDrag({
      src,
      cards,
      pressed,
      x: e.clientX,
      y: e.clientY,
      sx: e.clientX,
      sy: e.clientY,
      offX: e.clientX - r.left,
      offY: e.clientY - r.top,
      moved: false,
      over: null,
      ok: false,
    })
  }

  /**
   * Chạm một thẻ trong cột: nhấc cả chồng thẻ ngửa cùng chủ đề chứa thẻ đó (tính từ thẻ dưới cùng của chồng),
   * vì tách một chồng cùng chủ đề không bao giờ có ích.
   */
  const runStart = (col: number, index: number) => {
    let i = index
    while (i > 0 && pickUp(state, { type: 'col', col, index: i - 1 })) i--
    return i
  }

  /** Bấm đúp: tự đưa lên ô đích nếu được. */
  const autoSlot = (src: Source) => {
    const cards = pickUp(state, src)
    if (!cards) return
    const i = state.slots.findIndex((_, k) => canDrop(state, cards, { type: 'slot', slot: k }, cats))
    if (i >= 0) run({ kind: 'move', from: src, to: { type: 'slot', slot: i } })
  }

  const askHint = () => {
    gameSfx.hint()
    setHints((h) => h + 1)
    // Gợi ý theo lời giải ngắn nhất tìm được; không còn đủ lượt để thắng thì báo luôn.
    const sol = bestSolution(state, cats)
    if (!sol) return setHint({ move: null, none: true })
    if (sol.length > budget - state.moves) return setHint({ move: sol[0], short: sol.length })
    setHint({ move: sol[0] })
  }

  const undo = () => {
    const prev = history[history.length - 1]
    if (!prev) return
    setState(prev)
    setHistory((h) => h.slice(0, -1))
    gameSfx.undo()
    setSel(null)
    setHint(null)
  }

  const hintFrom = hint?.move?.kind === 'move' ? hint.move.from : null
  const hintTo = hint?.move?.kind === 'move' ? hint.move.to : null
  const hintDraw = hint?.move?.kind === 'draw'
  const isSel = (src: Source) => sameSource(sel, src) || sameSource(hintFrom, src)
  const inSelRun = (col: number, index: number) =>
    (sel?.type === 'col' && sel.col === col && index >= sel.index) ||
    (hintFrom?.type === 'col' && hintFrom.col === col && index >= hintFrom.index)
  const movesLeft = Math.max(0, budget - state.moves)
  const wasteTop = state.waste[state.waste.length - 1]
  const justFlipped = (c: SCard) => c.up && prevDown.current.has(c.id)
  const gridCols = Math.max(state.cols.length, state.slots.length)
  const maxUp = Math.max(...cats.map((c) => c.words.length + 1))
  const colSpace = maxDown * PEEK_DOWN + (maxUp - 1) * PEEK_UP + H

  const draggingIds = drag?.moved ? new Set(drag.cards.map((c) => c.id)) : null
  /** Quầng màu nơi đặt khi đang rê chồng thẻ tới: xanh = đặt được, đỏ = không. */
  const dropGlow = (id: string) => (drag?.moved && drag.over === id ? <Glow kind={drag.ok ? 'green' : 'red'} /> : null)

  /** Số thẻ từ cùng nhóm đang nằm liền với thẻ chủ đề trong cột (hoặc trong chồng đang kéo), hiện trên thẻ chủ đề. */
  const groupCount = (c: SCard) => {
    if (c.kind !== 'cat') return 0
    const list = state.cols.find((col) => col.some((x) => x.id === c.id)) ?? drag?.cards ?? []
    const at = list.findIndex((x) => x.id === c.id)
    if (at < 0) return 0
    const same = (x?: SCard) => !!x && x.up && x.kind === 'word' && x.cat === c.cat
    let n = 0
    for (let i = at + 1; same(list[i]); i++) n++
    for (let i = at - 1; same(list[i]); i--) n++
    return n
  }

  const faceCard = (
    c: SCard,
    opts: { selected: boolean; onPointerDown?: (e: React.PointerEvent) => void; onDoubleClick: () => void; ghost?: boolean },
  ) => (
    <FaceCard
      card={c}
      cats={cats}
      width={W}
      height={H}
      flipIn={justFlipped(c)}
      onInfo={() => setInfo(c.kind === 'cat' ? { cat: cats[c.cat] } : { word: c.word })}
      count={groupCount(c)}
      selected={opts.selected}
      bad={bad === c.id}
      onPointerDown={opts.onPointerDown}
      onDoubleClick={opts.onDoubleClick}
      lifted={!opts.ghost && !!draggingIds?.has(c.id)}
    />
  )

  return (
    <GameFrame
      game="solitaire"
      onExit={() => setPhase('setup')}
      stats={
        <>
          {stage && <Stat label={t('game.solitaire.stage')}>{t('game.solitaire.stage_n', { n: stage.n })}</Stat>}
          <Stat label={t('game.time')}>
            <Clock size={14} />
            {fmtTime(ms)}
          </Stat>
          <Stat label={t('game.solitaire.groups_done')}>
            <Crown size={14} />
            {state.done.length}/{cats.length}
          </Stat>
        </>
      }
    >
      <div
        className="relative mx-auto max-w-2xl overflow-hidden rounded-[2rem] border-2 border-ink p-3 shadow-block sm:p-5"
        style={fill(art.bg)}
      >
        {/* Hàng trên: lượt còn lại · bài lật · chồng bài */}
        <div className="flex items-start gap-2 sm:gap-3">
          <div
            className={clsx(
              'flex shrink-0 flex-col items-center justify-center rounded-2xl border-2 border-ink px-3 shadow-block-sm sm:px-5',
              movesLeft <= 10 ? 'bg-coral' : 'bg-sand',
            )}
            style={{ height: H }}
            title={t('game.solitaire.moves_left')}
          >
            <span className="text-xs font-extrabold text-ink-soft">{t('game.solitaire.moves_short')}</span>
            <span key={movesLeft} className="g-pop text-3xl leading-none font-extrabold tabular-nums">
              {movesLeft}
            </span>
          </div>
          <div className="min-w-0 flex-1" />
          {/* Bài lật: xòe tối đa 3 thẻ vừa rút, thẻ mới nhất nằm trái (cầm được), thẻ cũ hơn lộ một dải bên phải */}
          <div className="relative shrink-0" style={{ width: W + 2 * FAN(W), height: H }}>
            {wasteTop ? (
              <>
                {state.waste
                  .slice(-3, -1)
                  .reverse()
                  .map((c, k) => (
                    <FannedCard key={c.id} card={c} cats={cats} left={(k + 1) * FAN(W)} width={W} height={H} strip={FAN(W)} z={2 - k} />
                  ))
                  .reverse()}
                <div
                  key={wasteTop.id}
                  className={clsx('absolute top-0 left-0 z-10', drawnId === wasteTop.id && 'g-slide-in')}
                  style={{ width: W, height: H }}
                >
                  {faceCard(wasteTop, {
                    selected: isSel({ type: 'waste' }),
                    onPointerDown: (e) => startDrag({ type: 'waste' }, e, 0),
                    onDoubleClick: () => autoSlot({ type: 'waste' }),
                  })}
                </div>
              </>
            ) : (
              <span className="block h-full" style={{ width: W, ...fill(art['card-empty']) }} />
            )}
          </div>
          <button
            type="button"
            onClick={() => run({ kind: 'draw' })}
            disabled={!state.stock.length && !state.waste.length}
            className="relative shrink-0 rounded-2xl"
            style={{ width: W, height: H }}
            aria-label={state.stock.length ? t('game.solitaire.draw') : t('game.solitaire.recycle')}
            title={state.stock.length ? t('game.solitaire.draw') : t('game.solitaire.recycle')}
          >
            {hintDraw && <Glow kind="gold" />}
            {state.stock.length ? (
              <CardBack>
                <span className="absolute bottom-1 left-1 rounded-lg bg-ink/70 px-1.5 text-xs font-bold text-white tabular-nums">
                  {state.stock.length}
                </span>
              </CardBack>
            ) : (
              <span className="flex h-full items-center justify-center text-ink-soft" style={fill(art['card-empty'])}>
                <RefreshCw size={22} />
              </span>
            )}
          </button>
        </div>

        {/* Ô đích */}
        <div className="mt-4 grid gap-2 sm:gap-3" style={{ gridTemplateColumns: `repeat(${state.slots.length}, minmax(0, 1fr))` }}>
          {state.slots.map((slot, i) => {
            const target = hintTo?.type === 'slot' && hintTo.slot === i
            const id = `slot${i}`
            const cat = slot ? cats[slot.cat] : null
            return (
              <div key={i} data-drop={`slot-${i}`} className="relative mx-auto rounded-2xl" style={{ width: W, height: H }}>
                {dropGlow(`slot-${i}`)}
                {target && <Glow kind="gold" />}
                {burstSlot?.i === i && (
                  <span key={burstSlot.t}>
                    <Burst ring={art.ring} size={W * 1.3} />
                    {burstSlot.wand ? (
                      <img src={art.trail} alt="" className="g-sweep absolute top-1/4 left-1/4 z-20 w-40 max-w-none" />
                    ) : (
                      <img src={art.crowns} alt="" className="g-ring absolute inset-0 z-20 h-full w-full max-w-none object-contain" />
                    )}
                  </span>
                )}
                <div
                  className={clsx(
                    'relative h-full w-full overflow-hidden rounded-2xl text-center',
                    !slot && 'text-ink-soft',
                    bad === id && 'animate-wiggle',
                  )}
                  style={fill(slot ? art['card-topic'] : art['card-empty'])}
                >
                  {slot && cat ? (
                    <span className="flex h-full flex-col items-center justify-center gap-0.5 px-1 pt-4 pb-5 leading-tight">
                      <span key={`${slot.cat}-${slot.count}`} className="g-pop flex items-center gap-1 text-xs font-extrabold">
                        {slot.count}/{cat.words.length}
                      </span>
                      <HanziFit text={cat.title} w={W - 10} h={H - 58} max={18} />
                      {slot.last?.word && (
                        <span className="max-w-full truncate font-kai text-xs text-ink-soft">{slot.last.word.hanzi}</span>
                      )}
                      <span className="mt-0.5 flex gap-0.5">
                        {cat.words.map((_, k) => (
                          <span key={k} className={clsx('h-1.5 w-1.5 rounded-full', k < slot.count ? 'bg-ink' : 'bg-ink/20')} />
                        ))}
                      </span>
                    </span>
                  ) : (
                    <span className="flex h-full flex-col items-center justify-center gap-1 px-1 text-[11px] leading-tight font-semibold">
                      <Crown size={18} />
                      {t('game.solitaire.slot_empty')}
                    </span>
                  )}
                </div>
                {/* Thẻ chủ đề trên ô đích cũng có nút thông tin và nút đọc */}
                {slot && cat && (
                  <>
                    <InfoButton onClick={() => setInfo({ cat })} />
                    {supported && (
                      <button
                        type="button"
                        onClick={() => speak(cat.title)}
                        className="absolute bottom-1 left-1 flex h-5 w-5 items-center justify-center rounded-full border-2 border-ink/60 bg-white/90 text-ink-soft hover:text-ink"
                        aria-label={t('game.solitaire.speak', { w: cat.title })}
                        title={t('game.solitaire.speak', { w: cat.title })}
                      >
                        <Volume2 size={11} />
                      </button>
                    )}
                  </>
                )}
              </div>
            )
          })}
        </div>

        {/*
          Các cột: chiều cao cố định cho cả ván, đủ chứa cột dài nhất có thể — số thẻ úp nhiều nhất lúc chia
          + một chồng ngửa đầy đủ của nhóm lớn nhất (thẻ nhóm + mọi thẻ từ). Thẻ ngửa trên cột luôn cùng một nhóm,
          nên cột không thể dài hơn mức này; bàn chơi không còn giãn ra khi xếp thêm thẻ.
        */}
        <div className="mt-4 grid gap-2 sm:gap-3" style={{ gridTemplateColumns: `repeat(${gridCols}, minmax(0, 1fr))` }}>
          {state.cols.map((col, ci) => {
            const target = hintTo?.type === 'col' && hintTo.col === ci
            const height = col.reduce((h, c, i) => h + (i === col.length - 1 ? H : c.up ? PEEK_UP : PEEK_DOWN), 0)
            return (
              <div
                key={ci}
                data-drop={`col-${ci}`}
                className="relative mx-auto rounded-2xl"
                style={{ width: W, height: Math.max(colSpace, height) + 8 }}
              >
                {/* Gợi ý: quầng vàng quanh phần thẻ đang có trong cột */}
                {target && (
                  <span className="pointer-events-none absolute inset-x-0 top-0" style={{ height: Math.max(H, height) }}>
                    <Glow kind="gold" />
                  </span>
                )}
                {!col.length && (
                  <div
                    className={clsx('relative block w-full', bad === `col${ci}` && 'animate-wiggle')}
                    style={{ height: H, ...fill(art['card-empty']) }}
                    aria-label={t('game.solitaire.empty_col')}
                  >
                    {dropGlow(`col-${ci}`)}
                  </div>
                )}
                {/* Đang rê chồng thẻ tới cột này: viền màu bao quanh nhóm thẻ ngửa trên cùng (chỗ sẽ ghép vào), không bao cả cột */}
                {col.length > 0 &&
                  drag?.moved &&
                  drag.over === `col-${ci}` &&
                  (() => {
                    const start = runStart(ci, col.length - 1)
                    const top = col.slice(0, start).reduce((h, x) => h + (x.up ? PEEK_UP : PEEK_DOWN), 0)
                    const h = (col.length - 1 - start) * PEEK_UP + H
                    return (
                      <div className="pointer-events-none absolute inset-x-0 z-30" style={{ top, height: h }} aria-hidden>
                        {dropGlow(`col-${ci}`)}
                      </div>
                    )
                  })()}
                {col.map((c, i) => {
                  const top = col.slice(0, i).reduce((h, x) => h + (x.up ? PEEK_UP : PEEK_DOWN), 0)
                  return (
                    <div
                      key={c.id}
                      className="g-card-in absolute inset-x-0"
                      // Lúc mới chia bài: thẻ rơi xuống lần lượt theo cột; về sau thẻ được đặt sang cột mới thì nảy ngay.
                      style={{ top, height: H, animationDelay: state.moves === 0 && !history.length ? `${ci * 70 + i * 55}ms` : undefined }}
                    >
                      {c.up ? (
                        faceCard(c, {
                          selected: inSelRun(ci, i),
                          onPointerDown: (e) => {
                            const start = runStart(ci, i)
                            startDrag({ type: 'col', col: ci, index: start }, e, i - start)
                          },
                          onDoubleClick: () => autoSlot({ type: 'col', col: ci, index: runStart(ci, i) }),
                        })
                      ) : (
                        <span className="block h-full w-full rounded-2xl" aria-label={t('game.solitaire.face_down')}>
                          <CardBack />
                        </span>
                      )}
                    </div>
                  )
                })}
              </div>
            )
          })}
        </div>
        {info && <InfoCard info={info} onClose={() => setInfo(null)} />}
      </div>

      {/* Chồng thẻ đang kéo: bay theo con trỏ, hơi nghiêng, đổ bóng */}
      {drag?.moved && (
        <div
          className="pointer-events-none fixed z-50"
          style={{ left: drag.x - drag.offX, top: drag.y - drag.offY - drag.pressed * PEEK_UP, width: W, rotate: '3deg' }}
          aria-hidden
        >
          {drag.cards.map((c, k) => (
            <div key={c.id} className="absolute inset-x-0 drop-shadow-[0_10px_8px_rgba(0,0,0,.25)]" style={{ top: k * PEEK_UP, height: H }}>
              {faceCard(c, { selected: false, onDoubleClick: () => {}, ghost: true })}
            </div>
          ))}
        </div>
      )}

      {/* Chỉ báo khi Gợi ý không tìm được đường thắng */}
      {/* Ván bế tắc: thông báo nổi ở cuối màn hình, gợi ý ván mới hoặc dùng công cụ bên dưới */}
      {dead && (
        <div className="fixed inset-x-0 bottom-24 z-40 flex justify-center px-3 sm:bottom-6" role="alert">
          <div className="g-info-in relative flex w-full max-w-md items-start gap-3 rounded-2xl border-2 border-ink bg-card p-3 pr-9 shadow-block sm:p-4">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-ink bg-coral">
              <CircleAlert size={18} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-extrabold">{t('game.solitaire.dead_title')}</p>
              <p className="mt-0.5 text-sm text-ink-soft">
                {dead.none ? t('game.solitaire.dead_none') : t('game.solitaire.dead_short', { n: dead.short, left: budget - state.moves })}
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                <button type="button" onClick={() => begin()} className="btn bg-coral px-3 py-1 text-sm">
                  <Shuffle size={15} />
                  {t('game.new_game')}
                </button>
                <button
                  type="button"
                  onClick={undo}
                  disabled={!history.length}
                  className="btn bg-sky px-3 py-1 text-sm disabled:opacity-40"
                >
                  <Undo2 size={15} />
                  {t('game.undo')}
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setDead(null)}
              className="absolute top-2 right-2 flex h-7 w-7 items-center justify-center rounded-full hover:bg-ink/10"
              aria-label={t('game.solitaire.dead_close')}
            >
              <X size={16} />
            </button>
          </div>
        </div>
      )}

      {!dead && (hint?.none || hint?.short) && (
        <p
          role="status"
          className="mx-auto mt-3 max-w-2xl rounded-2xl border-2 border-brick bg-coral/50 px-4 py-2 text-center text-sm font-semibold"
        >
          {hint?.none ? t('game.solitaire.stuck') : t('game.solitaire.not_enough_moves', { n: hint?.short, left: budget - state.moves })}
        </p>
      )}

      {/* Công cụ */}
      <div className="mt-4 flex flex-wrap justify-center gap-x-2 gap-y-3 sm:gap-x-4">
        <ToolButton image={art['tool-hint']} label={t('game.hint')} onClick={askHint} />
        <ToolButton image={art['tool-undo']} label={t('game.undo')} onClick={undo} disabled={!history.length} />
        <ToolButton image={art['tool-shuffle']} label={t('game.new_game')} onClick={() => begin()} />
        <ToolButton
          image={art['tool-wand']}
          label={t('game.solitaire.pull')}
          onClick={pullCard}
          disabled={!hiddenForSlots(state).length}
          title={t('game.solitaire.pull_title')}
        />
      </div>
    </GameFrame>
  )
}

/** Phần lộ ra của mỗi thẻ cũ trong bài lật xòe. */
const FAN = (w: number) => Math.round(w * 0.38)

/** Thẻ cũ trong bài lật: chỉ lộ một dải bên phải, chữ viết dọc như ảnh mẫu. */
function FannedCard({
  card,
  cats,
  left,
  width,
  height,
  strip,
  z,
}: {
  card: SCard
  cats: Category[]
  left: number
  width: number
  height: number
  strip: number
  z: number
}) {
  const cat = card.kind === 'cat' ? cats[card.cat] : null
  const text = cat ? cat.title : (card.word?.hanzi ?? '')
  // Chữ dọc: thu nhỏ cho vừa chiều cao thẻ để từ dài vẫn hiện đủ.
  const size = Math.max(9, Math.min(16, strip * 0.7, (height - 16) / Math.max(1, [...text].length)))
  return (
    <div
      className="absolute top-0 drop-shadow-[0_2px_1px_rgba(87,69,89,.35)]"
      style={{ left, width, height, zIndex: z, ...fill(art[cat ? 'card-topic' : 'card']) }}
      aria-hidden
    >
      <span
        className="absolute top-2 right-0 bottom-2 flex items-center justify-center overflow-hidden font-kai font-bold text-ink-soft"
        style={{ width: strip, writingMode: 'vertical-rl', fontSize: size, lineHeight: 1 }}
      >
        {text}
      </span>
    </div>
  )
}

/** Nền thẻ nhóm / ô đích đã mở. */
const CAT_BG = 'linear-gradient(160deg, #efe6ff 0%, #ffd9e6 100%)'

function ToolButton({
  image,
  label,
  onClick,
  disabled,
  pressed,
  title,
}: {
  image: string
  label: string
  onClick: () => void
  disabled?: boolean
  pressed?: boolean
  title?: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={pressed}
      title={title}
      className="group flex w-16 flex-col items-center gap-1 text-center disabled:opacity-40"
    >
      <img
        src={image}
        alt=""
        className="h-14 w-14 transition-transform group-hover:-translate-y-0.5 group-hover:-rotate-3 group-active:translate-y-0.5"
      />
      <span className="text-xs font-bold">{label}</span>
    </button>
  )
}

function CardBack({ children }: { children?: ReactNode }) {
  return (
    <span className="relative block h-full w-full drop-shadow-[0_2px_1px_rgba(87,69,89,.35)]" style={fill(art['card-back'])}>
      <span className="absolute inset-0 flex items-center justify-center">
        <span className="font-kai text-xl font-bold text-[#8a74b8]">字</span>
      </span>
      {children}
    </span>
  )
}

/**
 * Chia chữ Hán thành các dòng và chọn cỡ chữ lớn nhất vừa khung w × h (px), để từ dài (成语, cụm 6–9 chữ ở HSK cao)
 * vẫn hiện đủ, không bị cắt. Ưu tiên một dòng khi cỡ chữ không thua quá nhiều; các dòng chia đều số chữ.
 */
function fitHanzi(text: string, w: number, h: number, max: number) {
  const chars = [...text]
  const n = Math.max(1, chars.length)
  let best = { per: n, score: 0, size: 0 }
  for (let per = n; per >= 1; per--) {
    const lines = Math.ceil(n / per)
    const size = Math.min(max, (w / per) * 0.96, h / (lines * 1.12))
    const score = size * (lines === 1 ? 1.15 : 1)
    if (score > best.score + 0.01) best = { per, score, size }
  }
  const lines = Math.ceil(n / best.per)
  const per = Math.ceil(n / lines)
  const out: string[] = []
  for (let i = 0; i < n; i += per) out.push(chars.slice(i, i + per).join(''))
  return { lines: out, size: Math.max(8, Math.floor(best.size)) }
}

function HanziFit({ text, w, h, max, className }: { text: string; w: number; h: number; max: number; className?: string }) {
  const f = fitHanzi(text, w, h, max)
  return (
    <span className={clsx('flex flex-col items-center font-kai font-bold', className)} style={{ fontSize: f.size, lineHeight: 1.12 }}>
      {f.lines.map((l, i) => (
        <span key={i} className="whitespace-nowrap">
          {l}
        </span>
      ))}
    </span>
  )
}

/** Quầng màu loang quanh một thẻ / chỗ đặt: vàng = gợi ý, xanh = đặt được, đỏ = không được. Lề âm bù phần loang của hình. */
function Glow({ kind }: { kind: 'gold' | 'green' | 'red' }) {
  return (
    <span
      className={clsx('pointer-events-none absolute z-20', kind === 'gold' && 'g-glow')}
      style={{ inset: '-20% -27% -23% -28%', ...fill(art[`glow-${kind}`]) }}
      aria-hidden
    />
  )
}

function InfoButton({ onClick }: { onClick: () => void }) {
  const { t } = useTranslation()
  return (
    <button
      type="button"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation()
        onClick()
      }}
      className="absolute top-1 right-1 z-10 flex h-5 w-5 items-center justify-center rounded-full border-2 border-ink/60 bg-white/90 text-ink-soft hover:bg-sky hover:text-ink"
      aria-label={t('game.solitaire.info')}
      title={t('game.solitaire.info')}
    >
      <Info size={12} />
    </button>
  )
}

/** Thẻ lớn phủ gần hết bàn chơi: đủ chữ Hán, pinyin, nghĩa Việt và Anh (thẻ chủ đề: tên Trung, pinyin, tên Việt/Anh). */
function InfoCard({ info, onClose }: { info: { word?: Word; cat?: Category }; onClose: () => void }) {
  const { t } = useTranslation()
  const { speak, supported } = useSpeech()
  const { word, cat } = info
  const hanzi = cat ? cat.title : (word?.hanzi ?? '')
  const pinyin = cat ? cat.pinyin : word?.pinyin
  const vi = cat ? cat.sub : word?.meaning_vi
  const en = cat ? cat.subEn : word?.meaning_en
  const boxRef = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState({ w: 480, h: 320 })
  useEffect(() => {
    const el = boxRef.current
    if (el) setBox({ w: el.clientWidth, h: el.clientHeight })
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div
      className="g-info-bg absolute inset-0 z-40 flex items-start justify-center bg-ink/25 p-3 pt-[12%] backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-label={hanzi}
        onClick={(e) => e.stopPropagation()}
        className="g-info-in relative flex max-h-full w-full max-w-[340px] flex-col items-center gap-2 overflow-auto rounded-[1.4rem] border-2 border-ink px-4 pt-10 pb-5 text-center shadow-block"
        style={{ background: cat ? CAT_BG : '#fffaf0' }}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-2 right-2 flex h-7 w-7 items-center justify-center rounded-full border-2 border-ink bg-card hover:bg-coral"
          aria-label={t('common.close', 'Đóng')}
        >
          <X size={18} />
        </button>
        <div ref={boxRef} className="flex w-full items-center justify-center">
          <HanziFit text={hanzi} w={box.w || 300} h={120} max={cat ? 44 : 56} />
        </div>
        {pinyin && <p className="text-base font-semibold text-ink-soft italic">{pinyin}</p>}
        {supported && hanzi && (
          <button
            type="button"
            onClick={() => speak(hanzi)}
            className="flex items-center gap-1.5 rounded-full border-2 border-ink bg-sky px-3 py-1 text-xs font-bold shadow-block-sm"
          >
            <Volume2 size={16} />
            {t('game.solitaire.listen')}
          </button>
        )}
        <div className="mt-1 w-full space-y-1.5 text-left">
          {vi && (
            <p className="rounded-xl border-2 border-ink/15 bg-white/70 px-3 py-1.5">
              <span className="mr-2 rounded-md bg-sage px-1.5 text-xs font-extrabold">VI</span>
              <span className="text-sm font-semibold">{vi}</span>
            </p>
          )}
          {en && (
            <p className="rounded-xl border-2 border-ink/15 bg-white/70 px-3 py-1.5">
              <span className="mr-2 rounded-md bg-sky px-1.5 text-xs font-extrabold">EN</span>
              <span className="text-sm font-semibold">{en}</span>
            </p>
          )}
        </div>
      </div>
    </div>
  )
}

function FaceCard({
  card,
  cats,
  width,
  height,
  flipIn,
  onInfo,
  count = 0,
  selected,
  bad,
  onPointerDown,
  onDoubleClick,
  lifted,
}: {
  card: SCard
  cats: Category[]
  width: number
  height: number
  /** thẻ vừa lật ngửa: chạy hiệu ứng lật */
  flipIn?: boolean
  /** mở thẻ lớn xem đủ thông tin */
  onInfo: () => void
  /** thẻ chủ đề: số thẻ từ cùng nhóm đang xếp liền với nó */
  count?: number
  selected: boolean
  bad: boolean
  /** nhấn giữ để bắt đầu kéo */
  onPointerDown?: (e: React.PointerEvent) => void
  onDoubleClick: () => void
  /** thẻ đang được kéo đi: chỗ cũ chỉ còn bóng mờ */
  lifted?: boolean
}) {
  const { t } = useTranslation()
  const { speak, supported } = useSpeech()
  const cat = card.kind === 'cat' ? cats[card.cat] : null
  const spoken = cat ? cat.title : (card.word?.hanzi ?? '')
  const w = card.word
  const main = cat ? cat.title : (w?.hanzi ?? '')
  const innerW = width - 10
  // Thẻ trên bàn chỉ ghi chữ Hán (pinyin, nghĩa xem bằng nút ⓘ). Khung chữ: trừ nhãn góc trên và nút loa dưới.
  // Nhãn góc trên trái: đọc được khi thẻ bị thẻ khác đè; từ dài thì xuống 2 dòng (chia đều) và thu nhỏ.
  const label = fitHanzi(main, width - 34 - (cat ? width * 0.24 : 0), 26, 12)
  const labelH = 4 + label.lines.length * Math.ceil(label.size * 1.12) + 3
  const textH = height - labelH - 22
  return (
    <div
      className={clsx(
        'relative h-full w-full rounded-xl drop-shadow-[0_2px_1px_rgba(87,69,89,.35)] transition-transform',
        flipIn && 'g-flip-in',
        selected && '-translate-y-1.5 ring-4 ring-amber-300',
        bad && 'animate-wiggle',
        lifted && 'opacity-25',
        onPointerDown && 'cursor-grab touch-none active:cursor-grabbing',
      )}
      onPointerDown={onPointerDown}
      style={fill(art[cat ? 'card-topic' : 'card'])}
    >
      {bad && <Glow kind="red" />}
      <button
        type="button"
        onDoubleClick={onDoubleClick}
        className="flex h-full w-full flex-col items-center justify-center px-[5px] pb-5 text-center leading-tight"
        style={{ paddingTop: labelH }}
      >
        <span className="absolute top-1 left-1.5 flex items-start gap-0.5 text-left font-extrabold">
          {/* chừa chỗ cho vương miện vẽ sẵn trên thẻ chủ đề */}
          {cat && <span className="shrink-0" style={{ width: width * 0.24 }} />}
          <span className={clsx('flex flex-col font-kai', !cat && 'text-ink-soft')} style={{ fontSize: label.size, lineHeight: 1.12 }}>
            {label.lines.map((l, i) => (
              <span key={i} className="whitespace-nowrap">
                {l}
              </span>
            ))}
          </span>
        </span>
        <HanziFit text={main} w={innerW} h={Math.max(16, textH)} max={cat ? 20 : width >= 80 ? 28 : 24} />
      </button>
      {/* Nút loa: đọc từ trên thẻ (thẻ chủ đề: đọc tên chủ đề) */}
      {supported && spoken && (
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation()
            speak(spoken)
          }}
          className="absolute bottom-1 left-1 flex h-5 w-5 items-center justify-center rounded-full border-2 border-ink/60 bg-white/90 text-ink-soft hover:text-ink"
          aria-label={t('game.solitaire.speak', { w: spoken })}
          title={t('game.solitaire.speak', { w: spoken })}
        >
          <Volume2 size={11} />
        </button>
      )}
      {/* Thẻ chủ đề: số từ của nhóm ở góc dưới phải */}
      {cat && (
        <span className="absolute right-1.5 bottom-1 text-[10px] font-extrabold text-ink-soft tabular-nums">
          {count}/{cat.words.length}
        </span>
      )}
      <InfoButton onClick={onInfo} />
    </div>
  )
}
