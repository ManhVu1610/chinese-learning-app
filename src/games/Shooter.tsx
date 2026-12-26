import clsx from 'clsx'
import { Flag, Gauge, Keyboard, Pause, Play } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Choice } from '../components/practice/PracticeSetup'
import { hasMeaning } from '../components/practice/checks'
import { useSpeech } from '../hooks/useSpeech'
import { convertPinyinInput, stripTones } from '../lib/pinyinInput'
import { playCorrect, playWrong } from '../lib/sfx'
import type { Word } from '../types'
import { artMap, cover, usePreloadArt } from './art'
import { gameSfx } from './gameSfx'
import { ArtIcon, GameFrame, GameOver, GameSetup, Lives, shuffle, Stat, useSetting, type Phase } from './shared'

/**
 * Bắn từ — chủ đề "Hội đèn lồng": đèn lồng mang NGHĨA tiếng Việt bay lên trời đêm, kèm chữ cái đầu của pinyin
 * và các ô trống. Nhớ ra từ rồi gõ đủ pinyin để bắn tên trúng đèn trước khi nó bay mất. Chi tiết: docs/games/ban-tu.md
 */

type Speed = 'slow' | 'normal' | 'fast'
/** Thời gian (ms) một đèn bay hết màn và khoảng cách giữa hai đèn (ms) ở mốc đầu tiên. */
const SPEED: Record<Speed, { travel: number; gap: number }> = {
  slow: { travel: 19000, gap: 4200 },
  normal: { travel: 15000, gap: 3400 },
  fast: { travel: 11000, gap: 2600 },
}
const LIVES = 4
const MAX_ON_SKY = 5
/** Mỗi mốc gồm bấy nhiêu từ; qua mốc thì đèn bay nhanh hơn 8%. */
const PER_MILESTONE = 8
const WORDS = [16, 24, 40] as const

const art = artMap(import.meta.glob('./art/shooter/*.webp', { eager: true, import: 'default' }))
/** Đèn lồng: rộng (px) trên màn hẹp / rộng, cao = rộng × LANTERN_RATIO; tâm khung chữ ở LANTERN_MID chiều cao. */
const LANTERN_W = [142, 172] as const
const LANTERN_RATIO = 440 / 326
const LANTERN_MID = 0.46

interface Lantern {
  id: number
  word: Word
  key: string
  x: number
  /** thời gian đã bay (ms) — cộng dồn theo khung hình để tạm dừng được */
  age: number
  travel: number
  end?: { at: number; how: 'hit' | 'escaped' }
}

/** Pinyin dạng so sánh: bỏ thanh, số thanh, khoảng trắng, dấu nháy. "wǎnfàn" = "wan3fan4" = "wanfan". */
export const pinyinKey = (s: string) => stripTones(convertPinyinInput(s)).replace(/[^a-z]/g, '')

export default function Shooter() {
  const { t } = useTranslation()
  const { speak, supported } = useSpeech()
  usePreloadArt(art)
  const [phase, setPhase] = useState<Phase>('setup')
  const [savedSpeed, setSpeed] = useSetting<Speed>('game_shoot_speed', 'normal')
  const speed: Speed = savedSpeed in SPEED ? savedSpeed : 'normal'
  const [total, setTotal] = useSetting<number>('game_shoot_words', 24)
  const [pool, setPool] = useState<Word[]>([])
  const [input, setInput] = useState('')
  const [shake, setShake] = useState(false)
  const [paused, setPaused] = useState(false)
  const [fast, setFast] = useState(false)
  const [arrow, setArrow] = useState<{ x: number; y: number; id: number } | null>(null)
  const [, setFrame] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const sceneRef = useRef<HTMLDivElement>(null)
  const g = useRef({
    queue: [] as Word[],
    lanterns: [] as Lantern[],
    next: 0,
    untilNext: 0,
    lives: LIVES,
    score: 0,
    hits: 0,
    combo: 0,
    best: 0,
    wrong: new Set<string>(),
    seen: [] as Word[],
    seq: 0,
    clock: 0,
  })
  const s = g.current
  const cfg = SPEED[speed]
  const milestone = Math.floor(s.next / PER_MILESTONE)
  const milestones = Math.ceil(s.queue.length / PER_MILESTONE)

  const begin = (words = pool) => {
    g.current = {
      queue: shuffle(words).slice(0, total),
      lanterns: [],
      next: 0,
      untilNext: 500,
      lives: LIVES,
      score: 0,
      hits: 0,
      combo: 0,
      best: 0,
      wrong: new Set(),
      seen: [],
      seq: 0,
      clock: 0,
    }
    setInput('')
    setPaused(false)
    setPhase('play')
    setTimeout(() => inputRef.current?.focus(), 50)
  }

  // Vòng lặp khung hình: thả đèn, cho đèn bay, đèn bay khỏi màn thì mất mạng.
  useEffect(() => {
    if (phase !== 'play' || paused) return
    let id = 0
    let last = performance.now()
    const tick = (now: number) => {
      const st = g.current
      const dt = Math.min(64, now - last) * (fast ? 1.5 : 1)
      last = now
      st.clock += dt
      const ms = Math.floor(st.next / PER_MILESTONE)
      const factor = Math.pow(0.92, ms) // mỗi mốc nhanh hơn
      st.untilNext -= dt
      const flying = st.lanterns.filter((l) => !l.end)
      if (st.next < st.queue.length && st.untilNext <= 0 && flying.length < MAX_ON_SKY) {
        const word = st.queue[st.next++]
        const lastX = st.lanterns.at(-1)?.x ?? -100
        let x = 10 + Math.random() * 80
        if (Math.abs(x - lastX) < 20) x = ((x + 40) % 80) + 10
        st.lanterns.push({ id: ++st.seq, word, key: pinyinKey(word.pinyin), x, age: 0, travel: cfg.travel * factor })
        st.seen.push(word)
        st.untilNext = cfg.gap * factor
      }
      for (const l of flying) {
        l.age += dt
        if (l.age >= l.travel) {
          l.end = { at: st.clock, how: 'escaped' }
          st.lives--
          st.combo = 0
          st.wrong.add(l.word.id)
          playWrong()
        }
      }
      // Đèn bị bắn vỡ giữ lại 3,7 giây để mảnh vỡ bay hết và chữ đáp án hiện đủ lâu để đọc; đèn bay mất thì 0,8 giây.
      st.lanterns = st.lanterns.filter((l) => !l.end || st.clock - l.end.at < (l.end.how === 'hit' ? 3700 : 800))
      setFrame(now)
      if (st.lives <= 0 || (st.next >= st.queue.length && !st.lanterns.some((l) => !l.end))) {
        setTimeout(() => setPhase('over'), 2400)
        return
      }
      id = requestAnimationFrame(tick)
    }
    id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
  }, [phase, paused, fast, cfg])

  /** Kích thước đèn và vị trí tâm khung chữ của một đèn trong cảnh (px). */
  const lanternW = (sceneRef.current?.clientWidth ?? 800) < 520 ? LANTERN_W[0] : LANTERN_W[1]
  const lanternH = lanternW * LANTERN_RATIO
  const placeOf = (l: Lantern) => {
    const w = sceneRef.current?.clientWidth ?? 800
    const h = sceneRef.current?.clientHeight ?? 480
    const p = Math.min(1, l.age / l.travel)
    const half = lanternW / 2 + 4
    return {
      x: Math.max(half, Math.min(w - half, (l.x / 100) * w)),
      // Từ sau rặng đồi dưới đáy bay lên tới khi khung chữ khuất mép trên.
      top: h * 0.94 - p * (h * 0.94 + lanternH * 0.62),
    }
  }

  const shootAt = (l: Lantern) => {
    gameSfx.whoosh()
    setTimeout(() => gameSfx.pop(), 140)
    const st = g.current
    l.end = { at: st.clock, how: 'hit' }
    st.hits++
    st.combo++
    st.best = Math.max(st.best, st.combo)
    st.score += 10 + Math.min(st.combo - 1, 5) * 2
    playCorrect()
    if (supported) setTimeout(() => speak(l.word.hanzi), 250)
    const { x, top } = placeOf(l)
    setArrow({ x, y: top + lanternH * LANTERN_MID, id: performance.now() })
  }

  /** Gõ đủ pinyin của một đèn là bắn ngay; nhiều đèn khớp thì bắn đèn bay cao nhất (sắp mất). */
  const onChange = (v: string) => {
    const k = pinyinKey(v)
    const hit = g.current.lanterns.filter((l) => !l.end && l.key === k).sort((a, b) => b.age / b.travel - a.age / a.travel)[0]
    if (k && hit) {
      shootAt(hit)
      setInput('')
      return
    }
    setInput(v)
  }
  const onEnter = () => {
    if (!input.trim()) return
    g.current.combo = 0
    playWrong()
    setShake(true)
    setTimeout(() => setShake(false), 400)
    setInput('')
  }

  if (phase === 'setup')
    return (
      <GameSetup
        game="shooter"
        filter={hasMeaning}
        onStart={(w) => {
          setPool(w)
          begin(w)
        }}
      >
        <Choice
          label={t('game.speed')}
          value={speed}
          options={(['slow', 'normal', 'fast'] as Speed[]).map((v) => ({ value: v, label: t(`game.speed_${v}`) }))}
          onChange={setSpeed}
        />
        <Choice
          label={t('game.shooter.count')}
          value={String(total)}
          options={WORDS.map((n) => ({ value: String(n), label: String(n) }))}
          onChange={(v) => setTotal(Number(v))}
        />
      </GameSetup>
    )

  if (phase === 'over')
    return (
      <GameOver
        game="shooter"
        win={s.lives > 0}
        lines={[
          { label: t('game.score'), value: s.score },
          { label: t('game.shooter.hits'), value: `${s.hits}/${s.seen.length}` },
          { label: t('game.best_combo'), value: s.best },
        ]}
        words={s.seen}
        wrongIds={[...s.wrong]}
        onReplay={() => begin()}
        onSetup={() => setPhase('setup')}
      />
    )

  const typed = pinyinKey(input)
  return (
    <GameFrame
      game="shooter"
      onExit={() => setPhase('setup')}
      stats={
        <>
          <Stat label={t('game.shooter.milestone')}>
            <Flag size={14} />
            {Math.min(milestone + 1, milestones)}/{milestones}
          </Stat>
          <Stat label={t('game.score')}>
            <span key={s.score} className="g-pop inline-block">
              <ArtIcon name="star" /> {s.score}
            </span>
          </Stat>
          {s.combo > 1 && (
            <Stat className="bg-sand" label={t('game.combo')}>
              <ArtIcon name="flame" />x{s.combo}
            </Stat>
          )}
          <Lives left={Math.max(0, s.lives)} total={LIVES} />
          <button type="button" onClick={() => setFast(!fast)} className="btn px-2 py-1 text-xs" title={t('game.speed')}>
            <Gauge size={14} />
            {fast ? '1.5×' : '1×'}
          </button>
          <button
            type="button"
            onClick={() => {
              setPaused(!paused)
              if (paused) setTimeout(() => inputRef.current?.focus(), 30)
            }}
            className="btn p-1.5"
            aria-label={paused ? t('game.resume') : t('game.pause')}
            title={paused ? t('game.resume') : t('game.pause')}
          >
            {paused ? <Play size={14} /> : <Pause size={14} />}
          </button>
        </>
      }
    >
      {/* Trời đêm hội */}
      <div
        ref={sceneRef}
        className="relative h-[58vh] min-h-80 overflow-hidden rounded-3xl border-2 border-ink select-none"
        style={cover(art.bg, 'bottom')}
        onClick={() => inputRef.current?.focus()}
      >
        {/* Qua mốc: hai chùm pháo hoa nở ở xa */}
        {milestone > 0 && s.next < s.queue.length && (
          <div key={milestone} aria-hidden>
            <img src={art['firework-1']} alt="" className="g-firework absolute top-[8%] left-[12%] h-24" />
            <img
              src={art['firework-2']}
              alt=""
              className="g-firework absolute top-[14%] right-[12%] h-28"
              style={{ animationDelay: '.35s' }}
            />
          </div>
        )}
        {s.lanterns.map((l) => {
          const { x, top } = placeOf(l)
          // Phần pinyin người chơi đã gõ khớp với đèn này thì hiện ra.
          const shown = typed && l.key.startsWith(typed) ? typed.length : 1
          if (l.end?.how === 'hit')
            return (
              <div key={l.id} className="pointer-events-none absolute" style={{ left: x, top: top + lanternH * LANTERN_MID }}>
                <LanternShatter seed={l.id} />
                <div className="g-answer absolute top-0 left-0 z-30 flex flex-col items-center whitespace-nowrap">
                  <span className="font-kai text-5xl font-bold text-white" style={{ textShadow: '0 0 12px #ffb347, 0 2px 0 #7a1d22' }}>
                    {l.word.hanzi}
                  </span>
                  <span className="mt-1 rounded-full bg-black/45 px-3 py-0.5 text-base font-bold text-amber-50">
                    {l.word.pinyin} · {l.word.meaning_vi}
                  </span>
                </div>
              </div>
            )
          const keySize = Math.min(16, (lanternW * 0.6) / (l.key.length * 0.75))
          return (
            <div
              key={l.id}
              className="absolute -translate-x-1/2"
              style={{ left: x, top, width: lanternW, height: lanternH, rotate: `${Math.sin((s.clock + l.id * 900) / 500) * 3}deg` }}
            >
              <img
                src={art[`lantern-${(l.id % 3) + 1}`]}
                alt=""
                draggable={false}
                className={clsx('absolute inset-0 h-full w-full transition-opacity duration-500', l.end && 'opacity-0')}
                style={{ filter: 'drop-shadow(0 0 14px rgba(255,190,110,.55))' }}
              />
              {l.end && <img src={art.smoke} alt="" className="g-puff absolute top-1/2 left-1/4 w-1/2" />}
              <span
                className={clsx(
                  'absolute flex flex-col items-center justify-center text-center text-ink transition-opacity duration-500',
                  l.end && 'opacity-0',
                )}
                style={{ left: '17%', right: '17%', top: '31%', bottom: '39%' }}
              >
                <span className="line-clamp-2 text-[13px] leading-[1.15] font-bold sm:text-sm sm:leading-[1.15]">{l.word.meaning_vi}</span>
                <span className="font-mono leading-tight font-bold tracking-[0.15em] text-brick" style={{ fontSize: keySize }}>
                  {l.key.slice(0, shown)}
                  <span className="text-ink-soft">{'_'.repeat(Math.max(0, l.key.length - shown))}</span>
                </span>
              </span>
            </div>
          )
        })}
        {arrow && <Arrow key={arrow.id} to={arrow} scene={sceneRef.current} />}
        {/* Cung ở giữa đáy: hình gốc quay ngang nên xoay 90° cho hướng lên; đang gõ thì giương cung */}
        <div
          className="pointer-events-none absolute bottom-0 left-1/2 z-10 h-20 w-32 -translate-x-1/2 drop-shadow-[0_0_3px_rgba(255,236,200,.9)]"
          aria-hidden
        >
          <img
            src={art.bow}
            alt=""
            className={clsx('absolute top-1/2 left-1/2 h-32 max-w-none', typed && 'opacity-0')}
            style={{ transform: 'translate(-50%,-50%) rotate(90deg)' }}
          />
          <img
            src={art['bow-drawn']}
            alt=""
            className={clsx('absolute top-1/2 left-1/2 h-32 max-w-none', !typed && 'opacity-0')}
            style={{ transform: 'translate(-50%,-50%) rotate(90deg)' }}
          />
          <img src={art.arrow} alt="" className="absolute left-1/2 h-20 max-w-none -translate-x-1/2" style={{ bottom: typed ? 4 : 14 }} />
        </div>
        {paused && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/40 text-2xl font-extrabold text-white">
            {t('game.paused')}
          </div>
        )}
      </div>

      <form
        className={clsx('mt-3 flex gap-2', shake && 'animate-wiggle')}
        onSubmit={(e) => {
          e.preventDefault()
          onEnter()
        }}
      >
        <label className="relative flex-1">
          <Keyboard size={16} className="absolute top-1/2 left-3 -translate-y-1/2 text-ink-muted" />
          <input
            ref={inputRef}
            value={input}
            disabled={paused}
            onChange={(e) => onChange(e.target.value)}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            placeholder={t('game.shooter.ph')}
            className="field pl-9 text-lg"
          />
        </label>
      </form>
      <p className="mt-2 text-center text-xs text-ink-muted">{t('game.shooter.tip')}</p>
    </GameFrame>
  )
}

/** Mũi tên bay từ cây cung ở giữa đáy tới đèn vừa bắn trong 150 ms. */
function Arrow({ to, scene }: { to: { x: number; y: number }; scene: HTMLDivElement | null }) {
  const [go, setGo] = useState(false)
  useEffect(() => {
    const id = requestAnimationFrame(() => setGo(true))
    return () => cancelAnimationFrame(id)
  }, [])
  if (!scene) return null
  const fromX = scene.clientWidth / 2
  const fromY = scene.clientHeight - 30
  const angle = (Math.atan2(to.y - fromY, to.x - fromX) * 180) / Math.PI + 90
  return (
    <span
      className="pointer-events-none absolute z-20 transition-[left,top,opacity] ease-out"
      style={{
        left: go ? to.x : fromX,
        top: go ? to.y : fromY,
        opacity: go ? 0 : 1,
        transitionDuration: '150ms, 150ms, 120ms',
        transitionDelay: '0ms, 0ms, 140ms',
        rotate: `${angle}deg`,
      }}
      aria-hidden
    >
      {/* vệt gió: hình gốc chéo lên phải ~27° nên xoay lại cho dọc theo thân tên */}
      <img
        src={art.trail}
        alt=""
        className="absolute top-6 left-0 w-24 max-w-none"
        style={{ transform: 'translate(-50%,0) rotate(-63deg)' }}
      />
      <img src={art.arrow} alt="" className="absolute h-20 max-w-none -translate-x-1/2 -translate-y-1/2" />
    </span>
  )
}

/**
 * Đèn lồng vỡ: lóe sáng ở tâm, ~14 mảnh giấy đỏ hình tam giác văng ra theo đường cong rồi rơi xuống,
 * 2 khung vàng (chóp, đáy) rơi, cùng tàn lửa lấp lánh. Vị trí, góc, độ xa ngẫu nhiên theo `seed` nên mỗi đèn vỡ khác nhau.
 */
function LanternShatter({ seed }: { seed: number }) {
  const [parts] = useState(() => {
    let x = seed * 9301 + 49297
    const rnd = () => (x = (x * 9301 + 49297) % 233280) / 233280
    const shards = Array.from({ length: 14 }, (_, i) => {
      const a = (i / 14) * Math.PI * 2 + rnd() * 0.4
      const dist = 60 + rnd() * 80
      const w = 18 + rnd() * 16
      return {
        w,
        dx: Math.cos(a) * dist,
        py: Math.sin(a) * dist * 0.6 - 30,
        dy: Math.sin(a) * dist * 0.4 + 140 + rnd() * 80,
        r: (rnd() - 0.5) * 720,
        src: art[`shard-${(i % 6) + 1}`],
        delay: rnd() * 60,
      }
    })
    const embers = Array.from({ length: 12 }, () => {
      const a = rnd() * Math.PI * 2
      const dist = 40 + rnd() * 90
      return { dx: Math.cos(a) * dist, py: Math.sin(a) * dist - 20, dy: Math.sin(a) * dist + 60, size: 12 + rnd() * 12 }
    })
    return { shards, embers }
  })
  return (
    <div className="absolute top-0 left-0" aria-hidden>
      <img src={art.flash} alt="" className="g-flash absolute -top-20 -left-20 h-40 w-40 max-w-none" />
      {parts.shards.map((p, i) => (
        <img
          key={i}
          src={p.src}
          alt=""
          className="g-shard absolute max-w-none"
          style={
            {
              width: p.w,
              left: -p.w / 2,
              top: -p.w / 2,
              animationDelay: `${p.delay}ms`,
              '--dx': `${p.dx}px`,
              '--py': `${p.py}px`,
              '--dy': `${p.dy}px`,
              '--r': `${p.r}deg`,
            } as React.CSSProperties
          }
        />
      ))}
      {/* khung vàng chóp và đáy rơi xuống */}
      {[-70, 34].map((y, i) => (
        <img
          key={y}
          src={i ? art.base : art.cap}
          alt=""
          className="g-shard absolute w-12 max-w-none"
          style={
            {
              left: -24,
              top: y,
              '--dx': `${i ? 30 : -26}px`,
              '--py': `${i ? -10 : -40}px`,
              '--dy': `${200 + i * 30}px`,
              '--r': `${i ? 140 : -200}deg`,
            } as React.CSSProperties
          }
        />
      ))}
      {parts.embers.map((e, i) => (
        <img
          key={`e${i}`}
          src={art.ember}
          alt=""
          className="g-shard absolute max-w-none"
          style={
            {
              width: e.size,
              height: e.size,
              left: -e.size / 2,
              top: -e.size / 2,
              '--dx': `${e.dx}px`,
              '--py': `${e.py}px`,
              '--dy': `${e.dy}px`,
              '--r': '0deg',
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  )
}
