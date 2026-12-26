import clsx from 'clsx'
import { ArrowRight, Check, Pause, Play, Volume2, VolumeX } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import Page from '../components/layout/Page'
import { Choice } from '../components/practice/PracticeSetup'
import SfxToggle from '../components/practice/SfxToggle'
import SettingsSection from '../components/ui/SettingsSection'
import { useSpeech } from '../hooks/useSpeech'
import { playCorrect, playWrong, SFX_GAP_MS, setSfxEnabled, sfxEnabled } from '../lib/sfx'
import type { Word } from '../types'
import { artMap, fill, frame, usePreloadArt } from './art'
import { gameSfx } from './gameSfx'
import { loadQuizBank, pickDistractors, type QuizWord } from './quiz/quizData'
import { ArtIcon, Scene, Confetti, GameFrame, GameOver, Stat } from './shared'
import { shuffle } from './util'
import { useSavedWordSource, useWordPool, WordSourcePanel } from './WordSource'

/**
 * Quiz từ vựng: mỗi lượt 10 câu, 4 đáp án (1 đúng + 3 dễ nhầm), chọn trong lúc đếm ngược (đổi được tới khi hết giờ),
 * hết giờ mới lộ đáp án + đọc từ đúng, tự sang câu sau. Giao diện theo khung chung của các trò
 * (Page + Lấy từ + Tuỳ chọn, GameFrame, GameOver). Chi tiết: docs/games/quiz-tu-vung.md
 */

type Phase = 'config' | 'countdown' | 'question' | 'reveal' | 'result'
type Dir = 'vi-zh' | 'zh-vi' | 'mix'
type Secs = '3' | '5' | '8'

interface Config {
  dir: Dir
  secs: Secs
  muted: boolean
}

interface Question {
  word: QuizWord
  dir: 'vi-zh' | 'zh-vi'
  options: QuizWord[]
  /** id đáp án đang chọn (chỉ tính lựa chọn cuối) */
  picked: string | null
  result?: 'right' | 'wrong' | 'timeout'
}

const ROUND = 10
const AUTO_NEXT_MS = 3000
const PREP_STEP_MS = 800
const CFG_KEY = 'game_quiz_cfg'
const XP_KEY = 'game_quiz_xp'

const loadCfg = (): Config => {
  try {
    const c = { dir: 'vi-zh', secs: '3', muted: !sfxEnabled(), ...JSON.parse(localStorage.getItem(CFG_KEY) || '{}') }
    return { dir: c.dir, secs: String(c.secs) as Secs, muted: !!c.muted }
  } catch {
    return { dir: 'vi-zh', secs: '3', muted: false }
  }
}
const loadXp = () => {
  try {
    return Number(localStorage.getItem(XP_KEY)) || 0
  } catch {
    return 0
  }
}

const toQuiz = (w: Word): QuizWord => ({
  id: w.id,
  hanzi: w.hanzi,
  pinyin: w.pinyin,
  meaningVi: w.meaning_vi,
  hsk: w.custom ? 0 : w.hsk_level,
  type: w.word_type || undefined,
})
const toWord = (q: QuizWord) =>
  ({ id: q.id, hanzi: q.hanzi, pinyin: q.pinyin, meaning_vi: q.meaningVi, meaning_en: '', hsk_level: q.hsk || 1 }) as unknown as Word

const art = artMap(import.meta.glob('./art/quiz/*.webp', { eager: true, import: 'default' }))
const PAPER_STARS = [1, 2, 3, 4, 5].map((n) => art[`paper-star-${n}`])

export default function Quiz() {
  usePreloadArt(art)
  const { t } = useTranslation()
  const { speak, supported } = useSpeech()
  const [source, setSource] = useSavedWordSource()
  const data = useWordPool(source)
  const pool = useMemo(() => data.pool.map(toQuiz), [data.pool])
  const [all, setAll] = useState<QuizWord[]>([])
  const [cfg, setCfgState] = useState<Config>(loadCfg)
  const [phase, setPhaseState] = useState<Phase>('config')
  const [paused, setPausedState] = useState(false)
  const [confirmExit, setConfirmExit] = useState(false)
  const [error, setError] = useState('')
  const [xp, setXp] = useState(loadXp)
  const [gained, setGained] = useState(0)
  const [burst, setBurst] = useState(0)
  const [, force] = useState(0)

  // Trạng thái lượt chơi để trong ref: hẹn giờ và phím tắt luôn đọc giá trị mới nhất.
  const g = useRef({ qs: [] as Question[], index: 0, correct: 0, prep: 3, left: 0, total: 3000 })
  const phaseRef = useRef<Phase>('config')
  const pausedRef = useRef(false)
  const cfgRef = useRef(cfg)
  cfgRef.current = cfg
  const setPhase = (p: Phase) => {
    phaseRef.current = p
    setPhaseState(p)
  }
  const setPaused = (p: boolean) => {
    pausedRef.current = p
    setPausedState(p)
  }
  const setCfg = (patch: Partial<Config>) =>
    setCfgState((c) => {
      const next = { ...c, ...patch }
      localStorage.setItem(CFG_KEY, JSON.stringify(next))
      return next
    })

  // Kho từ lớn để tìm đáp án gây nhiễu.
  useEffect(() => {
    loadQuizBank()
      .then((b) => setAll(b.all))
      .catch(() => setAll([]))
  }, [])

  /* ---------- Âm thanh ---------- */
  const sfx = (fn: () => void) => {
    if (!cfgRef.current.muted) fn()
  }
  const say = (text: string, delay = 0) => {
    if (cfgRef.current.muted || !supported) return
    if (delay) setTimeout(() => !cfgRef.current.muted && speak(text), delay)
    else speak(text)
  }
  const toggleMute = () => {
    const muted = !cfg.muted
    setSfxEnabled(!muted)
    if (muted && supported) speechSynthesis.cancel()
    setCfg({ muted })
  }

  /* ---------- Máy trạng thái ---------- */
  const startRound = () => {
    if (pool.length < 4) return setError(t('game.quiz.too_few'))
    setError('')
    const words = shuffle(pool).slice(0, ROUND)
    const qs: Question[] = words.map((w) => ({
      word: w,
      dir: cfg.dir === 'mix' ? (Math.random() < 0.5 ? 'vi-zh' : 'zh-vi') : cfg.dir,
      options: shuffle([w, ...pickDistractors(w, pool, all.length ? all : pool)]),
      picked: null,
    }))
    g.current = { qs, index: 0, correct: 0, prep: 3, left: PREP_STEP_MS, total: Number(cfg.secs) * 1000 }
    setGained(0)
    setBurst(0)
    setPaused(false)
    setConfirmExit(false)
    sfx(() => gameSfx.pick())
    setPhase('countdown')
  }

  const choose = (id: string) => {
    if (phaseRef.current !== 'question' || pausedRef.current) return
    const q = g.current.qs[g.current.index]
    if (!q || q.picked === id) return
    q.picked = id
    sfx(() => gameSfx.pick())
    force((n) => n + 1)
  }

  const reveal = () => {
    const s = g.current
    const q = s.qs[s.index]
    if (!q) return
    q.result = q.picked === q.word.id ? 'right' : q.picked ? 'wrong' : 'timeout'
    if (q.result === 'right') {
      s.correct++
      setBurst(Date.now())
      sfx(playCorrect)
    } else sfx(playWrong)
    say(q.word.hanzi, SFX_GAP_MS)
    s.left = AUTO_NEXT_MS
    setPhase('reveal')
  }

  const finish = () => {
    const s = g.current
    // XP: 10 mỗi câu đúng, +20 nếu đúng hết.
    const add = s.correct * 10 + (s.correct === s.qs.length ? 20 : 0)
    const total = loadXp() + add
    try {
      localStorage.setItem(XP_KEY, String(total))
    } catch {
      /* bỏ qua */
    }
    setXp(total)
    setGained(add)
    setPhase('result')
  }

  const next = () => {
    if (phaseRef.current !== 'reveal') return
    const s = g.current
    if (s.index + 1 >= s.qs.length) return finish()
    s.index++
    s.left = s.total
    sfx(() => gameSfx.whoosh())
    setPhase('question')
  }

  const togglePause = () => {
    if (!['countdown', 'question', 'reveal'].includes(phaseRef.current)) return
    setPaused(!pausedRef.current)
  }
  const exitToConfig = () => {
    setConfirmExit(false)
    setPaused(false)
    if (supported) speechSynthesis.cancel()
    setPhase('config')
  }

  // Một hẹn giờ duy nhất cho mỗi trạng thái; dọn khi đổi trạng thái / tạm dừng để không chạy chồng.
  useEffect(() => {
    if (paused || confirmExit) return
    if (phase !== 'countdown' && phase !== 'question' && phase !== 'reveal') return
    let last = performance.now()
    const id = window.setInterval(() => {
      const now = performance.now()
      const s = g.current
      s.left -= now - last
      last = now
      if (s.left > 0) return force((n) => n + 1)
      if (phaseRef.current === 'countdown') {
        s.prep--
        if (s.prep <= 0) {
          s.left = s.total
          setPhase('question')
        } else {
          s.left = PREP_STEP_MS
          sfx(() => gameSfx.pick())
          force((n) => n + 1)
        }
      } else if (phaseRef.current === 'question') reveal()
      else next()
    }, 100)
    return () => clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, paused, confirmExit, g.current.index])

  // Phím tắt: 1–4 chọn, Space / Enter câu tiếp, Esc tạm dừng.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const p = phaseRef.current
      if (p === 'config' || p === 'result') return
      if ((e.target as HTMLElement)?.tagName === 'SELECT') return
      if (e.key === 'Escape') {
        e.preventDefault()
        if (confirmExit) setConfirmExit(false)
        else togglePause()
        return
      }
      if (confirmExit || pausedRef.current) return
      const n = Number(e.key)
      if (p === 'question' && n >= 1 && n <= 4) {
        const q = g.current.qs[g.current.index]
        if (q?.options[n - 1]) choose(q.options[n - 1].id)
      } else if (p === 'reveal' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault()
        next()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  useEffect(
    () => () => {
      if (supported) speechSynthesis.cancel()
    },
    [supported],
  )

  /* ===================== MÀN BẮT ĐẦU ===================== */
  if (phase === 'config') {
    const rules = t('game.quiz.rules', { returnObjects: true }) as string[]
    return (
      <Page
        feature="games"
        size="narrow"
        title={t('game.quiz.name')}
        description={t('game.quiz.intro')}
        crumbs={[{ label: t('game.quiz.name') }]}
      >
        <div className="space-y-3">
          <SettingsSection title={t('game.how_to')} defaultOpen storageKey="howto_quiz">
            <ul className="list-disc space-y-1 pl-5 text-sm text-ink-soft">
              {Array.isArray(rules) && rules.map((r, i) => <li key={i}>{r}</li>)}
            </ul>
          </SettingsSection>

          <WordSourcePanel
            value={source}
            onChange={(c) => {
              setError('')
              setSource(c)
            }}
            data={data}
          />

          <SettingsSection
            title={t('practice.options')}
            summary={`${t(`game.quiz.dir_${cfg.dir}`)} · ${cfg.secs}s · ${t('game.quiz.xp', { n: xp })}`}
            defaultOpen
            storageKey="practice_options_quiz"
          >
            <div className="space-y-5">
              <Choice
                label={t('game.quiz.direction')}
                value={cfg.dir}
                onChange={(dir) => setCfg({ dir })}
                options={(['vi-zh', 'zh-vi', 'mix'] as Dir[]).map((d) => ({ value: d, label: t(`game.quiz.dir_${d}`) }))}
              />
              <Choice
                label={t('game.quiz.timer')}
                value={cfg.secs}
                onChange={(secs) => setCfg({ secs })}
                options={(['3', '5', '8'] as Secs[]).map((n) => ({ value: n, label: `${n} giây` }))}
              />
              <SfxToggle className="rounded-2xl border-2 border-line px-3 py-2" />
              <p className="text-xs text-ink-muted">{t('game.quiz.keys')}</p>
            </div>
          </SettingsSection>

          <button type="button" onClick={startRound} disabled={data.loading || !pool.length} className="btn btn-accent w-full py-3">
            <Play size={18} />
            {data.loading ? t('common.loading') : t('game.quiz.start', { name: data.label })}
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

  const s = g.current

  /* ===================== MÀN KẾT QUẢ ===================== */
  if (phase === 'result') {
    const n = s.qs.length
    const ratio = n ? s.correct / n : 0
    return (
      <GameOver
        game="quiz"
        win={ratio >= 0.5}
        loseText={t('game.quiz.msg_low')}
        lines={[
          { label: 'Đúng', value: `${s.correct}/${n}` },
          { label: 'XP lượt này', value: `+${gained}` },
          { label: 'Tổng XP', value: xp },
        ]}
        words={s.qs.map((x) => toWord(x.word))}
        wrongIds={s.qs.filter((x) => x.result !== 'right').map((x) => x.word.id)}
        onReplay={startRound}
        onSetup={() => setPhase('config')}
      />
    )
  }

  /* ===================== MÀN CHƠI ===================== */
  const q = s.qs[s.index]
  if (!q) return null
  const toZh = q.dir === 'vi-zh'
  const revealed = phase === 'reveal'
  const totalMs = revealed ? AUTO_NEXT_MS : s.total
  const left = Math.max(0, s.left)

  return (
    <GameFrame
      game="quiz"
      onExit={() => setConfirmExit(true)}
      stats={
        <>
          <Stat label={t('game.progress')}>
            {Math.min(s.index + 1, s.qs.length)}/{s.qs.length}
          </Stat>
          <Stat label={t('game.quiz.right')} className="bg-sage">
            <Check size={14} />
            {s.correct}
          </Stat>
          <Stat label="XP">
            <ArtIcon name="star" />
            {xp}
          </Stat>
          <button
            type="button"
            onClick={togglePause}
            className="btn p-1.5"
            aria-label={paused ? t('game.resume') : t('game.pause')}
            title={paused ? t('game.resume') : t('game.pause')}
          >
            {paused ? <Play size={16} /> : <Pause size={16} />}
          </button>
          <button
            type="button"
            onClick={toggleMute}
            className="btn p-1.5"
            aria-label={cfg.muted ? t('game.quiz.sound_on') : t('game.quiz.sound_off')}
            title={cfg.muted ? t('game.quiz.sound_on') : t('game.quiz.sound_off')}
          >
            {cfg.muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>
        </>
      }
    >
      <Scene bg={art.bg}>
        <div className="relative mx-auto max-w-xl">
          {phase === 'countdown' ? (
            <div className="flex min-h-80 flex-col items-center justify-center p-6">
              <p className="text-sm font-bold text-ink-soft">{t('game.quiz.ready')}</p>
              <p
                key={s.prep}
                className="g-bounce-in mt-2 flex h-48 w-48 items-center justify-center text-8xl font-extrabold tabular-nums"
                style={fill(art[`bloom-${((s.prep + 2) % 3) + 1}`])}
              >
                {s.prep}
              </p>
              <p className="mt-4 text-sm font-bold text-ink-soft">{data.label}</p>
            </div>
          ) : (
            <>
              {/* Thẻ câu hỏi */}
              <div key={s.index} className="g-fade-up relative px-6 pt-12 pb-6 text-center" style={fill(art.question)}>
                {burst > 0 && revealed && q.result === 'right' && <Confetti key={burst} count={26} images={PAPER_STARS} />}
                {revealed && q.result === 'timeout' && <img src={art.cloud} alt="" className="g-puff absolute top-1/4 right-4 w-28" />}
                <div className="flex items-center justify-center gap-2 text-xs font-bold">
                  <span className="tag px-2 py-0.5">{toZh ? 'VI → 中' : '中 → VI'}</span>
                  {q.word.hsk > 0 && <span className="tag bg-sky px-2 py-0.5">HSK {q.word.hsk}</span>}
                </div>
                {toZh ? (
                  <p className="mt-3 text-3xl leading-tight font-extrabold text-brick sm:text-4xl">{q.word.meaningVi}</p>
                ) : (
                  <>
                    <p className="mt-3 font-kai text-6xl font-bold">{q.word.hanzi}</p>
                    <p className="mt-1 text-lg text-ink-soft italic">{q.word.pinyin}</p>
                  </>
                )}
                <p className="mt-2 text-sm font-bold text-ink-soft">{toZh ? t('game.quiz.ask_zh') : t('game.quiz.ask_vi')}</p>
              </div>

              {/* Đáp án */}
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {q.options.map((o, i) => {
                  const isAns = o.id === q.word.id
                  const isPicked = q.picked === o.id
                  return (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => choose(o.id)}
                      disabled={revealed || paused}
                      aria-pressed={isPicked}
                      className={clsx(
                        'relative flex min-h-16 flex-col items-center justify-center rounded-2xl border-2 px-9 py-2 text-center transition-all sm:min-h-20',
                        !revealed && !isPicked && 'hover:-translate-y-0.5',
                        revealed && isPicked && !isAns && 'animate-wiggle',
                        revealed && !isAns && !isPicked && 'opacity-60',
                      )}
                      style={frame(
                        art[
                          revealed
                            ? isAns
                              ? 'answer-right'
                              : isPicked
                                ? 'answer-wrong'
                                : 'answer-off'
                            : isPicked
                              ? 'answer-picked'
                              : 'answer'
                        ],
                      )}
                    >
                      <span className="absolute top-1.5 left-2.5 text-xs font-bold text-ink-muted" aria-hidden>
                        {i + 1}
                      </span>
                      {revealed && isAns && isPicked && (
                        <img src={art.stars} alt="" className="g-ring absolute top-1/2 left-1/2 -mt-20 -ml-20 h-40 w-40 max-w-none" />
                      )}
                      {revealed && isAns && (
                        <img src={art.check} alt="" className="g-bounce-in absolute top-1 right-1 h-9 w-9 object-contain" />
                      )}
                      {revealed && isPicked && !isAns && (
                        <img src={art.cross} alt="" className="g-bounce-in absolute top-1 right-1 h-8 w-8 object-contain" />
                      )}
                      {toZh ? (
                        <>
                          <span className="font-kai text-3xl leading-tight font-bold">{o.hanzi}</span>
                          <span className="text-sm text-ink-soft italic">{o.pinyin}</span>
                          {revealed && !isAns && <span className="mt-0.5 text-xs font-bold text-ink-soft">{o.meaningVi}</span>}
                        </>
                      ) : (
                        <>
                          <span className="line-clamp-3 text-base leading-snug font-semibold" title={o.meaningVi}>
                            {o.meaningVi}
                          </span>
                          {revealed && (
                            <span className="mt-0.5 text-xs text-ink-soft">
                              <span className="font-kai text-sm font-bold text-ink">{o.hanzi}</span> · {o.pinyin}
                            </span>
                          )}
                        </>
                      )}
                    </button>
                  )
                })}
              </div>

              {/* Đồng hồ hoặc thanh kết quả */}
              {!revealed ? (
                <div className="mt-5 flex items-center gap-3">
                  {/* đồng hồ vẽ tay, số giây ở giữa; còn ≤ 3 giây thì rung */}
                  <span className="relative shrink-0">
                    {left <= 3000 && <img src={art.ringing} alt="" className="g-glow absolute top-1/4 -right-3 h-6" />}
                    <span
                      className={clsx(
                        'flex h-14 w-14 items-center justify-center text-lg font-extrabold tabular-nums',
                        left <= 3000 && !paused && 'g-ringing text-brick',
                      )}
                      style={fill(art.clock)}
                      aria-live="polite"
                    >
                      {Math.max(1, Math.ceil(left / 1000))}
                    </span>
                  </span>
                  <div className="relative h-6 flex-1" style={fill(art.bar)}>
                    <span
                      className="absolute inset-0 transition-[clip-path] duration-100"
                      style={{ ...fill(art['bar-fill']), clipPath: `inset(0 ${100 - (left / totalMs) * 100}% 0 0)` }}
                    />
                  </div>
                </div>
              ) : (
                <div className="g-fade-up mt-5 rounded-2xl border-2 border-ink bg-card p-2.5 shadow-block-sm">
                  <div className="flex items-center gap-2">
                    <span
                      role="status"
                      className={clsx('min-w-0 flex-1 pl-1 text-base font-extrabold sm:text-lg', q.result !== 'right' && 'text-brick')}
                    >
                      {t(`game.quiz.${q.result}`)}
                    </span>
                    {supported && (
                      <button
                        type="button"
                        onClick={() => speak(q.word.hanzi)}
                        className="btn p-2"
                        aria-label={t('game.quiz.listen', { w: q.word.hanzi })}
                      >
                        <Volume2 size={16} />
                      </button>
                    )}
                    <button type="button" autoFocus onClick={next} className="btn btn-accent px-4 py-2 text-sm">
                      {s.index + 1 >= s.qs.length ? t('game.quiz.finish') : t('game.quiz.next')}
                      <ArrowRight size={16} />
                    </button>
                  </div>
                  <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-line">
                    <span className="block h-full bg-ink-soft" style={{ width: `${(left / totalMs) * 100}%` }} />
                  </div>
                </div>
              )}
            </>
          )}

          {paused && !confirmExit && (
            <div className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-4 rounded-3xl bg-card/85 backdrop-blur-sm">
              <p className="text-xl font-extrabold">{t('game.paused')}</p>
              <button type="button" autoFocus onClick={togglePause} className="btn btn-accent px-6 py-3 text-lg">
                <Play size={20} />
                {t('game.resume')}
              </button>
            </div>
          )}
        </div>
      </Scene>

      {confirmExit && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="quiz-exit-title"
        >
          <div className="box w-full max-w-sm p-5 text-center">
            <p id="quiz-exit-title" className="text-lg font-extrabold">
              {t('game.quiz.confirm_title')}
            </p>
            <p className="mt-1 text-sm text-ink-soft">{t('game.quiz.confirm_text')}</p>
            <div className="mt-4 flex gap-2">
              <button type="button" autoFocus onClick={() => setConfirmExit(false)} className="btn btn-accent flex-1 py-2.5">
                {t('game.quiz.stay')}
              </button>
              <button type="button" onClick={exitToConfig} className="btn flex-1 py-2.5">
                {t('game.quiz.leave')}
              </button>
            </div>
          </div>
        </div>
      )}
    </GameFrame>
  )
}
