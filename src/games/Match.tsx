import clsx from 'clsx'
import { Clock, Layers, Link2, Timer } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Choice } from '../components/practice/PracticeSetup'
import { hasMeaning } from '../components/practice/checks'
import { useSpeech } from '../hooks/useSpeech'
import { playCorrect, playWrong } from '../lib/sfx'
import type { Word } from '../types'
import { gameSfx } from './gameSfx'
import { Burst, fmtTime, GameFrame, GameOver, GameSetup, shuffle, Stat, useSetting, useStopwatch, type Phase } from './shared'

/**
 * Nối thẻ — chủ đề "Ao sen": các lá sen nổi trên mặt ao, nửa mang chữ Hán, nửa mang nghĩa (hoặc pinyin).
 * Chạm hai lá thuộc cùng một từ để chúng nở thành hoa sen. Có chế độ úp lá để luyện trí nhớ.
 * Chi tiết: docs/games/noi-the.md
 */

type Pair = 'meaning' | 'pinyin'
type Mode = 'open' | 'memory'
const PAIRS = [6, 8, 10] as const
type Pace = 'relaxed' | 'normal' | 'rush'
/** Số giây cho mỗi cặp: thời gian một ao = số cặp × giây mỗi cặp. */
const SEC_PER_PAIR: Record<Pace, number> = { relaxed: 10, normal: 7, rush: 4.5 }
const BOARDS = [1, 3, 5] as const

interface Card {
  id: string
  word: Word
  side: 'han' | 'other'
  text: string
  state: 'idle' | 'done'
}

const otherText = (w: Word, pair: Pair) => (pair === 'meaning' ? w.meaning_vi : w.pinyin)

/** Lấy n từ không trùng chữ, không trùng nghĩa/pinyin trên cùng một bàn (tránh hai đáp án). */
function pickWords(pool: Word[], n: number, pair: Pair, used: Set<string>) {
  const out: Word[] = []
  const seenHan = new Set<string>()
  const seenOther = new Set<string>()
  const fresh = shuffle(pool.filter((w) => !used.has(w.id)))
  for (const w of [...fresh, ...shuffle(pool)]) {
    if (out.length === n) break
    const o = otherText(w, pair).trim().toLowerCase()
    if (!o || seenHan.has(w.hanzi) || seenOther.has(o)) continue
    seenHan.add(w.hanzi)
    seenOther.add(o)
    out.push(w)
  }
  return out
}

function makeBoard(words: Word[], pair: Pair): Card[] {
  return shuffle(
    words.flatMap((w) => [
      { id: `${w.id}-h`, word: w, side: 'han' as const, text: w.hanzi, state: 'idle' as const },
      { id: `${w.id}-o`, word: w, side: 'other' as const, text: otherText(w, pair), state: 'idle' as const },
    ]),
  )
}

export default function Match() {
  const { t } = useTranslation()
  const { speak, supported } = useSpeech()
  const [phase, setPhase] = useState<Phase>('setup')
  const [pair, setPair] = useSetting<Pair>('game_match_pair', 'meaning')
  const [mode, setMode] = useSetting<Mode>('game_match_mode', 'open')
  const [pairs, setPairs] = useSetting<number>('game_match_pairs', 6)
  const [boards, setBoards] = useSetting<number>('game_match_boards', 1)
  const [savedPace, setPace] = useSetting<Pace>('game_match_pace', 'normal')
  const pace: Pace = savedPace in SEC_PER_PAIR ? savedPace : 'normal'
  /** thời điểm hết giờ của ao hiện tại, và tổng thời gian của ao */
  const [deadline, setDeadline] = useState({ at: 0, total: 1 })
  const [now, setNow] = useState(0)
  const [timeUp, setTimeUp] = useState(false)
  const [pool, setPool] = useState<Word[]>([])
  const [board, setBoard] = useState(0)
  const [cards, setCards] = useState<Card[]>([])
  const [picked, setPicked] = useState<string[]>([])
  const [bad, setBad] = useState<string[]>([])
  // Dây nối vừa vẽ giữa hai lá nối đúng (toạ độ trong khung mặt ao).
  const [link, setLink] = useState<{ x1: number; y1: number; x2: number; y2: number; t: number } | null>(null)
  const pondRef = useRef<HTMLDivElement>(null)
  const [mistakes, setMistakes] = useState(0)
  const [wrongIds, setWrongIds] = useState<string[]>([])
  const [seen, setSeen] = useState<Word[]>([])
  const [game, setGame] = useState(0)
  const [busy, setBusy] = useState(false)
  const ms = useStopwatch(phase === 'play', game)

  // Đồng hồ đếm ngược của ao: hết giờ là thua.
  useEffect(() => {
    if (phase !== 'play') return
    const id = setInterval(() => {
      const n = performance.now()
      setNow(n)
      if (n >= deadline.at) {
        playWrong()
        setTimeUp(true)
        setPhase('over')
      }
    }, 100)
    return () => clearInterval(id)
  }, [phase, deadline])

  const deal = (src: Word[], n: number, used: Set<string>) => {
    setTimeout(() => gameSfx.deal(Math.min(pairs, src.length) * 2, 0.035), 50)
    const ws = pickWords(src, Math.min(pairs, src.length), pair, used)
    setCards(makeBoard(ws, pair))
    setSeen((s) => [...s, ...ws])
    setPicked([])
    setBoard(n)
    const total = ws.length * SEC_PER_PAIR[pace] * 1000
    setDeadline({ at: performance.now() + total, total })
  }

  const begin = (src = pool) => {
    setSeen([])
    setMistakes(0)
    setWrongIds([])
    setTimeUp(false)
    setGame((g) => g + 1)
    deal(src, 1, new Set())
    setPhase('play')
  }

  if (phase === 'setup')
    return (
      <GameSetup
        game="match"
        filter={hasMeaning}
        onStart={(w) => {
          setPool(w)
          begin(w)
        }}
      >
        <Choice
          label={t('game.match.pair')}
          value={pair}
          options={(['meaning', 'pinyin'] as Pair[]).map((v) => ({ value: v, label: t(`game.match.pair_${v}`) }))}
          onChange={setPair}
        />
        <Choice
          label={t('game.match.mode')}
          value={mode}
          options={(['open', 'memory'] as Mode[]).map((v) => ({ value: v, label: t(`game.match.mode_${v}`) }))}
          onChange={setMode}
        />
        <Choice
          label={t('game.match.pairs')}
          value={String(pairs)}
          options={PAIRS.map((n) => ({ value: String(n), label: String(n) }))}
          onChange={(v) => setPairs(Number(v))}
        />
        <Choice
          label={t('game.match.boards')}
          value={String(boards)}
          options={BOARDS.map((n) => ({ value: String(n), label: String(n) }))}
          onChange={(v) => setBoards(Number(v))}
        />
        <Choice
          label={t('game.match.pace')}
          value={pace}
          options={(['relaxed', 'normal', 'rush'] as Pace[]).map((v) => ({
            value: v,
            label: t(`game.match.pace_${v}`, { s: SEC_PER_PAIR[v] }),
          }))}
          onChange={setPace}
        />
      </GameSetup>
    )

  if (phase === 'over')
    return (
      <GameOver
        game="match"
        win={!timeUp}
        loseText={t('game.match.time_up')}
        lines={[
          { label: t('game.time'), value: fmtTime(ms) },
          { label: t('game.match.matched'), value: seen.length },
          { label: t('game.mistakes'), value: mistakes },
        ]}
        words={seen}
        wrongIds={wrongIds}
        onReplay={() => begin()}
        onSetup={() => setPhase('setup')}
      />
    )

  const tap = (c: Card) => {
    if (busy || c.state === 'done' || picked.includes(c.id)) return
    if (!picked.length) return setPicked([c.id])
    const first = cards.find((x) => x.id === picked[0])!
    // Chạm lại cùng loại thẻ (vd hai thẻ chữ Hán) ở chế độ mở: đổi lựa chọn.
    if (mode === 'open' && first.side === c.side) return setPicked([c.id])
    if (first.word.id === c.word.id && first.side !== c.side) {
      playCorrect()
      // Chỉ đọc từ khi nối đúng (chạm chọn lá thì không đọc).
      if (supported) setTimeout(() => speak(c.word.hanzi), 350)
      setPicked([first.id, c.id])
      setBusy(true)
      // Vẽ dây nối từ lá chọn trước sang lá vừa chạm.
      const pond = pondRef.current
      const a = pond?.querySelector<HTMLElement>(`[data-card="${first.id}"]`)
      const b = pond?.querySelector<HTMLElement>(`[data-card="${c.id}"]`)
      if (pond && a && b) {
        const o = pond.getBoundingClientRect()
        const ra = a.getBoundingClientRect()
        const rb = b.getBoundingClientRect()
        const t = performance.now()
        setLink({
          x1: ra.left + ra.width / 2 - o.left,
          y1: ra.top + ra.height / 2 - o.top,
          x2: rb.left + rb.width / 2 - o.left,
          y2: rb.top + rb.height / 2 - o.top,
          t,
        })
        setTimeout(() => setLink((l) => (l?.t === t ? null : l)), 260)
      }
      setTimeout(() => {
        const next = cards.map((x) => (x.word.id === c.word.id ? { ...x, state: 'done' as const } : x))
        setCards(next)
        setPicked([])
        setBusy(false)
        if (next.every((x) => x.state === 'done')) {
          setTimeout(() => {
            if (board >= boards) setPhase('over')
            else deal(pool, board + 1, new Set(seen.map((w) => w.id)))
          }, 600)
        }
      }, 200)
    } else {
      playWrong()
      setMistakes((m) => m + 1)
      setWrongIds((w) => [...new Set([...w, first.word.id, c.word.id])])
      setPicked([first.id, c.id])
      setBad([first.id, c.id])
      setBusy(true)
      setTimeout(
        () => {
          setPicked([])
          setBad([])
          setBusy(false)
        },
        mode === 'memory' ? 900 : 500,
      )
    }
  }

  const left = Math.max(0, Math.min(1, (deadline.at - now) / deadline.total))
  const cols = cards.length <= 12 ? 'grid-cols-3 sm:grid-cols-4' : 'grid-cols-4 sm:grid-cols-5'
  return (
    <GameFrame
      game="match"
      onExit={() => setPhase('setup')}
      stats={
        <>
          <Stat label={t('game.time')}>
            <Clock size={14} />
            {fmtTime(ms)}
          </Stat>
          <Stat label={t('game.match.board')}>
            <Layers size={14} />
            {board}/{boards}
          </Stat>
          <Stat label={t('game.match.matched')}>
            <Link2 size={14} />
            {cards.filter((c) => c.state === 'done').length / 2}/{cards.length / 2}
          </Stat>
        </>
      }
    >
      {/* Thời gian còn lại của ao */}
      <div className="mb-3 flex items-center gap-2">
        <Timer size={18} className={clsx(left < 0.25 && 'text-brick')} />
        <div className="h-3 flex-1 overflow-hidden rounded-full border-2 border-ink bg-card">
          <div
            className={clsx('h-full rounded-full transition-[width] duration-100', left < 0.25 ? 'bg-brick' : 'bg-[#5aa0b8]')}
            style={{ width: `${left * 100}%` }}
          />
        </div>
        <span className="w-10 text-right text-sm font-bold tabular-nums">{Math.ceil(Math.max(0, deadline.at - now) / 1000)}s</span>
      </div>
      {/* Mặt ao */}
      <div
        className="rounded-3xl border-2 border-ink p-3 sm:p-5"
        style={{
          background:
            'radial-gradient(circle at 20% 30%, rgba(255,255,255,.35) 0 6%, transparent 7%), radial-gradient(circle at 80% 70%, rgba(255,255,255,.25) 0 8%, transparent 9%), linear-gradient(160deg, #9ad7d9, #6fb7c6 60%, #5aa0b8)',
        }}
      >
        <div ref={pondRef} className={clsx('relative grid gap-2.5 sm:gap-4', cols)}>
          {cards.map((c, i) => {
            const open = mode === 'open' || picked.includes(c.id) || c.state === 'done'
            const sel = picked.includes(c.id)
            const isBad = bad.includes(c.id)
            const variant = isBad ? 'bad' : sel ? 'sel' : c.side === 'han' ? 'han' : 'other'
            return (
              <button
                key={c.id}
                data-card={c.id}
                type="button"
                onClick={() => tap(c)}
                disabled={c.state === 'done'}
                aria-label={open ? c.text : t('game.match.hidden')}
                className={clsx(
                  'g-card-in g-flip-card relative aspect-square w-full transition-[translate,scale,opacity] duration-300',
                  c.state === 'done' && 'pointer-events-none scale-75 opacity-0',
                  sel && !isBad && '-translate-y-1',
                )}
                style={{ transitionDelay: c.state === 'done' ? '250ms' : undefined, animationDelay: `${i * 35}ms` }}
              >
                {/* nối đúng: hai lá lóe sáng trước khi nở hoa */}
                {sel && picked.length === 2 && !bad.length && <Burst color="#ff8fab" size={72} />}
                <span className={clsx('g-flip-inner', !open && 'is-back', isBad && 'animate-wiggle')}>
                  {/* Mặt trước: lá sen sáng màu + chữ */}
                  <span className="g-face flex items-center justify-center">
                    <LilyPad variant={variant} turn={(i * 37) % 360} />
                    <span
                      className="relative flex max-w-[78%] flex-col items-center"
                      style={{ textShadow: '0 1px 0 rgba(255,255,255,.7)' }}
                    >
                      {c.state === 'done' ? (
                        <span className="g-bounce-in text-4xl">🪷</span>
                      ) : (
                        <span
                          className={clsx(
                            'line-clamp-3 leading-tight font-bold break-words',
                            c.side === 'han' ? 'font-kai text-2xl sm:text-3xl' : 'text-xs sm:text-sm',
                          )}
                        >
                          {c.text}
                          {c.side === 'han' && pair === 'meaning' && (
                            <span className="block font-sans text-[11px] font-semibold text-ink-soft italic">{c.word.pinyin}</span>
                          )}
                        </span>
                      )}
                    </span>
                  </span>
                  {/* Mặt sau (úp lá): lá sen sẫm màu, có chú ếch ngồi */}
                  <span className="g-face g-face-back flex items-center justify-center">
                    <LilyPad variant="back" turn={(i * 53) % 360} />
                    <span className="relative text-3xl opacity-80">🐸</span>
                  </span>
                </span>
              </button>
            )
          })}
          {/* Dây nối giữa hai lá vừa nối đúng */}
          {link && (
            <svg key={link.t} className="pointer-events-none absolute inset-0 z-20 h-full w-full overflow-visible" aria-hidden>
              <defs>
                <filter id="vine-glow" x="-50%" y="-50%" width="200%" height="200%">
                  <feGaussianBlur stdDeviation="3" result="b" />
                  <feMerge>
                    <feMergeNode in="b" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>
              {[
                { stroke: '#ffe27a', w: 7, glow: true },
                { stroke: '#3f8f46', w: 3, glow: false },
              ].map((ln) => (
                <path
                  key={ln.stroke}
                  className="g-link"
                  pathLength={1}
                  d={`M ${link.x1} ${link.y1} Q ${(link.x1 + link.x2) / 2 + (link.y2 - link.y1) * 0.18} ${(link.y1 + link.y2) / 2 - (link.x2 - link.x1) * 0.18} ${link.x2} ${link.y2}`}
                  fill="none"
                  stroke={ln.stroke}
                  strokeWidth={ln.w}
                  strokeLinecap="round"
                  filter={ln.glow ? 'url(#vine-glow)' : undefined}
                />
              ))}
            </svg>
          )}
        </div>
      </div>
      <p className="mt-3 text-center text-xs text-ink-muted">
        {t('game.mistakes')}: {mistakes}
      </p>
    </GameFrame>
  )
}

/** Màu lá sen theo trạng thái: [mép, giữa, gân]. */
const PAD_COLORS = {
  han: ['#4f9f3f', '#9fdc7c', '#e8ffd8'],
  other: ['#6aa84a', '#c4ec97', '#f4ffe6'],
  sel: ['#b58a1c', '#ffe08a', '#fff8d9'],
  bad: ['#c0504d', '#ffb3b3', '#fff0f0'],
  back: ['#2f6f3a', '#5fae55', '#b9e6a6'],
} as const

/**
 * Lá sen vẽ bằng SVG: hình tròn đầy đủ, màu đậm ở mép nhạt dần vào giữa, gân lá tỏa từ tâm ra (như lá sen thật),
 * chấm sáng ở tâm. `turn` xoay gân lá để mỗi lá trông khác nhau.
 */
function LilyPad({ variant, turn }: { variant: keyof typeof PAD_COLORS; turn: number }) {
  const [edge, mid, vein] = PAD_COLORS[variant]
  const id = `pad-${variant}`
  const veins = 11
  return (
    <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full drop-shadow-[0_4px_0_rgba(40,70,60,.35)]" aria-hidden>
      <defs>
        <radialGradient id={id} cx="45%" cy="40%" r="60%">
          <stop offset="0%" stopColor={mid} />
          <stop offset="70%" stopColor={mid} stopOpacity="0.92" />
          <stop offset="100%" stopColor={edge} />
        </radialGradient>
      </defs>
      <circle cx="50" cy="50" r="47" fill={`url(#${id})`} stroke="#574559" strokeWidth="2" />
      <g transform={`rotate(${turn} 50 50)`} stroke={vein} strokeLinecap="round" fill="none" opacity="0.5">
        {Array.from({ length: veins }, (_, k) => {
          const a = (k / veins) * Math.PI * 2
          const x = 50 + Math.cos(a) * 44
          const y = 50 + Math.sin(a) * 44
          // gân hơi cong cho tự nhiên
          const cx = 50 + Math.cos(a + 0.12) * 22
          const cy = 50 + Math.sin(a + 0.12) * 22
          return <path key={k} d={`M 50 50 Q ${cx} ${cy} ${x} ${y}`} strokeWidth={k % 2 ? 0.9 : 1.3} />
        })}
      </g>
      <circle cx="50" cy="50" r="2.6" fill={vein} />
      {/* ánh sáng phản chiếu trên mặt lá */}
      <ellipse cx="36" cy="30" rx="16" ry="8" fill="#ffffff" opacity="0.18" transform="rotate(-25 36 30)" />
    </svg>
  )
}
