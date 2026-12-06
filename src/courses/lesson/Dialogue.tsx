import clsx from 'clsx'
import { Pause, Play, Volume2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { LessonData } from '../data'
import { speakLine, speechSupported, stopSpeech } from '../speech'
import { HanziText, ProgressBar, ToneLegend, WordPanel, type WordInfo } from '../ui'
import type { Display } from './shared'
import { DisplayToggles } from './shared'

const SPEEDS = [0.75, 1, 1.25]
const avatarBg: Record<string, string> = { sky: 'bg-sky', coral: 'bg-coral', sage: 'bg-sage', sand: 'bg-sand', lilac: 'bg-lilac', apricot: 'bg-apricot' }

/** Bước 1 – Hội thoại: nghe cả đoạn, chữ sáng theo giọng đọc, bấm câu để nghe lại, chạm chữ để tra. */
export default function Dialogue({
  lesson,
  display,
  setDisplay,
  known,
  lookup,
}: {
  lesson: LessonData
  display: Display
  setDisplay: (d: Display) => void
  known: Set<string>
  lookup: (word: string, pinyin: string) => WordInfo
}) {
  const lines = lesson.dialogue
  const [playing, setPlaying] = useState(false)
  const [line, setLine] = useState(-1)
  const [char, setChar] = useState(-1)
  const [speed, setSpeed] = useState(1)
  const [picked, setPicked] = useState<{ line: number; info: WordInfo } | null>(null)
  const stopRef = useRef<() => void>(() => {})
  const playingRef = useRef(false)

  useEffect(() => () => stopSpeech(), [])

  const gen = useRef(0)
  const playFrom = (i: number, all: boolean) => {
    const my = ++gen.current
    stopRef.current()
    if (i >= lines.length) {
      playingRef.current = false
      setPlaying(false)
      setLine(-1)
      setChar(-1)
      return
    }
    playingRef.current = all
    setPlaying(all)
    setLine(i)
    setChar(-1)
    stopRef.current = speakLine(lines[i].hanzi, {
      speed,
      onChar: setChar,
      onEnd: () => {
        if (my !== gen.current) return // đã chuyển sang câu khác
        setChar(-1)
        if (playingRef.current) setTimeout(() => my === gen.current && playingRef.current && playFrom(i + 1, true), 350)
        else setLine((l) => (l === i ? -1 : l))
      },
    })
  }
  const toggleAll = () => {
    if (playing) {
      gen.current++
      playingRef.current = false
      setPlaying(false)
      stopRef.current()
      return
    }
    playFrom(line >= 0 && line < lines.length - 1 ? line : 0, true)
  }

  return (
    <div>
      <div className="box p-4">
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className="btn btn-accent min-h-11 px-4" onClick={toggleAll} disabled={!speechSupported}>
            {playing ? <Pause size={16} /> : <Play size={16} />}
            {playing ? 'Tạm dừng' : 'Nghe cả đoạn'}
          </button>
          <span className="text-sm font-bold tabular-nums">
            Lượt {Math.max(1, line + 1)}/{lines.length}
          </span>
          <ProgressBar value={line + 1} max={lines.length} label="Tiến độ nghe" className="min-w-24 flex-1" />
          <div role="radiogroup" aria-label="Tốc độ đọc" className="flex gap-1">
            {SPEEDS.map((s) => (
              <button
                key={s}
                type="button"
                role="radio"
                aria-checked={speed === s}
                onClick={() => setSpeed(s)}
                className={clsx('btn min-h-11 px-2.5 py-1 text-xs', speed === s && 'bg-sand')}
              >
                {s}×
              </button>
            ))}
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <DisplayToggles display={display} setDisplay={setDisplay} />
        </div>
        {display.tone && <div className="mt-2"><ToneLegend /></div>}
        {!speechSupported && <p className="mt-2 text-sm text-ink-soft">Trình duyệt này không có giọng đọc, bạn vẫn đọc được lời thoại.</p>}
      </div>

      <ol className="mt-4 space-y-3">
        {lines.map((l, i) => {
          const sp = lesson.speakers[l.speaker]
          const right = i % 2 === 1
          return (
            <li key={i} className={clsx('flex gap-3', right && 'flex-row-reverse')}>
              <span
                aria-hidden="true"
                className={clsx(
                  'mt-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-ink font-kai text-xl shadow-block-sm',
                  avatarBg[sp?.color ?? 'sand'],
                )}
              >
                {sp?.name.slice(-1)}
              </span>
              <div
                className={clsx(
                  'min-w-0 max-w-[92%] rounded-2xl border-2 border-ink px-4 py-3 transition-colors',
                  line === i ? 'bg-brick-soft shadow-block' : 'bg-card shadow-block-sm',
                )}
              >
                <p className="flex flex-wrap items-center gap-2 text-xs font-bold text-ink-soft">
                  <span lang="zh-CN">{sp?.name}</span>
                  <span className="tracking-wide uppercase">{sp?.hanViet}</span>
                  <button
                    type="button"
                    onClick={() => playFrom(i, false)}
                    disabled={!speechSupported}
                    className="btn ml-auto min-h-9 px-2 py-1"
                    aria-label={`Nghe lại câu ${i + 1}`}
                  >
                    <Volume2 size={14} />
                  </button>
                </p>
                <HanziText
                  text={l.hanzi}
                  showPinyin={display.pinyin}
                  toneColor={display.tone}
                  known={known}
                  active={line === i ? char : -1}
                  selected={picked?.line === i ? picked.info.hanzi : undefined}
                  onTap={(w, py) => setPicked({ line: i, info: lookup(w, py) })}
                  className="mt-1 font-kai text-[26px] md:text-[28px]"
                />
                {display.vi && <p className="mt-2 text-sm text-ink-soft">{l.vi}</p>}
                {picked?.line === i && <WordPanel info={picked.info} onClose={() => setPicked(null)} />}
              </div>
            </li>
          )
        })}
      </ol>
      <p className="mt-3 text-center text-xs text-ink-soft">Chạm vào một từ để xem nghĩa, âm Hán Việt và thêm vào ôn tập.</p>
    </div>
  )
}
