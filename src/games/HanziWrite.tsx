import clsx from 'clsx'
import { Lightbulb, ListChecks, Maximize2, Minimize2, Pause, Play, SkipForward, Undo2, Volume2, VolumeX } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useSpeech } from '../hooks/useSpeech'
import { playWrong } from '../lib/sfx'
import type { Word } from '../types'
import { fill, usePreloadArt } from './art'
import { gameSfx } from './gameSfx'
import { ArtIcon, Burst, GameFrame, GameOver, Scene, Stat } from './shared'
import { onlyHanText } from './util'
import { art } from './hanzi-write/art'
import { CharProgress, CountdownRing, PromptCard, Stars } from './hanzi-write/parts'
import SetupCard from './hanzi-write/SetupCard'
import { loadConfig, loadMuted, loadStreak, loadXp, saveConfig, saveMuted, type Config } from './hanzi-write/storage'
import { MAX_STARS, useGame, XP_PER_STAR } from './hanzi-write/useGame'
import WritingBoard from './hanzi-write/WritingBoard'
import './hanzi-write/hanzi-write.css'

/** Cạnh ô viết theo bề rộng màn hình (mobile: gần hết chiều ngang). */
function useBoardSize() {
  const calc = () => Math.max(220, Math.min(340, (typeof window === 'undefined' ? 400 : window.innerWidth) - 76))
  const [size, setSize] = useState(calc)
  useEffect(() => {
    const on = () => setSize(calc())
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])
  return size
}

/** /games/hanzi-write: Luyện viết chữ Hán — đọc nghĩa, nghe phát âm, viết lại từng chữ đúng thứ tự nét. */
export default function HanziWrite() {
  const [config, setConfigState] = useState<Config>(loadConfig)
  const [muted, setMutedState] = useState(loadMuted)
  const [xp, setXp] = useState(loadXp)
  const [streak, setStreak] = useState(loadStreak)
  const [sourceLabel, setSourceLabel] = useState('')
  const [error, setError] = useState('')
  const [hintKey, setHintKey] = useState(0)
  const [halo, setHalo] = useState(0)
  const [full, setFull] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const { speak } = useSpeech()
  const size = useBoardSize()
  usePreloadArt(art)
  const g = useGame({ countdown: config.countdown, muted })

  const setConfig = (c: Config) => {
    setConfigState(c)
    saveConfig(c)
  }
  const setMuted = (m: boolean) => {
    setMutedState(m)
    saveMuted(m)
    if (m && 'speechSynthesis' in window) speechSynthesis.cancel()
  }
  const say = useCallback((text: string) => !muted && speak(text, 'zh-CN', 0.8), [muted, speak])
  const sfx = (fn: () => void) => !muted && fn()

  const start = async (pool: Word[], label: string) => {
    setError('')
    setSourceLabel(label)
    const n = await g.startWith(pool)
    if (!n) setError('Không tìm được từ nào có dữ liệu nét bút trong nguồn này.')
  }

  // Vào từ mới: tự đọc phát âm.
  useEffect(() => {
    if (g.status === 'playing' && g.item && g.charIdx === 0 && !g.revealing) say(g.item.word.hanzi)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [g.index, g.items])

  // Từ xong: âm thanh theo số sao.
  useEffect(() => {
    if (g.status !== 'word-result') return
    const last = g.results[g.results.length - 1]
    if (!last) return
    if (last.stars >= 2) sfx(() => gameSfx.groupDone())
    else if (last.stars === 0) sfx(() => gameSfx.lose())
    else sfx(() => gameSfx.slot())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [g.status])

  // Kết thúc lượt: cập nhật XP + chuỗi ngày.
  useEffect(() => {
    if (g.progress) {
      setXp(g.progress.xp)
      setStreak(g.progress.streak)
    }
  }, [g.progress])

  // Esc: tạm dừng / tiếp tục.
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || document.fullscreenElement) return
      if (g.status === 'playing') g.pause()
      else if (g.status === 'paused') g.resume()
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [g])

  // Toàn màn hình.
  useEffect(() => {
    const on = () => setFull(document.fullscreenElement === rootRef.current)
    document.addEventListener('fullscreenchange', on)
    return () => document.removeEventListener('fullscreenchange', on)
  }, [])
  const toggleFull = () => {
    if (document.fullscreenElement) void document.exitFullscreen()
    else void rootRef.current?.requestFullscreen?.()
  }

  const hint = () => {
    if (g.takeHint()) {
      setHintKey((k) => k + 1)
      sfx(() => gameSfx.hint())
    }
  }

  if (g.status === 'setup' || g.status === 'loading')
    return <SetupCard config={config} onChange={setConfig} onStart={start} busy={g.status === 'loading'} error={error} />

  if (g.status === 'finished') {
    const max = g.results.length * MAX_STARS
    const wrongIds = g.results.filter((r) => r.missed || r.stars < 2).map((r) => r.word.id)
    return (
      <GameOver
        game="hanzi-write"
        win={max > 0 && g.totalStars / max >= 0.5}
        loseText="Chưa đạt nửa số sao, luyện thêm nhé!"
        lines={[
          { label: 'Sao', value: `${g.totalStars}/${max} ★` },
          { label: 'XP nhận được', value: `+${g.totalStars * XP_PER_STAR}` },
          { label: 'Chuỗi ngày', value: `${streak} 🔥` },
          { label: 'Viết tốt (3★)', value: g.results.filter((r) => r.stars === MAX_STARS).length },
          { label: 'Bỏ qua / hết giờ', value: g.results.filter((r) => r.missed).length },
          { label: 'Tổng XP', value: xp },
        ]}
        words={g.results.map((r) => r.word)}
        wrongIds={wrongIds}
        actions={
          wrongIds.length > 0 && (
            <button type="button" onClick={() => void g.retryWrong()} className="btn px-4 py-2 text-sm">
              <Undo2 size={15} />
              Ôn lại từ sai ({wrongIds.length})
            </button>
          )
        }
        onReplay={() => void g.replay()}
        onSetup={g.exit}
      />
    )
  }

  const item = g.item
  if (!item) return <></>
  const lastResult = g.results[g.results.length - 1]
  const paused = g.status === 'paused'

  return (
    <div ref={rootRef} className={clsx(full && 'overflow-y-auto bg-paper')}>
      <GameFrame
        game="hanzi-write"
        onExit={g.exit}
        stats={
          <>
            <Stat label="Từ hiện tại">
              <ListChecks size={14} />
              {g.index + 1}/{g.items.length}
            </Stat>
            <Stat label="Tổng sao" className="bg-sand">
              <span key={g.results.length} className={clsx('inline-flex items-center gap-1', g.results.length > 0 && 'hw-pop')}>
                <ArtIcon name="star" size={18} />
                {g.totalStars}
              </span>
            </Stat>
            <Stat label="Chuỗi ngày">
              <ArtIcon name="flame" size={18} />
              {streak}
            </Stat>
            <button
              type="button"
              onClick={() => (paused ? g.resume() : g.pause())}
              className="btn p-1.5"
              aria-label={paused ? 'Tiếp tục' : 'Tạm dừng (Esc)'}
              title={paused ? 'Tiếp tục' : 'Tạm dừng (Esc)'}
            >
              {paused ? <Play size={16} /> : <Pause size={16} />}
            </button>
            <button
              type="button"
              onClick={() => setMuted(!muted)}
              className="btn p-1.5"
              aria-label={muted ? 'Bật tiếng' : 'Tắt tiếng'}
              title={muted ? 'Bật tiếng' : 'Tắt tiếng'}
            >
              {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
            </button>
            <button type="button" onClick={toggleFull} className="btn p-1.5" aria-label="Toàn màn hình" title="Toàn màn hình">
              {full ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
            </button>
          </>
        }
      >
        <Scene bg={art.bg}>
          <div className="mx-auto max-w-xl space-y-3">
            <div className="flex justify-center">
              <span className="tag px-3 py-0.5 text-xs font-bold">{sourceLabel}</span>
            </div>
            <PromptCard
              meaning={item.word.meaning_vi}
              pinyin={item.word.pinyin}
              showPinyin={config.pinyin}
              onListen={() => say(item.word.hanzi)}
            />
            <CharProgress chars={item.chars} current={g.charIdx} revealFrom={g.revealFrom} done={g.status === 'word-result'} />

            <div className="relative mx-auto" style={{ width: size }}>
              {halo > 0 && (
                <img
                  key={halo}
                  src={art.halo}
                  alt=""
                  className="hw-halo pointer-events-none absolute top-1/2 left-1/2 max-w-none"
                  style={{ width: size * 1.62, height: size * 1.62 }}
                />
              )}
              <div className="relative drop-shadow-[0_4px_5px_rgba(87,69,89,.3)]">
                <WritingBoard
                  key={`${g.index}-${g.charIdx}-${g.revealing ? 'r' : 'q'}`}
                  char={item.chars[g.charIdx]}
                  data={item.data[g.charIdx]}
                  size={size}
                  difficulty={config.difficulty}
                  mode={g.revealing ? 'reveal' : 'quiz'}
                  hintKey={hintKey}
                  onStroke={() => sfx(() => gameSfx.pick())}
                  onMistake={() => {
                    g.onMistake()
                    sfx(() => playWrong())
                  }}
                  onComplete={() => {
                    sfx(() => gameSfx.slot())
                    setHalo((n) => n + 1)
                    g.onCharComplete()
                  }}
                  onRevealDone={g.onRevealDone}
                />
              </div>
              {paused && (
                <div className="absolute inset-0 z-20 flex flex-col items-center justify-center rounded-2xl bg-card/80 p-4 text-center backdrop-blur-md">
                  <p className="text-lg font-extrabold">Đang tạm dừng</p>
                  <button type="button" onClick={g.resume} className="btn btn-accent mt-3 px-5 py-2" autoFocus>
                    <Play size={16} />
                    Tiếp tục
                  </button>
                </div>
              )}
              {g.status === 'word-result' && lastResult && (
                <div
                  className="hw-in absolute inset-0 z-20 flex flex-col items-center justify-center p-4 text-center"
                  style={fill(art.cell)}
                >
                  {lastResult.stars > 0 && <Burst size={110} />}
                  <img
                    src={lastResult.missed ? art.cloud : art.check}
                    alt={lastResult.missed ? 'Chưa viết được' : 'Đúng'}
                    className="g-bounce-in h-12 object-contain"
                  />
                  <p className="font-kai text-5xl font-bold">{onlyHanText(lastResult.word.hanzi) || lastResult.word.hanzi}</p>
                  <p className="mt-1 text-ink-soft italic">{lastResult.word.pinyin}</p>
                  <p className="text-sm font-bold">{lastResult.word.meaning_vi}</p>
                  <div className="mt-2">
                    <Stars n={lastResult.stars} size={22} />
                  </div>
                  {lastResult.stars > 0 && <img src={art.stars} alt="" className="hw-fly absolute top-[14%] left-[8%] w-20" />}
                  {lastResult.stars > 0 && (
                    <span className="hw-fly absolute top-[18%] right-[14%] text-xl font-extrabold text-[#e0a400]">
                      +{lastResult.stars}★
                    </span>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between gap-1 pt-1 sm:gap-2">
              <button type="button" onClick={hint} disabled={g.status !== 'playing' || g.revealing} className="btn px-2.5 py-2 text-xs whitespace-nowrap sm:px-3 sm:text-sm">
                <Lightbulb size={16} />
                Gợi ý nét (−1★)
              </button>
              <CountdownRing left={g.timeLeft} total={g.timeLimit} enabled={config.countdown} paused={g.status !== 'playing'} />
              <button type="button" onClick={g.reveal} disabled={g.status !== 'playing' || g.revealing} className="btn px-2.5 py-2 text-xs whitespace-nowrap sm:px-3 sm:text-sm">
                Bỏ qua
                <SkipForward size={16} />
              </button>
            </div>
            {g.hints > 0 && <p className="text-center text-xs font-bold text-ink">Đã dùng {g.hints} gợi ý cho từ này</p>}
          </div>
        </Scene>
      </GameFrame>
    </div>
  )
}
