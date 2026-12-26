import clsx from 'clsx'
import { Pause, Play } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Choice } from '../components/practice/PracticeSetup'
import { hanChars, splitPinyin } from '../data/lookup'
import { useSpeech } from '../hooks/useSpeech'
import { playCorrect, playWrong } from '../lib/sfx'
import type { Word } from '../types'
import { artMap, cover, fill, frame, shared, usePreloadArt } from './art'
import { gameSfx } from './gameSfx'
import { ArtIcon, GameFrame, GameOver, GameSetup, Lives, shuffle, Stat, useSetting, type Phase } from './shared'

/**
 * Chọn thanh điệu — chữ Hán rơi nối đuôi nhau; chọn đúng pinyin CÓ THANH ĐIỆU (3 đáp án chỉ khác thanh) cho chữ
 * thấp nhất (có vòng ngắm) để bệ phóng bắn nổ. Chọn sai hoặc để chữ chạm vạch đỏ thì mất tim.
 * Chi tiết: docs/games/chon-thanh-dieu.md
 */

type Speed = 'slow' | 'normal' | 'fast'
/** Thời gian (ms) để một chữ rơi từ mép trên xuống vạch đỏ. */
const FALL_MS: Record<Speed, number> = { slow: 13000, normal: 9000, fast: 6000 }
/** Số tim mỗi ván. */
const LIVES = 5
const COUNTS = [10, 15, 20] as const
/** Số chữ tối đa cùng lúc trên sân. */
const MAX_ON_SCREEN = 3
/** Chữ mới xuất hiện khi chữ thả trước đã rơi được bấy nhiêu phần chiều cao sân. */
const SPAWN_SPACING = 0.34
/** Điểm = BASE_POINTS + COMBO_BONUS × (combo − 1): lần đúng đầu 40, sau đó 50, 60… */
const BASE_POINTS = 40
const COMBO_BONUS = 10
/** Khoảng cách từ đáy sân tới vạch đỏ (px). */
const LINE_BOTTOM = 64

const art = artMap(import.meta.glob('./art/tones/*.webp', { eager: true, import: 'default' }))
/** Ô đáp án đúng / sai dùng chung hình với Quiz. */
const answerArt = artMap(import.meta.glob('./art/quiz/answer-{right,wrong}.webp', { eager: true, import: 'default' }))
/** Hình ô chữ: mây chiếm phần trên, tấm bảng (chỗ viết chữ) chiếm bấy nhiêu chiều cao ở dưới. */
const SIGN_PART = 0.545

/* ---------- Thanh điệu ---------- */

const MARKS: Record<string, string[]> = {
  a: ['ā', 'á', 'ǎ', 'à'],
  e: ['ē', 'é', 'ě', 'è'],
  i: ['ī', 'í', 'ǐ', 'ì'],
  o: ['ō', 'ó', 'ǒ', 'ò'],
  u: ['ū', 'ú', 'ǔ', 'ù'],
  ü: ['ǖ', 'ǘ', 'ǚ', 'ǜ'],
}
const MARK_INFO: Record<string, [string, number]> = {}
for (const [v, list] of Object.entries(MARKS))
  list.forEach((m, k) => {
    MARK_INFO[m] = [v, k + 1]
    MARK_INFO[m.toUpperCase()] = [v.toUpperCase(), k + 1]
  })

/** Âm tiết có dấu → âm gốc + thanh (1–4, 5 = thanh nhẹ). */
function parseSyllable(s: string) {
  let base = ''
  let tone = 5
  for (const ch of s.normalize('NFC')) {
    const info = MARK_INFO[ch]
    if (info) {
      base += info[0]
      tone = info[1]
    } else base += ch
  }
  return { base, tone }
}

/** Đặt dấu thanh đúng quy tắc: a > o > e; "ou" → o; còn lại (iu, ui…) đặt ở nguyên âm sau. */
function applyTone(base: string, tone: number) {
  if (tone === 5) return base
  const low = base.toLowerCase()
  let idx = low.indexOf('a')
  if (idx < 0) idx = low.indexOf('o')
  if (idx < 0) idx = low.indexOf('e')
  if (idx < 0)
    for (let i = low.length - 1; i >= 0; i--)
      if ('iuü'.includes(low[i])) {
        idx = i
        break
      }
  if (idx < 0) return base
  const v = low[idx]
  const m = MARKS[v][tone - 1]
  return base.slice(0, idx) + (base[idx] !== v ? m.toUpperCase() : m) + base.slice(idx + 1)
}

/** Tách pinyin của từ thành âm tiết theo số chữ Hán (xièxie → xiè xie). */
const syllablesOf = (w: Word) => splitPinyin(w.pinyin, hanChars(w.hanzi).length)

/** 3 đáp án: đúng + 2 đáp án chỉ khác thanh điệu (thanh nhẹ chỉ cho âm tiết không đứng đầu). */
function makeOptions(sylls: string[]) {
  const parsed = sylls.map(parseSyllable)
  const correct = parsed.map((s) => applyTone(s.base, s.tone)).join(' ')
  const slots = parsed.map((_, i) => i).filter((i) => /[aeiouü]/i.test(parsed[i].base))
  const wrong = new Set<string>()
  for (let tries = 0; tries < 300 && wrong.size < 2 && slots.length; tries++) {
    const tones = parsed.map((s) => s.tone)
    const k = Math.min(slots.length, 1 + (Math.random() < 0.35 ? Math.floor(Math.random() * slots.length) : 0))
    for (const i of shuffle(slots).slice(0, k)) {
      const pool = i > 0 ? [1, 2, 3, 4, 5] : [1, 2, 3, 4]
      const choices = pool.filter((t) => t !== tones[i])
      tones[i] = choices[Math.floor(Math.random() * choices.length)]
    }
    const cand = parsed.map((s, i) => applyTone(s.base, tones[i])).join(' ')
    if (cand !== correct) wrong.add(cand)
  }
  return { correct, options: shuffle([correct, ...wrong]) }
}

/* ---------- Trạng thái ván ---------- */

interface Item {
  word: Word
  correct: string
  options: string[]
  status: 'pending' | 'ok' | 'bad' | 'miss'
}
interface Card {
  i: number
  x: number
  y: number
  w: number
  h: number
  /** đã xử lý (bắn nổ / sai / trượt): không còn là mục tiêu */
  dead?: 'hit' | 'bad' | 'miss'
  at?: number
}
interface Mark {
  id: number
  x: number
  y: number
  kind: 'hit' | 'bad' | 'miss'
  py: string
  meaning: string
}

export default function Tones() {
  const { t } = useTranslation()
  const { speak, supported } = useSpeech()
  usePreloadArt(art)
  const [phase, setPhase] = useState<Phase>('setup')
  const [savedSpeed, setSpeed] = useSetting<Speed>('game_tones_speed', 'normal')
  const speed: Speed = savedSpeed in FALL_MS ? savedSpeed : 'normal'
  const [count, setCount] = useSetting<number>('game_tones_count', 15)
  const [pool, setPool] = useState<Word[]>([])
  const [paused, setPaused] = useState(false)
  const [, setFrame] = useState(0)
  const [flash, setFlash] = useState<{ k: number; ok: boolean; t: number } | null>(null)
  const [scorePop, setScorePop] = useState<{ n: number; t: number } | null>(null)
  const fieldRef = useRef<HTMLDivElement>(null)
  const g = useRef({
    items: [] as Item[],
    cards: [] as Card[],
    marks: [] as Mark[],
    next: 0,
    lives: LIVES,
    score: 0,
    combo: 0,
    best: 0,
    hits: 0,
    clock: 0,
    launcherX: 0,
    shot: null as null | { x0: number; y0: number; x1: number; y1: number; at: number },
    markId: 0,
    over: false,
  })

  const begin = (words = pool) => {
    const seen = new Set<string>()
    const picked = shuffle(words)
      .filter((w) => !seen.has(w.hanzi) && seen.add(w.hanzi))
      .slice(0, count)
    g.current = {
      items: picked.map((w) => ({ word: w, status: 'pending', ...makeOptions(syllablesOf(w)!) })),
      cards: [],
      marks: [],
      next: 0,
      lives: LIVES,
      score: 0,
      combo: 0,
      best: 0,
      hits: 0,
      clock: 0,
      launcherX: (fieldRef.current?.clientWidth ?? 600) / 2,
      shot: null,
      markId: 0,
      over: false,
    }
    setPaused(false)
    setPhase('play')
  }

  const fieldSize = () => ({ w: fieldRef.current?.clientWidth ?? 600, h: fieldRef.current?.clientHeight ?? 420 })
  const cardSize = (i: number) => {
    const n = hanChars(g.current.items[i].word.hanzi).length
    const small = (fieldRef.current?.clientWidth ?? 600) < 480
    return { w: Math.max(small ? 64 : 84, n * (small ? 30 : 40) + 24), h: small ? 64 : 76 }
  }
  const target = () => {
    const live = g.current.cards.filter((c) => !c.dead)
    return live.reduce<Card | null>((a, c) => (!a || c.y > a.y ? c : a), null)
  }

  const finishIfDone = () => {
    const st = g.current
    if (st.over) return
    if (st.lives <= 0 || st.items.every((it) => it.status !== 'pending')) {
      st.over = true
      setTimeout(() => setPhase('over'), 1100)
    }
  }

  const addMark = (c: Card, kind: Mark['kind']) => {
    const st = g.current
    const it = st.items[c.i]
    const { w } = fieldSize()
    st.marks.push({
      id: ++st.markId,
      x: Math.max(Math.min(110, w / 2), Math.min(w - Math.min(110, w / 2), c.x + c.w / 2)),
      y: Math.max(56, c.y + c.h / 2),
      kind,
      py: it.correct,
      meaning: it.word.meaning_vi,
    })
    const id = st.markId
    setTimeout(() => (st.marks = st.marks.filter((m) => m.id !== id)), kind === 'hit' ? 800 : 2600)
  }

  // Vòng lặp: thả chữ, cho rơi, trượt bệ phóng theo mục tiêu.
  useEffect(() => {
    if (phase !== 'play' || paused) return
    let id = 0
    let last = performance.now()
    const tick = (now: number) => {
      const dt = Math.min(50, now - last)
      last = now
      const st = g.current
      st.clock += dt
      if (!st.over) {
        const { w: fw, h: fh } = fieldSize()
        const lineY = fh - LINE_BOTTOM
        const live = st.cards.filter((c) => !c.dead)
        const newest = st.cards[st.cards.length - 1]
        if (st.next < st.items.length && live.length < MAX_ON_SCREEN && (!live.length || (newest && newest.y > fh * SPAWN_SPACING))) {
          const i = st.next++
          const { w, h } = cardSize(i)
          st.cards.push({ i, x: 8 + Math.random() * Math.max(0, fw - w - 16), y: -h, w, h })
        }
        for (const c of st.cards) {
          if (c.dead) continue
          c.y += ((lineY + c.h) / FALL_MS[speed]) * dt
          if (c.y + c.h >= lineY) {
            c.dead = 'miss'
            c.at = st.clock
            st.items[c.i].status = 'miss'
            st.lives--
            st.combo = 0
            playWrong()
            addMark(c, 'miss')
            finishIfDone()
          }
        }
        const tg = target()
        const goal = tg ? tg.x + tg.w / 2 : fw / 2
        st.launcherX += (goal - st.launcherX) * Math.min(1, dt / 140)
      }
      // Dọn thẻ đã xử lý sau hiệu ứng.
      st.cards = st.cards.filter((c) => !c.dead || st.clock - (c.at ?? 0) < 450)
      if (st.shot && st.clock - st.shot.at > 220) st.shot = null
      setFrame(now)
      id = requestAnimationFrame(tick)
    }
    id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, paused, speed])

  const choose = (k: number) => {
    const st = g.current
    if (phase !== 'play' || paused || st.over) return
    const c = target()
    if (!c) return
    const it = st.items[c.i]
    const pick = it.options[k]
    if (!pick) return
    const { h: fh } = fieldSize()
    if (pick === it.correct) {
      it.status = 'ok'
      st.hits++
      st.combo++
      st.best = Math.max(st.best, st.combo)
      const pts = BASE_POINTS + COMBO_BONUS * (st.combo - 1)
      st.score += pts
      c.dead = 'hit'
      c.at = st.clock
      st.shot = { x0: st.launcherX, y0: fh - LINE_BOTTOM - 40, x1: c.x + c.w / 2, y1: c.y + c.h / 2, at: st.clock }
      gameSfx.whoosh()
      setTimeout(() => {
        gameSfx.pop()
        playCorrect()
      }, 160)
      if (st.combo >= 2) setTimeout(() => gameSfx.slot(), 260)
      if (supported) setTimeout(() => speak(it.word.hanzi), 350)
      addMark(c, 'hit')
      setScorePop({ n: pts, t: performance.now() })
    } else {
      it.status = 'bad'
      c.dead = 'bad'
      c.at = st.clock
      st.lives--
      st.combo = 0
      playWrong()
      addMark(c, 'bad')
    }
    setFlash({ k, ok: pick === it.correct, t: performance.now() })
    finishIfDone()
  }

  // Phím 1–3 chọn đáp án, P / Esc tạm dừng.
  useEffect(() => {
    if (phase !== 'play') return
    const onKey = (e: KeyboardEvent) => {
      if (['1', '2', '3'].includes(e.key)) choose(Number(e.key) - 1)
      else if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') setPaused((p) => !p)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  if (phase === 'setup')
    return (
      <GameSetup
        game="tones"
        filter={(w) => !!w.pinyin && !!syllablesOf(w)}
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
          label={t('game.tones.count')}
          value={String(count)}
          options={COUNTS.map((n) => ({ value: String(n), label: String(n) }))}
          onChange={(v) => setCount(Number(v))}
        />
      </GameSetup>
    )

  const st = g.current
  if (phase === 'over')
    return (
      <GameOver
        game="tones"
        win={st.lives > 0}
        lines={[
          { label: t('game.score'), value: st.score },
          { label: t('game.tones.hits'), value: `${st.hits}/${st.items.length}` },
          { label: t('game.best_combo'), value: `×${st.best}` },
        ]}
        words={st.items.map((it) => it.word)}
        wrongIds={st.items.filter((it) => it.status !== 'ok').map((it) => it.word.id)}
        onReplay={() => begin()}
        onSetup={() => setPhase('setup')}
      />
    )

  const tg = target()
  const item = tg ? st.items[tg.i] : null
  const { h: fh } = fieldSize()
  const launcherY = fh - LINE_BOTTOM
  const shotK = st.shot ? Math.min(1, (st.clock - st.shot.at) / 160) : 0
  return (
    <GameFrame
      game="tones"
      onExit={() => setPhase('setup')}
      stats={
        <>
          <Stat label={t('game.progress')}>
            {Math.min(st.next, st.items.length)}/{st.items.length}
          </Stat>
          <Stat label={t('game.score')}>
            <span className="relative">
              <span key={st.score} className="g-pop inline-block">
                <ArtIcon name="star" /> {st.score}
              </span>
              {scorePop && (
                <span key={scorePop.t} className="g-fade-up absolute -top-5 right-0 text-xs font-extrabold text-emerald-700">
                  +{scorePop.n}
                </span>
              )}
            </span>
          </Stat>
          <Stat className={st.combo > 1 ? 'bg-sand' : undefined} label={t('game.combo')}>
            <ArtIcon name="flame" />×{st.combo}
          </Stat>
          <Lives left={Math.max(0, st.lives)} total={LIVES} />
          <button
            type="button"
            onClick={() => setPaused(!paused)}
            className="btn p-1.5"
            aria-label={paused ? t('game.resume') : t('game.pause')}
            title={paused ? t('game.resume') : t('game.pause')}
          >
            {paused ? <Play size={14} /> : <Pause size={14} />}
          </button>
        </>
      }
    >
      <div
        ref={fieldRef}
        className="relative h-[46vh] min-h-72 overflow-hidden rounded-3xl sm:h-[58vh] sm:min-h-80 border-2 border-ink shadow-block select-none"
        style={cover(art.bg, 'bottom')}
      >
        {/* Đường ngắm: chấm vàng từ bệ phóng tới chữ mục tiêu */}
        {tg && (
          <svg className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden>
            <line
              x1={st.launcherX}
              y1={launcherY - 34}
              x2={tg.x + tg.w / 2}
              y2={tg.y + tg.h}
              stroke="#f2b632"
              strokeWidth="3"
              strokeDasharray="2 9"
              strokeLinecap="round"
            />
          </svg>
        )}

        {/* Chữ rơi */}
        {st.cards.map((c) => {
          const it = st.items[c.i]
          const isTarget = c === tg
          return (
            <div
              key={c.i}
              className={clsx(
                'absolute flex flex-col items-center justify-center text-center',
                isTarget && 'z-10',
                c.dead === 'hit' && 'g-squish',
                c.dead && c.dead !== 'hit' && 'opacity-0 transition-opacity duration-300',
              )}
              style={{ left: c.x, top: c.y, width: c.w, height: c.h }}
            >
              {/* tấm bảng treo dưới đám mây; chọn sai thì nứt */}
              <img
                src={art[c.dead && c.dead !== 'hit' ? 'tile-cracked' : 'tile']}
                alt=""
                className="absolute bottom-0 left-0 w-full max-w-none"
                style={{ height: c.h / SIGN_PART }}
              />
              {isTarget && (
                <img
                  src={art.target}
                  alt=""
                  className="g-glow absolute -inset-x-6 -inset-y-5 h-[calc(100%+2.5rem)] w-[calc(100%+3rem)] max-w-none"
                />
              )}
              <span className="relative font-kai text-3xl leading-none font-bold sm:text-4xl">{it.word.hanzi}</span>
              <span className="relative mt-0.5 max-w-full truncate px-2 text-[11px] font-semibold text-ink-soft">{it.word.meaning_vi}</span>
            </div>
          )
        })}

        {/* Viên đạn bay lên */}
        {st.shot && shotK < 1 && (
          <span
            className="pointer-events-none absolute z-20"
            style={{
              left: st.shot.x0 + (st.shot.x1 - st.shot.x0) * shotK,
              top: st.shot.y0 + (st.shot.y1 - st.shot.y0) * shotK,
              rotate: `${Math.atan2(st.shot.y1 - st.shot.y0, st.shot.x1 - st.shot.x0)}rad`,
            }}
            aria-hidden
          >
            <img src={art.trail} alt="" className="absolute right-0 h-8 max-w-none -translate-y-1/2" />
            <img src={art.star} alt="" className="absolute h-8 w-8 max-w-none -translate-x-1/2 -translate-y-1/2" />
          </span>
        )}

        {/* Dấu báo: nổ (đúng) · ✕ (sai) · 💔 (chạm vạch) */}
        {st.marks.map((m) => (
          <div
            key={m.id}
            className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-1/2 text-center"
            style={{ left: m.x, top: m.y }}
          >
            {m.kind === 'hit' ? (
              <span className="relative block h-20 w-20">
                <span className="absolute inset-0">
                  <BurstHere />
                </span>
              </span>
            ) : (
              <span className="g-answer flex flex-col items-center">
                <img src={m.kind === 'bad' ? art.cross : shared['heart-broken']} alt="" className="h-14 w-14 object-contain" />
                <span className="mt-1 rounded-xl border-2 border-ink bg-card px-2 py-0.5 text-lg font-extrabold text-brick">{m.py}</span>
                <span className="mt-0.5 rounded-lg bg-card/90 px-2 text-xs font-semibold text-ink-soft">
                  {m.kind === 'bad' ? t('game.tones.right_is', { m: m.meaning }) : m.meaning}
                </span>
              </span>
            )}
          </div>
        ))}

        {/* Vạch đỏ: chữ chạm vạch là trượt */}
        {st.marks.some((m) => m.kind === 'miss') && (
          <div className="g-blink absolute inset-x-0 h-24" style={{ ...fill(art.glow), bottom: LINE_BOTTOM - 48 }} aria-hidden />
        )}
        <div className="absolute inset-x-0 h-4" style={{ ...fill(art.line), bottom: LINE_BOTTOM - 8 }} />

        {/* Bệ phóng */}
        <div className="absolute z-10 -translate-x-1/2" style={{ left: st.launcherX, bottom: 4 }} aria-hidden>
          {st.shot && <img src={art.puff} alt="" className="g-puff absolute -top-8 left-1/2 -ml-6 h-12 w-12 max-w-none" />}
          {/* hai hình chồng nhau, chỉ đổi độ trong để không nháy khi bắn */}
          <img src={art.cannon} alt="" className={clsx('h-16 max-w-none', st.shot && 'opacity-0')} />
          <img
            src={art['cannon-fire']}
            alt=""
            className={clsx('absolute bottom-0 left-1/2 h-13 max-w-none -translate-x-1/2', !st.shot && 'opacity-0')}
          />
        </div>

        {paused && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/40">
            <div className="box px-6 py-5 text-center">
              <p className="text-xl font-extrabold">{t('game.paused')}</p>
              <button type="button" onClick={() => setPaused(false)} className="btn btn-primary mt-3 px-5 py-2">
                <Play size={16} />
                {t('game.resume')}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 3 đáp án pinyin chỉ khác thanh điệu */}
      <div className="mt-3 grid grid-cols-3 gap-2">
        {[0, 1, 2].map((k) => {
          const opt = item?.options[k] ?? ''
          const fl = flash && flash.k === k && performance.now() - flash.t < 450 ? flash : null
          return (
            <button
              key={k}
              type="button"
              onClick={() => choose(k)}
              disabled={!opt || paused}
              className={clsx(
                'relative min-h-16 rounded-2xl border-2 px-2 py-3 text-center text-lg font-extrabold transition-transform hover:-translate-y-0.5 active:translate-y-0.5 sm:text-2xl',
                fl && !fl.ok && 'animate-wiggle',
              )}
              style={frame(fl ? answerArt[fl.ok ? 'answer-right' : 'answer-wrong'] : art[`button-${k + 1}`])}
            >
              <span className="tag absolute top-1.5 left-1.5 px-1.5 text-[10px]">{k + 1}</span>
              {opt}
            </button>
          )
        })}
      </div>
      <p className="mt-2 text-center text-xs text-ink-muted">{t('game.tones.tip')}</p>
    </GameFrame>
  )
}

/** Vụ nổ khi bắn trúng: vòng hổ phách loang ra, giọt màu tỏa tròn, vụn giấy văng lên rồi rơi. */
function BurstHere() {
  return (
    <span className="absolute inset-0">
      <img src={art.ring} alt="" className="g-ring absolute inset-0 h-full w-full max-w-none" />
      {Array.from({ length: 10 }, (_, i) => {
        const a = (i / 10) * Math.PI * 2
        return (
          <img
            key={i}
            src={art[`drop-${(i % 5) + 1}`]}
            alt=""
            className="g-spark absolute top-1/2 left-1/2 h-3.5 w-3.5"
            style={{ '--dx': `${Math.cos(a) * 60}px`, '--dy': `${Math.sin(a) * 60}px` } as React.CSSProperties}
          />
        )
      })}
      {Array.from({ length: 6 }, (_, i) => (
        <img
          key={`s${i}`}
          src={art[`scrap-${(i % 3) + 1}`]}
          alt=""
          className="g-shard absolute top-1/2 left-1/2 w-5"
          style={
            {
              '--dx': `${(i - 2.5) * 26}px`,
              '--py': '-44px',
              '--dy': `${60 + (i % 3) * 18}px`,
              '--r': `${(i - 2.5) * 120}deg`,
            } as React.CSSProperties
          }
        />
      ))}
    </span>
  )
}
