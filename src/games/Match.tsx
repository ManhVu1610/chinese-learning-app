import clsx from 'clsx'
import { Clock, Layers, Link2, Timer } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Choice } from '../components/practice/PracticeSetup'
import { hasMeaning } from '../components/practice/checks'
import { useSpeech } from '../hooks/useSpeech'
import { playCorrect, playWrong } from '../lib/sfx'
import type { Word } from '../types'
import { artMap, cover, usePreloadArt } from './art'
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

const art = artMap(import.meta.glob('./art/match/*.webp', { eager: true, import: 'default' }))

export default function Match() {
  const { t } = useTranslation()
  const { speak, supported } = useSpeech()
  usePreloadArt(art)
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
        setTimeout(() => setLink((l) => (l?.t === t ? null : l)), 520)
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
          }, 1300)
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
      <div className="rounded-3xl border-2 border-ink p-3 sm:p-5" style={cover(art.bg)}>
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
                  'g-flip-card relative aspect-square w-full transition-[translate] duration-300',
                  c.state === 'done' ? 'g-pad-done pointer-events-none' : 'g-card-in',
                  sel && !isBad && '-translate-y-1',
                )}
                style={{ animationDelay: c.state === 'done' ? undefined : `${i * 35}ms` }}
              >
                {/* nối đúng: hai lá lóe sáng trước khi nở hoa */}
                {/* chạm chọn: gợn nước loang quanh lá */}
                {sel && !isBad && <img src={art.ripple} alt="" className="g-ring absolute inset-0 h-full w-full max-w-none" />}
                {sel && picked.length === 2 && !bad.length && <Burst ring={art['spark-ring']} size={84} />}
                <span className={clsx('g-flip-inner', !open && 'is-back', isBad && 'animate-wiggle')}>
                  {/* Mặt trước: lá sen sáng màu + chữ */}
                  <span className="g-face flex items-center justify-center">
                    {c.state === 'done' ? <LotusBloom /> : <LilyPad variant={variant} turn={(i * 37) % 360} />}
                    <span
                      className="relative flex max-w-[78%] flex-col items-center"
                      style={{ textShadow: '0 1px 0 rgba(255,255,255,.7)' }}
                    >
                      {c.state === 'done' ? null : (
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
                    <img src={art.frog} alt="" className="relative w-[58%]" style={{ rotate: `${((i * 47) % 60) - 30}deg` }} />
                  </span>
                </span>
              </button>
            )
          })}
          {/* Dọn sạch ao: cánh sen trôi ngang mặt nước */}
          {cards.length > 0 &&
            cards.every((c) => c.state === 'done') &&
            Array.from({ length: 12 }, (_, i) => (
              <img
                key={i}
                src={art[`petal-${(i % 4) + 1}`]}
                alt=""
                className="g-drift absolute w-7"
                style={
                  {
                    left: `${(i * 29) % 80}%`,
                    top: `${8 + ((i * 37) % 84)}%`,
                    '--dx': `${120 + ((i * 53) % 120)}px`,
                    '--r': `${((i * 71) % 240) - 120}deg`,
                    '--d': `${(i % 5) * 0.06}s`,
                  } as React.CSSProperties
                }
              />
            ))}
          {/* Dây leo nối giữa hai lá vừa nối đúng */}
          {link && (
            <span
              key={link.t}
              className="pointer-events-none absolute z-20"
              style={{
                left: link.x1,
                top: link.y1,
                width: Math.hypot(link.x2 - link.x1, link.y2 - link.y1),
                height: 0,
                transformOrigin: '0 0',
                rotate: `${Math.atan2(link.y2 - link.y1, link.x2 - link.x1)}rad`,
              }}
              aria-hidden
            >
              <img src={art['vine-glow']} alt="" className="g-link absolute left-0 h-20 w-full max-w-none -translate-y-1/2" />
              <img src={art.vine} alt="" className="g-link absolute left-0 h-14 w-full max-w-none -translate-y-1/2" />
            </span>
          )}
        </div>
      </div>
      <p className="mt-3 text-center text-xs text-ink-muted">
        {t('game.mistakes')}: {mistakes}
      </p>
    </GameFrame>
  )
}

/** Lá sen theo trạng thái; `turn` xoay gân lá để mỗi lá trông khác nhau. */
function LilyPad({ variant, turn }: { variant: 'han' | 'other' | 'sel' | 'bad' | 'back'; turn: number }) {
  return (
    <img
      src={art[`pad-${variant}`]}
      alt=""
      draggable={false}
      className="absolute inset-0 h-full w-full drop-shadow-[0_4px_3px_rgba(30,70,80,.35)]"
      style={{ rotate: `${turn}deg` }}
    />
  )
}

/** Nối đúng: hoa sen nở từ nụ tới bông qua 4 hình. */
function LotusBloom() {
  return (
    <>
      {[1, 2, 3].map((n) => (
        <img
          key={n}
          src={art[`lotus-${n}`]}
          alt=""
          className="g-stage absolute inset-0 h-full w-full object-contain"
          style={{ '--i': n - 1 } as React.CSSProperties}
        />
      ))}
      <img src={art['lotus-4']} alt="" className="g-stage-last absolute inset-0 h-full w-full object-contain" />
    </>
  )
}
