import clsx from 'clsx'
import { ArrowRight, Check, Mic, Play, RotateCcw, Square, Volume2, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { canRecord, useRecorder } from '../../components/practice/useRecorder'
import { playResult } from '../../lib/sfx'
import type { Exercise } from '../data'
import { plainPinyin, speakLine, speechSupported } from '../speech'
import { ProgressBar } from '../ui'

const shuffle = <T,>(a: T[]) => {
  const b = [...a]
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[b[i], b[j]] = [b[j], b[i]]
  }
  return b
}

const TYPE_LABEL: Record<Exercise['type'], string> = {
  'listen-choice': 'Nghe chọn đáp án',
  choice: 'Chọn đáp án',
  fill: 'Điền chỗ trống',
  order: 'Sắp xếp câu',
  match: 'Ghép cặp',
  pinyin: 'Gõ pinyin',
  shadow: 'Nhại giọng',
}

export interface PracticeResult {
  /** Số câu đúng ngay lần đầu */
  correct: number
  total: number
  /** Chỉ số các câu sai lần đầu */
  wrong: number[]
}

/**
 * Bước 5 – Luyện tập: làm lần lượt; sai thì giải thích ngay bằng tiếng Việt
 * và câu đó được đưa xuống cuối lượt để làm lại.
 */
export default function Practice({
  exercises,
  only,
  onFinish,
}: {
  exercises: Exercise[]
  /** Chỉ làm các câu này (ôn lại chỗ sai) */
  only?: number[]
  onFinish: (r: PracticeResult) => void
}) {
  const initial = useMemo(() => only ?? exercises.map((_, i) => i), [exercises, only])
  const [queue, setQueue] = useState<number[]>(initial)
  const [pos, setPos] = useState(0)
  const [firstWrong, setFirstWrong] = useState<Set<number>>(new Set())
  const [answered, setAnswered] = useState<null | { ok: boolean }>(null)
  const [retried, setRetried] = useState<Set<number>>(new Set())

  const idx = queue[pos]
  const ex = exercises[idx]
  const doneCount = Math.min(pos + (answered ? 1 : 0), queue.length)

  const answer = (ok: boolean) => {
    if (answered) return
    setAnswered({ ok })
    playResult(ok)
    if (!ok) {
      setFirstWrong((s) => new Set(s).add(idx))
      // Làm lại câu sai ở cuối lượt (mỗi câu một lần).
      if (!retried.has(idx)) {
        setRetried((s) => new Set(s).add(idx))
        setQueue((q) => [...q, idx])
      }
    }
  }
  const next = () => {
    setAnswered(null)
    if (pos + 1 >= queue.length) {
      onFinish({ correct: initial.filter((i) => !firstWrong.has(i)).length, total: initial.length, wrong: initial.filter((i) => firstWrong.has(i)) })
      return
    }
    setPos(pos + 1)
  }

  if (!ex) return null
  const isRetry = pos >= initial.length

  return (
    <div className="mx-auto max-w-2xl">
      <div className="flex items-center gap-3">
        <ProgressBar value={doneCount} max={queue.length} label="Tiến độ luyện tập" className="flex-1" />
        <span className="text-sm font-bold tabular-nums">
          {Math.min(pos + 1, queue.length)}/{queue.length}
        </span>
      </div>

      <section className="box mt-4 p-5" aria-live="polite">
        <p className="flex flex-wrap items-center gap-2 text-xs font-extrabold text-ink-soft uppercase">
          <span className="tag bg-sky normal-case">{TYPE_LABEL[ex.type]}</span>
          {isRetry && <span className="tag bg-sand normal-case">Làm lại câu sai</span>}
        </p>
        <h2 className="mt-2 text-lg font-extrabold">{ex.prompt}</h2>
        {/* key: đổi câu thì dựng lại ô làm bài từ đầu */}
        <ExerciseView key={`${pos}-${idx}`} ex={ex} locked={Boolean(answered)} onAnswer={answer} />

        {answered && (
          <div
            role="status"
            className={clsx('mt-4 rounded-2xl border-2 border-ink p-3', answered.ok ? 'bg-sage' : 'bg-coral')}
          >
            <p className="flex items-center gap-2 font-extrabold">
              {answered.ok ? <Check size={18} /> : <X size={18} />}
              {answered.ok ? 'Chính xác!' : 'Chưa đúng'}
            </p>
            {'explain' in ex && <p className="mt-1 text-sm">{ex.explain}</p>}
            {!answered.ok && !isRetry && <p className="mt-1 text-xs font-bold text-ink-soft">Câu này sẽ được hỏi lại ở cuối lượt.</p>}
          </div>
        )}
      </section>

      {answered && (
        <div className="mt-4 flex justify-end">
          <button type="button" className="btn btn-accent min-h-11 px-5" onClick={next} autoFocus>
            {pos + 1 >= queue.length ? 'Xem kết quả' : 'Tiếp tục'}
            <ArrowRight size={16} />
          </button>
        </div>
      )}
    </div>
  )
}

function ExerciseView({ ex, locked, onAnswer }: { ex: Exercise; locked: boolean; onAnswer: (ok: boolean) => void }) {
  switch (ex.type) {
    case 'listen-choice':
      return (
        <>
          <ListenButton text={ex.audio} auto />
          <Options options={ex.options} answer={ex.answer} locked={locked} onAnswer={onAnswer} han />
        </>
      )
    case 'choice':
      return <Options options={ex.options} answer={ex.answer} locked={locked} onAnswer={onAnswer} han={/\p{Script=Han}/u.test(ex.options[0])} />
    case 'fill':
      return <Fill ex={ex} locked={locked} onAnswer={onAnswer} />
    case 'order':
      return <Order ex={ex} locked={locked} onAnswer={onAnswer} />
    case 'match':
      return <Match ex={ex} locked={locked} onAnswer={onAnswer} />
    case 'pinyin':
      return <PinyinInput ex={ex} locked={locked} onAnswer={onAnswer} />
    case 'shadow':
      return <Shadow ex={ex} locked={locked} onAnswer={onAnswer} />
  }
}

function ListenButton({ text, auto }: { text: string; auto?: boolean }) {
  useEffect(() => {
    if (auto && speechSupported) {
      const id = setTimeout(() => speakLine(text), 250)
      return () => clearTimeout(id)
    }
  }, [text, auto])
  return (
    <div className="mt-3 flex gap-2">
      <button type="button" className="btn btn-primary min-h-11 px-4" onClick={() => speakLine(text)} disabled={!speechSupported}>
        <Volume2 size={18} /> Nghe
      </button>
      <button type="button" className="btn min-h-11 px-4 text-sm" onClick={() => speakLine(text, { speed: 0.7 })} disabled={!speechSupported}>
        Nghe chậm
      </button>
    </div>
  )
}

function Options({
  options,
  answer,
  locked,
  onAnswer,
  han,
}: {
  options: string[]
  answer: number
  locked: boolean
  onAnswer: (ok: boolean) => void
  han?: boolean
}) {
  const [picked, setPicked] = useState<number | null>(null)
  return (
    <div className="mt-4 grid gap-2">
      {options.map((o, i) => {
        const state = locked ? (i === answer ? 'right' : i === picked ? 'wrong' : '') : ''
        return (
          <button
            key={i}
            type="button"
            disabled={locked}
            onClick={() => {
              setPicked(i)
              onAnswer(i === answer)
            }}
            className={clsx(
              'btn min-h-12 justify-start px-4 text-left whitespace-normal disabled:cursor-default disabled:text-ink',
              han && 'font-kai text-xl',
              state === 'right' && 'bg-sage disabled:bg-sage',
              state === 'wrong' && 'bg-coral disabled:bg-coral',
            )}
          >
            <span className="font-sans text-xs font-extrabold text-ink-soft">{String.fromCharCode(65 + i)}</span>
            {o}
            {state === 'right' && <Check size={16} className="ml-auto" />}
            {state === 'wrong' && <X size={16} className="ml-auto" />}
          </button>
        )
      })}
    </div>
  )
}

function Fill({ ex, locked, onAnswer }: { ex: Extract<Exercise, { type: 'fill' }>; locked: boolean; onAnswer: (ok: boolean) => void }) {
  const [picked, setPicked] = useState<number | null>(null)
  return (
    <>
      <p lang="zh-CN" className="mt-4 rounded-2xl bg-paper px-4 py-3 font-kai text-2xl">
        {ex.before}
        <span className={clsx('mx-1 inline-block min-w-12 border-b-4 text-center', picked == null ? 'border-ink-muted' : 'border-brick')}>
          {picked == null ? ' ' : ex.options[picked]}
        </span>
        {ex.after}
      </p>
      <p className="mt-1 text-sm text-ink-soft">{ex.vi}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {ex.options.map((o, i) => (
          <button
            key={o}
            type="button"
            disabled={locked}
            onClick={() => {
              setPicked(i)
              onAnswer(i === ex.answer)
            }}
            className={clsx(
              'btn min-h-12 min-w-14 px-4 font-kai text-xl disabled:cursor-default disabled:text-ink',
              locked && i === ex.answer && 'bg-sage disabled:bg-sage',
              locked && i === picked && i !== ex.answer && 'bg-coral disabled:bg-coral',
            )}
          >
            {o}
          </button>
        ))}
      </div>
    </>
  )
}

function Order({ ex, locked, onAnswer }: { ex: Extract<Exercise, { type: 'order' }>; locked: boolean; onAnswer: (ok: boolean) => void }) {
  // Xáo thứ tự nhưng không để trùng đáp án.
  const bank = useMemo(() => {
    const idx = ex.tokens.map((_, i) => i)
    let s = shuffle(idx)
    for (let k = 0; k < 5 && s.every((v, i) => v === i); k++) s = shuffle(idx)
    return s
  }, [ex])
  const [chosen, setChosen] = useState<number[]>([])
  const left = bank.filter((i) => !chosen.includes(i))
  const check = () => onAnswer(chosen.map((i) => ex.tokens[i]).join('') === ex.tokens.join(''))
  return (
    <>
      <p className="mt-1 text-sm text-ink-soft">{ex.vi}</p>
      <div
        className="mt-3 flex min-h-16 flex-wrap items-center gap-2 rounded-2xl border-2 border-dashed border-ink bg-paper p-2"
        aria-label="Câu của bạn"
      >
        {chosen.length === 0 && <span className="px-2 text-sm text-ink-muted">Chạm các ô bên dưới theo đúng thứ tự…</span>}
        {chosen.map((i) => (
          <button
            key={i}
            type="button"
            disabled={locked}
            onClick={() => setChosen(chosen.filter((x) => x !== i))}
            className="btn min-h-11 px-3 font-kai text-xl disabled:cursor-default disabled:text-ink"
          >
            {ex.tokens[i]}
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {left.map((i) => (
          <button key={i} type="button" disabled={locked} onClick={() => setChosen([...chosen, i])} className="btn min-h-11 bg-sky px-3 font-kai text-xl">
            {ex.tokens[i]}
          </button>
        ))}
      </div>
      {locked ? (
        <p lang="zh-CN" className="mt-3 font-kai text-xl">
          Đáp án: {ex.tokens.join('')}
        </p>
      ) : (
        <div className="mt-4 flex gap-2">
          <button type="button" className="btn btn-primary min-h-11 px-4" disabled={chosen.length !== ex.tokens.length} onClick={check}>
            Kiểm tra
          </button>
          <button type="button" className="btn min-h-11 px-4 text-sm" onClick={() => setChosen([])} disabled={!chosen.length}>
            <RotateCcw size={15} /> Làm lại
          </button>
        </div>
      )}
    </>
  )
}

function Match({ ex, locked, onAnswer }: { ex: Extract<Exercise, { type: 'match' }>; locked: boolean; onAnswer: (ok: boolean) => void }) {
  const right = useMemo(() => shuffle(ex.pairs.map((_, i) => i)), [ex])
  const [sel, setSel] = useState<number | null>(null)
  const [matched, setMatched] = useState<Set<number>>(new Set())
  const [miss, setMiss] = useState(0)
  const [flash, setFlash] = useState<number | null>(null)

  const pickRight = (i: number) => {
    if (sel == null || locked) return
    if (sel === i) {
      const m = new Set(matched).add(i)
      setMatched(m)
      setSel(null)
      if (m.size === ex.pairs.length) onAnswer(miss === 0)
    } else {
      setMiss(miss + 1)
      setFlash(i)
      setTimeout(() => setFlash(null), 450)
    }
  }
  const cell = 'btn min-h-12 w-full justify-center px-3 whitespace-normal disabled:cursor-default disabled:text-ink'
  return (
    <>
      <p className="mt-1 text-sm text-ink-soft">Chọn một ô bên trái rồi chọn nghĩa của nó bên phải.</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <div className="space-y-2">
          {ex.pairs.map(([h], i) => (
            <button
              key={h}
              type="button"
              disabled={matched.has(i) || locked}
              onClick={() => {
                setSel(i)
                speakLine(h)
              }}
              className={clsx(cell, 'font-kai text-xl', matched.has(i) && 'bg-sage disabled:bg-sage', sel === i && 'bg-sand ring-2 ring-ink')}
            >
              {h}
            </button>
          ))}
        </div>
        <div className="space-y-2">
          {right.map((i) => (
            <button
              key={i}
              type="button"
              disabled={matched.has(i) || locked}
              onClick={() => pickRight(i)}
              className={clsx(cell, 'text-sm', matched.has(i) && 'bg-sage disabled:bg-sage', flash === i && 'animate-wiggle bg-coral')}
            >
              {ex.pairs[i][1]}
            </button>
          ))}
        </div>
      </div>
      {miss > 0 && !locked && <p className="mt-2 text-xs font-bold text-ink-soft">Nhầm {miss} lần, cứ thử tiếp nhé.</p>}
    </>
  )
}

function PinyinInput({ ex, locked, onAnswer }: { ex: Extract<Exercise, { type: 'pinyin' }>; locked: boolean; onAnswer: (ok: boolean) => void }) {
  const [v, setV] = useState('')
  return (
    <form
      className="mt-3"
      onSubmit={(e) => {
        e.preventDefault()
        if (v.trim() && !locked) onAnswer(plainPinyin(v) === plainPinyin(ex.answer))
      }}
    >
      <p className="flex items-center gap-3">
        <span lang="zh-CN" className="font-kai text-5xl">
          {ex.hanzi}
        </span>
        <span className="text-sm text-ink-soft">{ex.vi}</span>
        <button type="button" className="btn ml-auto min-h-11 px-3" onClick={() => speakLine(ex.hanzi)} disabled={!speechSupported} aria-label="Nghe">
          <Volume2 size={16} />
        </button>
      </p>
      <div className="mt-3 flex gap-2">
        <input
          className="field min-h-11 flex-1"
          value={v}
          onChange={(e) => setV(e.target.value)}
          disabled={locked}
          placeholder="vd: ni hao hoặc ni3 hao3"
          aria-label="Pinyin"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          autoFocus
        />
        <button type="submit" className="btn btn-primary min-h-11 px-4" disabled={locked || !v.trim()}>
          Kiểm tra
        </button>
      </div>
      {locked && <p className="mt-2 font-bold">Đáp án: {ex.answer}</p>}
    </form>
  )
}

function Shadow({ ex, locked, onAnswer }: { ex: Extract<Exercise, { type: 'shadow' }>; locked: boolean; onAnswer: (ok: boolean) => void }) {
  const rec = useRecorder()
  return (
    <>
      <p lang="zh-CN" className="mt-3 font-kai text-3xl">
        {ex.hanzi}
      </p>
      <p className="text-sm font-bold text-ink-soft">{ex.pinyin}</p>
      <p className="text-sm text-ink-soft">{ex.vi}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className="btn btn-primary min-h-11 px-4" onClick={() => speakLine(ex.hanzi)} disabled={!speechSupported}>
          <Play size={16} /> Nghe mẫu
        </button>
        {canRecord && (
          <button type="button" className={clsx('btn min-h-11 px-4', rec.recording && 'bg-coral')} onClick={rec.recording ? rec.stop : rec.start}>
            {rec.recording ? <Square size={16} /> : <Mic size={16} />}
            {rec.recording ? 'Dừng ghi' : 'Ghi âm giọng bạn'}
          </button>
        )}
      </div>
      {rec.url && <audio className="mt-3 w-full" controls src={rec.url} aria-label="Bản ghi của bạn" />}
      {rec.error && <p className="mt-2 text-sm text-ink-soft">Không mở được micro. Bạn vẫn có thể đọc to rồi tự đánh giá.</p>}
      {!locked && (
        <div className="mt-4 flex flex-wrap gap-2">
          <p className="w-full text-sm text-ink-soft">So với bản mẫu, bạn nói thế nào?</p>
          <button type="button" className="btn min-h-11 bg-sage px-4" onClick={() => onAnswer(true)}>
            <Check size={16} /> Giống rồi
          </button>
          <button type="button" className="btn min-h-11 px-4" onClick={() => onAnswer(false)}>
            Chưa giống lắm
          </button>
        </div>
      )}
    </>
  )
}
