import clsx from 'clsx'
import { Clock, Layers, Lightbulb, Loader2, Play, Volume2, VolumeX } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import Page from '../components/layout/Page'
import { Choice } from '../components/practice/PracticeSetup'
import SettingsSection from '../components/ui/SettingsSection'
import { useSpeech } from '../hooks/useSpeech'
import { playCorrect, playWrong, setSfxEnabled, sfxEnabled } from '../lib/sfx'
import type { Word } from '../types'
import { artMap, cover, fill, usePreloadArt } from './art'
import { gameSfx } from './gameSfx'
import {
  DIFFS,
  HINTS,
  loadIdioms,
  makeBoard,
  rowMax,
  rowScore,
  tilesOf,
  timeBonus,
  type Board,
  type Diff,
  type Idiom,
  type Mode,
} from './idiomsEngine'
import { Confetti, fmtTime, GameFrame, GameOver, Stat, useSetting } from './shared'

/**
 * Ghép thành ngữ: chồng quân mạt chược nhiều tầng, mỗi hàng là một thành ngữ 4 chữ khuyết chữ.
 * Mỗi lượt sáng một ô; chạm đúng chữ trong khay (luôn có chữ đúng) để điền. Xong hàng thì dọn hàng.
 * Giao diện theo khung chung của các trò (Page + SettingsSection, GameFrame, GameOver). Chi tiết: docs/games/ghep-thanh-ngu.md
 */

const art = artMap(import.meta.glob('./art/idioms/*.webp', { eager: true, import: 'default' }))
const PETALS = [1, 2, 3, 4, 5].map((n) => art[`petal-${n}`])

const SAVE_KEY = 'idioms_current'
const BEST_KEY = 'idioms_best'

interface Game {
  board: Board
  /** giữ cho tương thích ván đã lưu trước đây */
  mode: Mode
  /** lượt đang chơi (chỉ số trong board.turns) */
  t: number
  wrong: number[]
  hinted: boolean[]
  elapsed: number
  hintsLeft: number
  counts: boolean
}

const DIFF_NAME: Record<Diff, string> = { easy: 'Dễ', normal: 'Thường', hard: 'Khó' }
const tierCount = (d: Diff) => DIFFS[d].tiers.length

const RULES = [
  'Quân mạt chược xếp nhiều tầng, mỗi hàng là một thành ngữ 4 chữ (成语) bị khuyết chữ.',
  'Mỗi lượt có một ô sáng: chạm đúng chữ trong khay (hoặc phím 1–7) để điền. Khay luôn có sẵn chữ đúng.',
  'Xong hàng nào dọn hàng đó, hết các tầng là thắng. Mỗi lần chọn sai trừ 10% điểm của thành ngữ đó.',
  `Có ${HINTS} lần gợi ý, mỗi lần điền giúp cả một hàng nhưng hàng đó không được điểm.`,
]

const readJSON = <T,>(k: string, d: T): T => {
  try {
    return JSON.parse(localStorage.getItem(k) || 'null') ?? d
  } catch {
    return d
  }
}

const asWord = (i: Idiom) =>
  ({ id: String(i.id), hanzi: i.chars, pinyin: i.pinyin, meaning_vi: i.vi, meaning_en: '', hsk_level: 6 }) as unknown as Word

/** Quân mạt chược watercolor; mặt quân chiếm ~88% phía trên, dưới là cạnh quân. */
function Tile({
  ch,
  state = 'filled',
  size = 'md',
  label,
  innerRef,
}: {
  ch?: string
  state?: 'filled' | 'blank' | 'active' | 'down' | 'done'
  size?: 'md' | 'sm'
  label?: string
  innerRef?: (el: HTMLSpanElement | null) => void
}) {
  return (
    <span
      ref={innerRef}
      aria-label={label}
      className={clsx(
        'relative flex items-center justify-center pb-2.5 font-kai font-bold text-ink select-none',
        size === 'md'
          ? 'h-20 w-[3.1rem] text-4xl sm:h-24 sm:w-15 sm:text-5xl'
          : 'h-[4.4rem] w-11 text-3xl sm:h-20 sm:w-[3.1rem] sm:text-4xl',
      )}
      style={
        state === 'active' ? undefined : fill(art[{ filled: 'tile', blank: 'tile-empty', down: 'tile-back', done: 'tile-done' }[state]])
      }
    >
      {/* ô đang chờ chữ: hình có quầng hồng rộng hơn quân bài, phập phồng */}
      {state === 'active' && (
        <>
          <span className="absolute inset-0" style={fill(art.tile)} />
          <span className="g-glow absolute" style={{ inset: '-10% -15% -10% -14%', ...fill(art['tile-active']) }} />
        </>
      )}
      {state === 'down' ? null : state === 'blank' ? (
        <span className="text-2xl text-ink-muted/60 sm:text-3xl">?</span>
      ) : state === 'active' ? (
        <span className="relative text-3xl text-brick sm:text-4xl">?</span>
      ) : (
        ch
      )}
    </span>
  )
}

export default function Idioms() {
  const { t: tr } = useTranslation()
  const { speak, supported } = useSpeech()
  usePreloadArt(art)
  const [idioms, setIdioms] = useState<Idiom[]>([])
  const [phase, setPhase] = useState<'setup' | 'play' | 'over'>('setup')
  const [diff, setDiff] = useSetting<Diff>('idioms_diff', 'easy')
  const [game, setGame] = useState<Game | null>(() => readJSON<Game | null>(SAVE_KEY, null))
  const [sound, setSound] = useState(sfxEnabled())
  const [banner, setBanner] = useState<{ ok: boolean; row?: number; t: number } | null>(null)
  const [shake, setShake] = useState<number | null>(null)
  const [landed, setLanded] = useState('')
  const [fly, setFly] = useState<{ ch: string; from: DOMRect; to: DOMRect; go: boolean } | null>(null)
  const [trayBusy, setTrayBusy] = useState(false)
  const [rowBurst, setRowBurst] = useState(0)
  const [result, setResult] = useState<null | {
    game: Game
    scores: number[]
    bonus: number
    total: number
    wrongTotal: number
    lost: number
    best: number
  }>(null)
  const cellRefs = useRef(new Map<string, HTMLSpanElement>())
  const trayRefs = useRef<(HTMLButtonElement | null)[]>([])

  useEffect(() => {
    loadIdioms().then(setIdioms)
  }, [])

  // Lưu ván đang chơi để mở lại trang vẫn chơi tiếp được.
  useEffect(() => {
    if (game && phase === 'play') localStorage.setItem(SAVE_KEY, JSON.stringify(game))
  }, [game, phase])

  // Đồng hồ bấm giờ (dừng khi tab ẩn).
  useEffect(() => {
    if (phase !== 'play') return
    const id = setInterval(() => {
      if (!document.hidden) setGame((g) => (g ? { ...g, elapsed: g.elapsed + 250 } : g))
    }, 250)
    return () => clearInterval(id)
  }, [phase])

  const start = () => {
    if (!idioms.length) return
    const b = makeBoard(idioms, diff, `free-${Date.now()}-${Math.random()}`)
    const n = b.rows.length
    setGame({
      board: b,
      mode: 'free',
      t: 0,
      wrong: Array(n).fill(0),
      hinted: Array(n).fill(false),
      elapsed: 0,
      hintsLeft: HINTS,
      counts: false,
    })
    setBanner(null)
    setResult(null)
    setPhase('play')
  }

  const finish = (g: Game) => {
    const n = g.board.rows.length
    const scores = g.board.rows.map((_, i) => rowScore(i, n, g.wrong[i], g.hinted[i]))
    const bonus = timeBonus(g.elapsed, n)
    const total = scores.reduce((a, b) => a + b, 0) + bonus
    const wrongTotal = g.wrong.reduce((a, b) => a + b, 0)
    const lost = Math.round(g.board.rows.reduce((a, _, i) => a + (g.hinted[i] ? 0 : rowMax(i, n)), 0) - scores.reduce((a, b) => a + b, 0))
    const bestMap = readJSON<Record<string, number>>(BEST_KEY, {})
    const best = Math.max(total, bestMap[g.board.diff] ?? 0)
    if (total > (bestMap[g.board.diff] ?? 0)) localStorage.setItem(BEST_KEY, JSON.stringify({ ...bestMap, [g.board.diff]: total }))
    localStorage.removeItem(SAVE_KEY)
    setResult({ game: g, scores, bonus, total, wrongTotal, lost, best })
    // GameOver tự phát tiếng thắng khi hiện ra.
    setTimeout(() => setPhase('over'), 900)
  }

  /** Sang lượt kế; xong hàng thì báo "Chính xác!", xong bàn thì kết thúc. */
  const advance = (g: Game, nextT: number) => {
    const prevRow = g.board.turns[g.t]?.row
    const next = { ...g, t: nextT }
    setGame(next)
    const nextRow = g.board.turns[nextT]?.row
    if (nextRow !== prevRow) {
      setBanner({ ok: true, row: prevRow, t: Date.now() })
      setRowBurst(Date.now())
      gameSfx.groupDone()
      if (supported) setTimeout(() => speak(g.board.rows[prevRow].idiom.chars), 250)
    }
    if (nextT >= g.board.turns.length) finish(next)
    else {
      setTrayBusy(true)
      setTimeout(() => setTrayBusy(false), 260)
    }
  }

  const pick = (k: number) => {
    const g = game
    if (!g || phase !== 'play' || fly || g.t >= g.board.turns.length) return
    const turn = g.board.turns[g.t]
    const ch = turn.tray[k]
    if (ch === undefined) return
    const want = [...g.board.rows[turn.row].idiom.chars][turn.pos]
    if (ch === want) {
      playCorrect()
      const from = trayRefs.current[k]?.getBoundingClientRect()
      const to = cellRefs.current.get(`${turn.row}-${turn.pos}`)?.getBoundingClientRect()
      if (from && to && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        setFly({ ch, from, to, go: false })
        requestAnimationFrame(() => requestAnimationFrame(() => setFly((f) => (f ? { ...f, go: true } : f))))
        setTimeout(() => {
          setFly(null)
          setLanded(`${turn.row}-${turn.pos}`)
          advance(g, g.t + 1)
        }, 300)
      } else advance(g, g.t + 1)
    } else {
      playWrong()
      const wrong = [...g.wrong]
      wrong[turn.row]++
      setGame({ ...g, wrong })
      setShake(k)
      setTimeout(() => setShake(null), 420)
      setBanner({ ok: false, t: Date.now() })
    }
  }

  const applyHint = () => {
    const g = game
    if (!g || g.hintsLeft <= 0 || fly) return
    const row = g.board.turns[g.t].row
    let nt = g.t
    while (nt < g.board.turns.length && g.board.turns[nt].row === row) nt++
    const hinted = [...g.hinted]
    hinted[row] = true
    gameSfx.hint()
    advance({ ...g, hinted, hintsLeft: g.hintsLeft - 1 }, nt)
  }

  // Phím 1–7 chọn quân trong khay.
  useEffect(() => {
    if (phase !== 'play') return
    const onKey = (e: KeyboardEvent) => {
      const n = Number(e.key)
      if (n >= 1 && n <= 7) pick(n - 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  // Ẩn banner sau một lúc.
  useEffect(() => {
    if (!banner) return
    const id = setTimeout(() => setBanner(null), banner.ok ? 2600 : 1600)
    return () => clearTimeout(id)
  }, [banner])

  /* ===================== MÀN BẮT ĐẦU ===================== */
  if (phase === 'setup') {
    const resumable = game && game.t < game.board.turns.length
    const best = readJSON<Record<string, number>>(BEST_KEY, {})
    return (
      <Page
        feature="games"
        size="narrow"
        title={tr('game.idioms.name')}
        description={tr('game.idioms.intro')}
        crumbs={[{ label: tr('game.idioms.name') }]}
      >
        <div className="space-y-3">
          <SettingsSection title={tr('game.how_to')} defaultOpen storageKey="howto_idioms">
            <ul className="list-disc space-y-1 pl-5 text-sm text-ink-soft">
              {RULES.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </SettingsSection>

          <SettingsSection
            title={tr('practice.options')}
            summary={`${DIFF_NAME[diff]} · ${tierCount(diff)} tầng · ${tilesOf(diff)} quân`}
            defaultOpen
            storageKey="practice_options_idioms"
          >
            <Choice
              label="Độ khó"
              value={diff}
              onChange={setDiff}
              options={(['easy', 'normal', 'hard'] as Diff[]).map((d) => ({ value: d, label: DIFF_NAME[d] }))}
            />
            <p className="mt-2 text-sm text-ink-soft">
              {tierCount(diff)} tầng · {tilesOf(diff)} quân · khay {DIFFS[diff].tray} chữ
              {best[diff] ? ` · cao nhất ${best[diff]} điểm` : ''}
            </p>
          </SettingsSection>

          {resumable && game && (
            <button type="button" onClick={() => setPhase('play')} className="btn w-full py-2.5">
              <Play size={16} />
              Chơi tiếp bàn đang dở · {DIFF_NAME[game.board.diff]} · {game.board.turns[game.t].row}/{game.board.rows.length} hàng
            </button>
          )}

          <button type="button" onClick={start} disabled={!idioms.length} className="btn btn-accent w-full py-3">
            {idioms.length ? <Play size={18} /> : <Loader2 size={18} className="animate-spin" />}
            {idioms.length ? `Bắt đầu · ${DIFF_NAME[diff]}` : tr('common.loading')}
          </button>
        </div>
      </Page>
    )
  }

  /* ===================== MÀN KẾT QUẢ ===================== */
  if (phase === 'over' && result) {
    const g = result.game
    const idiomPts = result.scores.reduce((a, b) => a + b, 0)
    const wrongIds = g.board.rows.filter((_, i) => g.wrong[i] > 0 || g.hinted[i]).map((r) => String(r.idiom.id))
    return (
      <GameOver
        game="idioms"
        win
        lines={[
          { label: 'Điểm', value: result.total },
          { label: 'Thành ngữ', value: idiomPts },
          { label: 'Thưởng thời gian', value: `+${result.bonus}` },
          { label: 'Thời gian', value: fmtTime(g.elapsed) },
          { label: 'Lần chọn sai', value: result.wrongTotal ? `${result.wrongTotal} (−${result.lost})` : 0 },
          { label: `Cao nhất · ${DIFF_NAME[g.board.diff]}`, value: result.best },
        ]}
        words={g.board.rows.map((r) => asWord(r.idiom))}
        wrongIds={wrongIds}
        onReplay={start}
        onSetup={() => setPhase('setup')}
      />
    )
  }

  /* ===================== MÀN CHƠI ===================== */
  if (!game) return <section className="p-8 text-center text-ink-soft">{tr('common.loading')}</section>
  const b = game.board
  const n = b.rows.length
  const turn = b.turns[Math.min(game.t, b.turns.length - 1)]
  const cur = game.t < b.turns.length ? turn.row : n
  const filledAt = (ri: number, pos: number) => {
    const row = b.rows[ri]
    const k = row.blanks.indexOf(pos)
    if (k < 0) return true
    if (ri < cur) return true
    if (ri > cur) return false
    const firstTurn = b.turns.findIndex((x) => x.row === ri)
    return game.t - firstTurn > k
  }
  const tiers = DIFFS[b.diff].tiers
  let tierNow = tiers.length
  for (let ti = 0, sum = 0; ti < tiers.length; ti++) {
    sum += tiers[ti]
    if (cur < sum) {
      tierNow = ti + 1
      break
    }
  }
  // Bàn: hàng đang chơi + hàng kế (mở mặt), các hàng sâu hơn úp mặt lấp ló.
  const deeper = b.rows.slice(cur + 2, cur + 2 + 3)
  const bannerRow = banner?.ok && banner.row != null ? b.rows[banner.row].idiom : null
  return (
    <GameFrame
      game="idioms"
      onExit={() => setPhase('setup')}
      stats={
        <>
          <Stat label="Số hàng đã xong">
            <Layers size={14} />
            {cur}/{n}
          </Stat>
          <Stat label="Thời gian">
            <Clock size={14} />
            {fmtTime(game.elapsed)}
          </Stat>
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
        </>
      }
    >
      <div className="pb-72 md:pb-0">
        {/* Tiến độ theo tầng */}
        <div className="flex items-center gap-2">
          <div className="flex flex-1 gap-1">
            {tiers.map((size, ti) => {
              const startRow = tiers.slice(0, ti).reduce((a, c) => a + c, 0)
              const p = Math.max(0, Math.min(1, (cur - startRow) / size))
              return (
                <span key={ti} className="h-2.5 overflow-hidden rounded-full border-2 border-ink bg-card" style={{ flex: size }}>
                  <span className="block h-full bg-sage transition-[width] duration-500" style={{ width: `${p * 100}%` }} />
                </span>
              )
            })}
          </div>
          <span className="text-xs font-bold whitespace-nowrap text-ink-soft">
            Tầng {tierNow}/{tiers.length}
          </span>
        </div>

        {/* Bàn chơi */}
        <div className="box relative mt-3 overflow-hidden px-2 py-6" style={{ minHeight: 330, ...cover(art.bg) }}>
          {rowBurst > 0 && Date.now() - rowBurst < 1500 && <Confetti key={rowBurst} count={26} images={PETALS} />}
          {/* Hàng vừa xong: bốn quân xanh bạc hà, vệt cọ quét qua rồi tan */}
          {rowBurst > 0 && bannerRow && Date.now() - rowBurst < 1000 && (
            <div key={`done-${rowBurst}`} className="g-blink absolute inset-x-0 top-6 z-10 flex justify-center gap-2" aria-hidden>
              {[...bannerRow.chars].map((ch, i) => (
                <Tile key={i} ch={ch} state="done" />
              ))}
              <img src={art.sweep} alt="" className="g-sweep absolute top-1/2 left-1/2 -mt-14 -ml-44 h-24 w-88 max-w-none" />
              <img src={art.sparkles} alt="" className="g-ring absolute top-0 h-24" />
            </div>
          )}
          <div className="flex flex-col items-center gap-3">
            {[cur, cur + 1].map((ri, k) =>
              ri < n ? (
                <div
                  key={ri}
                  className={clsx('flex gap-2 transition-all duration-500', k === 1 && 'opacity-70')}
                  role="group"
                  aria-label={k === 0 ? `Hàng đang chơi, thành ngữ thứ ${ri + 1}` : `Hàng kế tiếp`}
                >
                  {[...b.rows[ri].idiom.chars].map((ch, pos) => {
                    const isActive = k === 0 && game.t < b.turns.length && turn.row === ri && turn.pos === pos
                    const filled = filledAt(ri, pos)
                    return (
                      <span key={pos} className="relative">
                        {landed === `${ri}-${pos}` && (
                          <img src={art.dust} alt="" className="g-puff absolute -bottom-3 -left-1/4 w-[150%] max-w-none" />
                        )}
                        <Tile
                          ch={ch}
                          size={k === 0 ? 'md' : 'sm'}
                          state={isActive ? 'active' : filled ? 'filled' : 'blank'}
                          label={isActive ? 'Ô đang sáng' : filled ? ch : 'Ô trống'}
                          innerRef={(el) => {
                            if (el) cellRefs.current.set(`${ri}-${pos}`, el)
                          }}
                        />
                      </span>
                    )
                  })}
                </div>
              ) : (
                <div key={`empty-${k}`} className="h-[4.4rem] sm:h-20" />
              ),
            )}
            {/* Các tầng sâu: quân úp mặt, xếp chồng lấp ló */}
            <div className="relative h-24 w-[15rem] sm:h-28 sm:w-[17.5rem]" aria-hidden>
              {deeper.map((_, d) => (
                <div
                  key={cur + 2 + d}
                  className="absolute inset-x-0 flex justify-center gap-2"
                  style={{ top: d * 14, zIndex: 3 - d, opacity: 1 - d * 0.2 }}
                >
                  {[0, 1, 2, 3].map((c) => (
                    <Tile key={c} state="down" size="sm" />
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Phản hồi */}
        <div className="mt-3 min-h-20" aria-live="polite">
          {banner &&
            (banner.ok && bannerRow ? (
              <p key={banner.t} className="g-bounce-in mx-auto max-w-xl px-8 py-4 text-center" style={fill(art['banner-ok'])}>
                <b>Chính xác!</b> <span className="font-kai text-xl font-bold">{bannerRow.chars}</span>
                <span className="block text-sm text-ink-soft">
                  {bannerRow.pinyin} · {bannerRow.vi}
                </span>
              </p>
            ) : (
              <p key={banner.t} className="g-bounce-in mx-auto max-w-xl px-8 py-4 text-center font-bold" style={fill(art['banner-bad'])}>
                Chưa đúng. Thử chữ khác nhé.
              </p>
            ))}
        </div>

        {/* Khay chữ: trên điện thoại ghim ở cuối màn hình */}
        {game.t < b.turns.length && (
          <div className="fixed inset-x-0 bottom-20 z-30 px-3 md:static md:mt-1 md:px-0">
            <div
              className="relative mx-auto flex max-w-xl flex-wrap justify-center gap-x-2 gap-y-1 px-10 pt-3 pb-9 sm:pb-10"
              style={fill(art.tray)}
            >
              {trayBusy && (
                <Loader2 size={14} className="absolute top-2 right-2 animate-spin text-ink-soft" aria-label="Đang làm mới khay" />
              )}
              {turn.tray.map((ch, k) => (
                <button
                  key={`${game.t}-${k}`}
                  ref={(el) => {
                    trayRefs.current[k] = el
                  }}
                  type="button"
                  onClick={() => pick(k)}
                  aria-label={`Chữ ${ch}, phím ${k + 1}`}
                  className={clsx(
                    'g-fade-up relative transition-transform hover:-translate-y-1 active:translate-y-1',
                    shake === k && 'animate-wiggle',
                  )}
                  style={{ animationDelay: `${k * 35}ms` }}
                >
                  <Tile ch={ch} size="md" />
                  <span className="absolute top-1 left-1.5 text-[10px] font-bold text-ink-muted">{k + 1}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Gợi ý */}
        <div className="mt-4 flex flex-col items-center gap-2 text-sm">
          <button
            type="button"
            onClick={applyHint}
            disabled={game.hintsLeft <= 0 || game.t >= b.turns.length}
            className="btn px-4 py-1.5 text-sm disabled:opacity-40"
          >
            <Lightbulb size={15} />
            Gợi ý · điền giúp một hàng ({game.hintsLeft}/{HINTS})
          </button>
          <p className="text-xs text-ink-muted">Phím 1–{turn.tray.length} để chọn chữ trong khay. Hàng dùng gợi ý không được điểm.</p>
        </div>
      </div>

      {/* Chữ bay từ khay vào ô */}
      {fly && (
        <span
          className="pointer-events-none fixed z-50"
          style={{
            left: fly.from.left,
            top: fly.from.top,
            transition: 'transform .28s cubic-bezier(.3,.8,.3,1)',
            transform: fly.go ? `translate(${fly.to.left - fly.from.left}px, ${fly.to.top - fly.from.top}px)` : 'none',
          }}
          aria-hidden
        >
          {/* vệt vàng kéo theo và bụi khi quân chạm bàn */}
          <img src={art.trail} alt="" className="g-puff absolute top-1/2 right-1/2 w-28 max-w-none" />
          <Tile ch={fly.ch} size="md" />
        </span>
      )}
    </GameFrame>
  )
}
