import clsx from 'clsx'
import { ArrowRight, Check, Clock, Eraser, Flag, Layers, Lightbulb, Loader2, Play, Search, Volume2, VolumeX } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import Page from '../components/layout/Page'
import { Choice } from '../components/practice/PracticeSetup'
import SettingsSection from '../components/ui/SettingsSection'
import { useSpeech } from '../hooks/useSpeech'
import { playCorrect, playWrong, setSfxEnabled, sfxEnabled } from '../lib/sfx'
import { fetchStrokes, type StrokeData } from '../lib/strokes'
import type { Word } from '../types'
import './find-char/fc.css'
import {
  distToPolyline,
  LEVELS,
  loadFindChar,
  pickChars,
  poolFor,
  ROUND_OPTIONS,
  scoreRound,
  setKey,
  shapeDistance,
  SHAPE_OK,
  TARGET,
  type FindCharData,
  type Level,
  type Rounds,
} from './findCharData'
import { artMap, fill, usePreloadArt } from './art'
import { gameSfx } from './gameSfx'
import { fmtTime, GameFrame, GameOver, Stat, useSetting, useStopwatch, Scene } from './shared'

/**
 * Tìm chữ trong chữ: chữ gốc vẽ mờ trong ô 米, chạm / kéo qua các nét để ghép thành chữ nhỏ hơn ẩn bên trong,
 * bấm Kiểm tra. Giao diện theo khung chung của các trò (Page + SettingsSection, GameFrame, GameOver).
 * Chi tiết: docs/games/tim-chu.md
 */

type Phase = 'setup' | 'play' | 'round' | 'over'

interface Part {
  char: string
  sets: number[][]
  data: StrokeData | null
}
interface Round {
  char: string
  big: StrokeData
  parts: Part[]
}
interface Found {
  char: string
  helped: boolean
}
interface RoundResult {
  char: string
  parts: Part[]
  found: Found[]
  ms: number
  hints: number
  mistakes: number
  find: number
  bonus: number
  total: number
}
type Msg = { kind: 'bad' | 'dup' } | { kind: 'ok' | 'help'; char: string }

const HIT_RADIUS = 75
const BEST_KEY = 'game_fc_best'

const readBest = (): Record<string, number> => {
  try {
    return JSON.parse(localStorage.getItem(BEST_KEY) || '{}') ?? {}
  } catch {
    return {}
  }
}

const art = artMap(import.meta.glob('./art/word-search/*.webp', { eager: true, import: 'default' }))

export default function FindChar() {
  const { t } = useTranslation()
  const { speak, supported } = useSpeech()
  usePreloadArt(art)
  const [level, setLevel] = useSetting<Level>('game_fc_lvl', 'easy')
  const [rounds, setRounds] = useSetting<Rounds>('game_fc_rounds', '1')
  const [phase, setPhase] = useState<Phase>('setup')
  const [data, setData] = useState<FindCharData | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [chars, setChars] = useState<string[]>([])
  const [index, setIndex] = useState(0)
  const [results, setResults] = useState<RoundResult[]>([])
  const [round, setRound] = useState<Round | null>(null)
  const [sel, setSel] = useState<number[]>([])
  const [hover, setHover] = useState(-1)
  const [found, setFound] = useState<Found[]>([])
  const [msg, setMsg] = useState<Msg | null>(null)
  const [glow, setGlow] = useState<number[]>([])
  const [hints, setHints] = useState(0)
  const [mistakes, setMistakes] = useState(0)
  const [shake, setShake] = useState(0)
  const [confirmEnd, setConfirmEnd] = useState(false)
  const [roundKey, setRoundKey] = useState(0)
  const [sound, setSound] = useState(sfxEnabled())
  const [best, setBest] = useState(0)
  const ms = useStopwatch(phase === 'play', roundKey)
  const msRef = useRef(0)
  msRef.current = ms
  const gRef = useRef<SVGGElement>(null)
  const drag = useRef<{ add: boolean; seen: Set<number> } | null>(null)

  const N = TARGET[level]
  const info = (c: string) => data?.info[c] ?? ['', '', '']
  const levelName = (l: Level) => t(`game.word-search.level_${l}`)
  const bestKey = `${level}-${rounds}`

  useEffect(() => {
    loadFindChar()
      .then(setData)
      .catch(() => setError(t('game.word-search.load_error')))
  }, [t])

  /* ---------- Bắt đầu / mở màn ---------- */
  const openRound = async (char: string, d: FindCharData) => {
    const big = await fetchStrokes(char)
    if (!big) return false
    const list = d.puzzles[char]?.[1] ?? []
    const parts: Part[] = await Promise.all(
      list.map(async ([c, sets]) => ({ char: c, sets, data: sets[0].length >= 2 ? await fetchStrokes(c) : null })),
    )
    setRound({ char, big, parts })
    setSel([])
    setFound([])
    setMsg(null)
    setGlow([])
    setHints(0)
    setMistakes(0)
    setConfirmEnd(false)
    setRoundKey((k) => k + 1)
    return true
  }

  const start = async () => {
    setBusy(true)
    setError('')
    try {
      const d = data ?? (await loadFindChar())
      setData(d)
      const want = Number(rounds)
      // Lấy dư vài chữ dự phòng nếu thiếu dữ liệu nét.
      const picks = pickChars(poolFor(d, level), want + 3)
      const ok: string[] = []
      for (const c of picks) {
        if (ok.length >= want) break
        if (!ok.length) {
          if (await openRound(c, d)) ok.push(c)
        } else ok.push(c)
      }
      if (!ok.length) throw new Error('no puzzle')
      setChars(ok)
      setIndex(0)
      setResults([])
      setPhase('play')
    } catch {
      setError(t('game.word-search.load_error'))
    } finally {
      setBusy(false)
    }
  }

  /* ---------- Chọn nét: chạm, kéo, bàn phím ---------- */
  const playing = phase === 'play' && !confirmEnd
  const toggle = (i: number, add?: boolean) => {
    setMsg(null)
    setSel((s) => {
      const on = s.includes(i)
      const want = add ?? !on
      if (want === on) return s
      return want ? [...s, i] : s.filter((x) => x !== i)
    })
  }
  const strokeAt = (e: React.PointerEvent) => {
    const g = gRef.current
    const m = g?.getScreenCTM()?.inverse()
    if (!g || !m || !round) return -1
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m)
    let hit = -1
    let bestD = HIT_RADIUS
    round.big.medians.forEach((med, i) => {
      const d = distToPolyline(p.x, p.y, med)
      if (d < bestD) {
        bestD = d
        hit = i
      }
    })
    return hit
  }
  const onDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!playing) return
    const i = strokeAt(e)
    if (i < 0) return
    e.preventDefault()
    const add = !sel.includes(i)
    drag.current = { add, seen: new Set([i]) }
    toggle(i, add)
    e.currentTarget.setPointerCapture?.(e.pointerId)
  }
  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const i = strokeAt(e)
    if (drag.current) {
      if (i >= 0 && !drag.current.seen.has(i)) {
        drag.current.seen.add(i)
        toggle(i, drag.current.add)
      }
    } else if (e.pointerType === 'mouse') setHover(i)
  }
  const onUp = () => {
    drag.current = null
  }

  /* ---------- Kiểm tra, trợ giúp, hết màn ---------- */
  const finishRound = useCallback(
    (fnd: Found[], extraHints = 0) => {
      if (!round) return
      const own = fnd.filter((f) => !f.helped).length
      const time = msRef.current
      const r: RoundResult = {
        char: round.char,
        parts: round.parts,
        found: fnd,
        ms: time,
        hints: hints + extraHints,
        mistakes,
        ...scoreRound(own, N, time),
      }
      setResults((list) => [...list, r])
      setConfirmEnd(false)
      setSel([])
      setTimeout(() => gameSfx.groupDone(), 200)
      setPhase('round')
    },
    [round, N, hints, mistakes],
  )

  const check = () => {
    if (!round || !sel.length || !playing) return
    const k = setKey(sel)
    const hit =
      round.parts.find((p) => p.sets.some((s) => setKey(s) === k)) ??
      round.parts
        .filter((p) => p.data && p.sets[0].length === sel.length)
        .map((p) => ({ p, d: shapeDistance(round.big, sel, p.data!) }))
        .filter((x) => x.d < SHAPE_OK)
        .sort((a, b) => a.d - b.d)[0]?.p
    if (!hit) {
      playWrong()
      setMistakes((m) => m + 1)
      setShake((s) => s + 1)
      setMsg({ kind: 'bad' })
      return
    }
    if (found.some((f) => f.char === hit.char)) {
      setMsg({ kind: 'dup' })
      setSel([])
      return
    }
    playCorrect()
    if (supported) setTimeout(() => speak(hit.char), 300)
    const next = [...found, { char: hit.char, helped: false }]
    setFound(next)
    setMsg({ kind: 'ok', char: hit.char })
    setGlow(sel)
    setTimeout(() => setGlow([]), 900)
    setSel([])
    if (next.length >= N) setTimeout(() => finishRound(next), 900)
  }

  const help = () => {
    if (!round || !playing) return
    const left = round.parts.filter((p) => !found.some((f) => f.char === p.char))
    const pick = [...left].sort((a, b) => a.sets[0].length - b.sets[0].length)[0]
    if (!pick) return
    const next = [...found, { char: pick.char, helped: true }]
    setHints((h) => h + 1)
    setFound(next)
    setSel([])
    setMsg({ kind: 'help', char: pick.char })
    setGlow(pick.sets[0])
    setTimeout(() => setGlow([]), 1200)
    gameSfx.hint()
    if (next.length >= N) setTimeout(() => finishRound(next, 1), 1200)
  }

  const finishGame = () => {
    const sum = results.reduce((s, r) => s + r.total, 0)
    const map = readBest()
    setBest(Math.max(sum, map[bestKey] ?? 0))
    if (sum > (map[bestKey] ?? 0)) localStorage.setItem(BEST_KEY, JSON.stringify({ ...map, [bestKey]: sum }))
    setPhase('over')
  }

  const nextRound = async () => {
    if (index + 1 >= chars.length) return finishGame()
    setBusy(true)
    const d = data!
    let ok = await openRound(chars[index + 1], d)
    // Không có dữ liệu nét (hiếm): lấy chữ khác cùng độ khó.
    if (!ok) {
      const alt = pickChars(poolFor(d, level), 3).find((c) => !chars.includes(c))
      if (alt) ok = await openRound(alt, d)
    }
    setBusy(false)
    if (!ok) return setError(t('game.word-search.load_error'))
    setIndex(index + 1)
    setPhase('play')
  }

  const soundBtn = (
    <button
      type="button"
      onClick={() => {
        setSfxEnabled(!sound)
        setSound(!sound)
      }}
      className="btn p-1.5"
      aria-label={sound ? 'Tắt tiếng' : 'Bật tiếng'}
      title={sound ? 'Tắt tiếng' : 'Bật tiếng'}
    >
      {sound ? <Volume2 size={16} /> : <VolumeX size={16} />}
    </button>
  )

  /* ===================== MÀN BẮT ĐẦU ===================== */
  if (phase === 'setup' || (phase !== 'over' && !round)) {
    const rules = t('game.word-search.rules', { returnObjects: true }) as string[]
    const bestNow = readBest()[bestKey]
    return (
      <Page
        feature="games"
        size="narrow"
        title={t('game.word-search.name')}
        description={t('game.word-search.intro')}
        crumbs={[{ label: t('game.word-search.name') }]}
      >
        <div className="space-y-3">
          <SettingsSection title={t('game.how_to')} defaultOpen storageKey="howto_findchar">
            <ul className="list-disc space-y-1 pl-5 text-sm text-ink-soft">
              {(Array.isArray(rules) ? rules : []).map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </SettingsSection>

          <SettingsSection
            title={t('practice.options')}
            summary={`${levelName(level)} · ${t('game.word-search.level_d', { n: N })} · ${t('game.word-search.rounds_n', { n: rounds })}`}
            defaultOpen
            storageKey="practice_options_findchar"
          >
            <div className="space-y-3">
              <Choice
                label={t('game.word-search.level')}
                value={level}
                onChange={setLevel}
                options={LEVELS.map((l) => ({ value: l, label: `${levelName(l)} · ${TARGET[l]}` }))}
              />
              <Choice
                label={t('game.word-search.rounds')}
                value={rounds}
                onChange={setRounds}
                options={ROUND_OPTIONS.map((r) => ({ value: r, label: r }))}
              />
            </div>
            <p className="mt-2 text-sm text-ink-soft">
              {t('game.word-search.setup_line', { n: N, r: rounds })}
              {bestNow ? ` · ${t('game.word-search.best_n', { n: bestNow })}` : ''}
            </p>
          </SettingsSection>

          <button type="button" onClick={() => void start()} disabled={busy || (!data && !error)} className="btn btn-accent w-full py-3">
            {busy || !data ? <Loader2 size={18} className="animate-spin" /> : <Play size={18} />}
            {busy || !data ? t('common.loading') : t('game.word-search.start', { n: N })}
          </button>
          {error && (
            <p role="alert" className="text-center text-sm font-bold text-brick">
              {error}
            </p>
          )}
        </div>
      </Page>
    )
  }

  /* ===================== MÀN KẾT QUẢ ===================== */
  if (phase === 'over') {
    const sum = results.reduce((s, r) => s + r.total, 0)
    const own = results.reduce((s, r) => s + Math.min(N, r.found.filter((f) => !f.helped).length), 0)
    const words: Word[] = []
    const wrongIds: string[] = []
    results.forEach((r, ri) =>
      r.parts.forEach((p) => {
        const [py, , mean] = info(p.char)
        const id = `${ri}-${p.char}`
        const f = r.found.find((x) => x.char === p.char)
        if (!f || f.helped) wrongIds.push(id)
        words.push({ id, hanzi: p.char, pinyin: py, meaning_vi: mean, meaning_en: '', hsk_level: 1 } as unknown as Word)
      }),
    )
    return (
      <GameOver
        game="word-search"
        win={own > 0}
        loseText={t('game.word-search.lose')}
        lines={[
          { label: t('game.score'), value: sum },
          { label: t('game.word-search.found_total'), value: `${own}/${N * results.length}` },
          { label: t('game.time'), value: fmtTime(results.reduce((s, r) => s + r.ms, 0)) },
          { label: t('game.mistakes'), value: results.reduce((s, r) => s + r.mistakes, 0) },
          { label: t('game.hints'), value: results.reduce((s, r) => s + r.hints, 0) },
          { label: t('game.word-search.best_label', { l: levelName(level) }), value: best },
        ]}
        words={words}
        wrongIds={wrongIds}
        onReplay={() => void start()}
        onSetup={() => setPhase('setup')}
      />
    )
  }

  /* ===================== MÀN CHƠI / HẾT MÀN ===================== */
  const r = round!
  const k = found.length
  const last = results[results.length - 1]
  const showRound = phase === 'round' && last
  const isLast = index + 1 >= chars.length
  const msgInfo = msg && (msg.kind === 'ok' || msg.kind === 'help') ? info(msg.char) : null

  return (
    <GameFrame
      game="word-search"
      onExit={() => setPhase('setup')}
      stats={
        <>
          {chars.length > 1 && (
            <Stat label={t('game.word-search.round_x', { x: index + 1, n: chars.length })}>
              <Layers size={14} />
              {index + 1}/{chars.length}
            </Stat>
          )}
          <Stat label={t('game.word-search.found_k', { k: Math.min(k, N), n: N })}>
            <Search size={14} />
            {Math.min(k, N)}/{N}
          </Stat>
          <Stat label={t('game.time')}>
            <Clock size={14} />
            {fmtTime(showRound ? last.ms : ms)}
          </Stat>
          {soundBtn}
        </>
      }
    >
      <Scene bg={art.bg} className="py-14! sm:py-18!">
        {showRound ? (
          <div className="mx-auto max-w-xl">
            <div className="box p-5 text-center">
              <p className="text-sm font-bold text-ink-soft">{t('game.word-search.round_over')}</p>
              <p className="mt-1 text-2xl font-extrabold">
                {t('game.word-search.result_title', { k: Math.min(last.found.length, N), n: N })}{' '}
                <span className="font-kai" lang="zh">
                  {last.char}
                </span>
              </p>
              <p className="mt-1 text-sm text-ink-soft">
                {t('game.word-search.result_line', { t: fmtTime(last.ms), h: last.hints, s: last.total, f: last.find, b: last.bonus })}
              </p>

              <h3 className="mt-5 text-left text-sm font-bold">{t('game.word-search.hidden_title')}</h3>
              <ul className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4">
                {last.parts.map((p) => {
                  const f = last.found.find((x) => x.char === p.char)
                  const [py, hv] = info(p.char)
                  return (
                    <li
                      key={p.char}
                      className={clsx(
                        'relative rounded-2xl border-2 px-1 py-2 leading-tight',
                        f ? 'border-ink bg-card' : 'border-dashed border-ink-muted bg-sand',
                      )}
                    >
                      {f?.helped && (
                        <Lightbulb size={12} className="absolute top-1 right-1 text-ink-soft" aria-label={t('game.word-search.helped')} />
                      )}
                      <button type="button" onClick={() => supported && speak(p.char)} className="font-kai text-3xl font-bold" lang="zh">
                        {p.char}
                      </button>
                      <span className="block text-xs text-ink-soft italic">{py}</span>
                      <span className="block truncate text-[11px] font-bold">{hv}</span>
                      {!f && <span className="mt-0.5 block text-[10px] font-bold text-brick">{t('game.word-search.not_found')}</span>}
                    </li>
                  )
                })}
              </ul>

              <button type="button" onClick={() => void nextRound()} disabled={busy} className="btn btn-accent mt-5 w-full py-3">
                {busy ? <Loader2 size={18} className="animate-spin" /> : <ArrowRight size={18} />}
                {isLast ? t('game.word-search.see_result') : t('game.word-search.next')}
              </button>
              <p className="mt-3 text-xs text-ink-muted">{t('game.word-search.help_note')}</p>
            </div>
          </div>
        ) : (
          <div className="mx-auto max-w-xl">
            <p className="text-center text-sm font-bold text-ink-soft">{t('game.word-search.find_n', { n: N })}</p>

            {/* Ô chữ */}
            <div key={shake} className={clsx('relative mx-auto mt-3 w-full max-w-[360px]', shake > 0 && 'fc-shake')}>
              {/* sai: bụi chì; đúng: mực loang và lấp lánh; trợ giúp: vòng sáng kính lúp */}
              {msg?.kind === 'bad' && <img src={art.dust} alt="" className="g-puff absolute top-1/4 left-1/4 z-10 w-1/2" />}
              {glow.length > 0 && msg?.kind === 'ok' && (
                <span className="pointer-events-none absolute inset-0" aria-hidden>
                  {[1, 2, 3].map((n) => (
                    <img
                      key={n}
                      src={art[`ink-${n}`]}
                      alt=""
                      className="g-puff absolute inset-[22%] h-[56%] w-[56%] object-contain opacity-40"
                      style={{ animationDelay: `${(n - 1) * 0.12}s` }}
                    />
                  ))}
                  <img src={art.sparkles} alt="" className="g-ring absolute inset-[15%] z-10 w-[70%]" />
                </span>
              )}
              {glow.length > 0 && msg?.kind === 'help' && (
                <span className="g-sweep absolute inset-0 z-10" aria-hidden>
                  <img src={art.lens} alt="" className="absolute inset-[18%] w-[64%]" />
                </span>
              )}
              <svg
                viewBox="0 0 1024 1024"
                className="fc-board block w-full"
                style={fill(art.sheet)}
                role="group"
                aria-label={t('game.word-search.board_aria', { c: r.char, n: r.big.strokes.length })}
                onPointerDown={onDown}
                onPointerMove={onMove}
                onPointerUp={onUp}
                onPointerCancel={onUp}
                onPointerLeave={() => setHover(-1)}
              >
                <g ref={gRef} transform="scale(1,-1) translate(0,-900)">
                  {/* lớp viền: nét đang chọn có viền mực */}
                  <g aria-hidden>
                    {r.big.strokes.map((d, i) =>
                      sel.includes(i) ? (
                        <path key={i} d={d} fill="none" stroke="var(--color-ink)" strokeWidth={18} strokeLinejoin="round" />
                      ) : null,
                    )}
                  </g>
                  {/* lớp hiển thị */}
                  <g aria-hidden>
                    {r.big.strokes.map((d, i) => (
                      <path
                        key={i}
                        d={d}
                        style={{ transition: 'fill .15s' }}
                        fill={
                          sel.includes(i)
                            ? 'var(--color-brick)'
                            : glow.includes(i)
                              ? 'var(--color-sage)'
                              : hover === i
                                ? 'rgba(87,69,89,.35)'
                                : 'rgba(87,69,89,.15)'
                        }
                      />
                    ))}
                  </g>
                  {/* lớp vùng bấm: đường giữa nét vẽ dày, trong suốt; dùng cho bàn phím và trình đọc màn hình */}
                  <g>
                    {r.big.medians.map((m, i) => (
                      <path
                        key={i}
                        d={`M${m.map((p) => p.join(' ')).join(' L')}`}
                        className="fc-hit"
                        fill="none"
                        stroke="transparent"
                        strokeWidth={90}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        role="button"
                        tabIndex={0}
                        aria-label={t('game.word-search.stroke', { i: i + 1 })}
                        aria-pressed={sel.includes(i)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault()
                            if (playing) toggle(i)
                          }
                        }}
                      />
                    ))}
                  </g>
                </g>
              </svg>
            </div>

            {/* Thông báo */}
            <div aria-live="polite" className="mt-3 min-h-12">
              {msg && (
                <p
                  className={clsx(
                    'g-bounce-in rounded-2xl border-2 border-ink px-4 py-2 text-center text-sm font-bold',
                    msg.kind === 'bad' && 'bg-apricot',
                    msg.kind === 'help' && 'bg-sand',
                    msg.kind === 'ok' && 'bg-sage',
                    msg.kind === 'dup' && 'bg-paper text-ink-soft',
                  )}
                >
                  {msg.kind === 'bad' && t('game.word-search.msg_bad')}
                  {msg.kind === 'dup' && t('game.word-search.msg_dup')}
                  {msg.kind === 'help' && t('game.word-search.msg_help', { c: msg.char, p: msgInfo?.[0] })}
                  {msg.kind === 'ok' && t('game.word-search.msg_ok', { c: msg.char, p: msgInfo?.[0], hv: msgInfo?.[1] || '—' })}
                </p>
              )}
            </div>

            {/* Ô kết quả */}
            <ul
              className="mt-1 flex flex-wrap justify-center gap-2"
              aria-label={t('game.word-search.found_k', { k: Math.min(k, N), n: N })}
            >
              {Array.from({ length: N }, (_, i) => {
                const f = found[i]
                const [py, hv] = f ? info(f.char) : ['', '']
                return (
                  <li
                    key={f ? f.char : `empty${i}`}
                    className={clsx('relative flex h-[88px] w-[70px] flex-col items-center justify-center leading-tight', f && 'fc-bounce')}
                    style={fill(art[f ? (f.helped ? 'tile' : 'tile-found') : 'tile-empty'])}
                  >
                    {f ? (
                      <>
                        {f.helped && (
                          <img
                            src={art.bulb}
                            alt={t('game.word-search.helped')}
                            className="absolute -top-2 -right-2 h-8 w-8 object-contain"
                          />
                        )}
                        <span className="font-kai text-3xl font-bold" lang="zh">
                          {f.char}
                        </span>
                        <span className="text-[10px] text-ink-soft italic">{py}</span>
                        <span className="max-w-full truncate px-1 text-[10px] font-bold">{hv}</span>
                      </>
                    ) : (
                      <span className="text-2xl font-bold text-ink-muted" aria-hidden>
                        ?
                      </span>
                    )}
                  </li>
                )
              })}
            </ul>

            {/* Nút */}
            <div className="mt-4 flex gap-2">
              <button type="button" onClick={check} disabled={!sel.length || !playing} className="btn btn-accent flex-1 py-3">
                <Check size={18} />
                {t('game.word-search.check')}
              </button>
              <button type="button" onClick={() => (setSel([]), setMsg(null))} disabled={!sel.length || !playing} className="btn px-4">
                <Eraser size={16} />
                <span className="hidden sm:inline">{t('game.word-search.clear')}</span>
              </button>
            </div>
            <div className="mt-3 flex flex-wrap justify-center gap-2 text-sm">
              <button type="button" onClick={help} disabled={!playing} className="btn px-4 py-1.5 text-sm">
                <Lightbulb size={15} />
                {t('game.word-search.help')}
              </button>
              <button type="button" onClick={() => setConfirmEnd(true)} disabled={!playing} className="btn px-4 py-1.5 text-sm">
                <Flag size={15} />
                {t('game.word-search.end')}
              </button>
              {supported && (
                <button type="button" onClick={() => speak(r.char)} className="btn px-4 py-1.5 text-sm" aria-label={t('practice.play')}>
                  <Volume2 size={15} />
                  <span className="font-kai" lang="zh">
                    {r.char}
                  </span>
                </button>
              )}
            </div>
            <p className="mt-2 text-center text-xs text-ink-muted">{t('game.word-search.help_note')}</p>

            {confirmEnd && (
              <div
                className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
                role="dialog"
                aria-modal="true"
                aria-labelledby="fc-end-title"
              >
                <div className="box w-full max-w-sm p-5 text-center">
                  <p id="fc-end-title" className="text-lg font-extrabold">
                    {t('game.word-search.end_title')}
                  </p>
                  <p className="mt-2 text-sm text-ink-soft">{t('game.word-search.end_text', { x: Math.max(0, N - k) })}</p>
                  <div className="mt-4 flex gap-2">
                    <button type="button" autoFocus onClick={() => setConfirmEnd(false)} className="btn btn-accent flex-1 py-2.5">
                      {t('game.word-search.keep')}
                    </button>
                    <button type="button" onClick={() => finishRound(found)} className="btn flex-1 py-2.5">
                      {t('game.word-search.end')}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </Scene>
    </GameFrame>
  )
}
