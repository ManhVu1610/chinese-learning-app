import { useEffect, useRef, useState } from 'react'
import type { StrokeData } from '../../lib/strokes'
import type { Difficulty } from './storage'

type Writer = import('hanzi-writer').default

const OUTLINE: Record<Difficulty, string | null> = {
  trace: 'rgba(87, 69, 89, 0.3)', // Tô theo: chữ mẫu đậm vừa để tô lại
  faint: 'rgba(87, 69, 89, 0.12)', // Nét mờ: chữ rất mờ làm nền
  blank: null, // Tự viết: ô trống
}

/** Đọc màu từ biến CSS của app (hanzi-writer chỉ nhận mã hex / rgb). */
const cssColor = (name: string, fallback: string) =>
  (typeof document !== 'undefined' && getComputedStyle(document.documentElement).getPropertyValue(name).trim()) || fallback

/**
 * Ô viết một chữ: bọc HanziWriter ở chế độ quiz (chỉ nhận nét đúng thứ tự, đúng hướng),
 * hoặc chế độ "reveal" (tự viết mẫu cả chữ khi Bỏ qua / hết giờ).
 */
export default function WritingBoard({
  char,
  data,
  size,
  difficulty,
  mode,
  hintKey,
  onStroke,
  onMistake,
  onComplete,
  onRevealDone,
}: {
  char: string
  data: StrokeData
  size: number
  difficulty: Difficulty
  mode: 'quiz' | 'reveal'
  /** Tăng lên 1 mỗi lần bấm Gợi ý nét */
  hintKey: number
  onStroke: () => void
  onMistake: () => void
  onComplete: () => void
  onRevealDone: () => void
}) {
  const boxRef = useRef<HTMLDivElement>(null)
  const writerRef = useRef<Writer | null>(null)
  const nextStroke = useRef(0)
  const cb = useRef({ onStroke, onMistake, onComplete, onRevealDone })
  cb.current = { onStroke, onMistake, onComplete, onRevealDone }
  const [badge, setBadge] = useState<{ n: number; x: number; y: number; key: number } | null>(null)
  const [flash, setFlash] = useState(0)

  useEffect(() => {
    const box = boxRef.current
    if (!box) return
    let cancelled = false
    box.innerHTML = ''
    nextStroke.current = 0
    setBadge(null)
    ;(async () => {
      const { default: HanziWriter } = await import('hanzi-writer')
      if (cancelled) return
      const outline = OUTLINE[difficulty]
      const writer = HanziWriter.create(box, char, {
        width: size,
        height: size,
        padding: Math.round(size * 0.07),
        showOutline: !!outline,
        outlineColor: outline ?? 'rgba(0, 0, 0, 0)', // hanzi-writer chỉ nhận màu hex / rgb(a)
        showCharacter: false,
        strokeColor: cssColor('--color-ink', '#574559'),
        radicalColor: cssColor('--color-brick', '#d6587f'),
        highlightColor: cssColor('--color-brick', '#d6587f'),
        drawingColor: '#3a3340',
        drawingWidth: Math.max(6, Math.round(size / 36)),
        strokeAnimationSpeed: 1.2,
        delayBetweenStrokes: 180,
        strokeFadeDuration: 450,
        highlightOnComplete: true,
        highlightCompleteColor: '#f2b705',
        charDataLoader: (_c, onLoad) => onLoad(data),
      })
      writerRef.current = writer
      if (mode === 'reveal') {
        writer.animateCharacter({ onComplete: () => !cancelled && cb.current.onRevealDone() })
        return
      }
      writer.quiz({
        leniency: 1.1,
        showHintAfterMisses: false,
        highlightOnComplete: true,
        onCorrectStroke: (d: { strokeNum: number }) => {
          nextStroke.current = d.strokeNum + 1
          setBadge(null)
          cb.current.onStroke()
        },
        onMistake: () => cb.current.onMistake(),
        onComplete: () => {
          setFlash((f) => f + 1)
          cb.current.onComplete()
        },
      })
    })()
    return () => {
      cancelled = true
      writerRef.current?.cancelQuiz?.()
      writerRef.current = null
    }
    // data đi kèm char; không tạo lại bảng khi callback đổi.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [char, mode, difficulty, size])

  // Gợi ý nét: tô nét kế tiếp + huy hiệu số thứ tự nét ở điểm bắt đầu.
  useEffect(() => {
    if (!hintKey || mode !== 'quiz') return
    const n = nextStroke.current
    const median = data.medians[n]
    if (!median) return
    const pad = Math.round(size * 0.07)
    const scale = (size - pad * 2) / 1024
    const [x, y] = median[0]
    setBadge({ n: n + 1, x: pad + x * scale, y: pad + (900 - y) * scale, key: hintKey })
    const id = window.setTimeout(() => setBadge(null), 2600)
    return () => clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hintKey])

  return (
    <div className="hw-board relative" style={{ width: size, height: size }}>
      {/* Lưới điền tự cách: chữ thập */}
      <svg className="pointer-events-none absolute inset-0" viewBox="0 0 100 100" aria-hidden>
        <line x1="50" y1="0" x2="50" y2="100" stroke="var(--color-line)" strokeDasharray="3 2.5" strokeWidth="0.7" />
        <line x1="0" y1="50" x2="100" y2="50" stroke="var(--color-line)" strokeDasharray="3 2.5" strokeWidth="0.7" />
      </svg>
      <div ref={boxRef} className="relative" style={{ touchAction: 'none' }} aria-label={`Ô viết chữ ${mode === 'reveal' ? char : ''}`} />
      {badge && data.strokes[badge.n - 1] && (
        <svg key={`s${badge.key}`} className="hw-hint-stroke pointer-events-none absolute inset-0" width={size} height={size} aria-hidden>
          <g transform={`translate(${Math.round(size * 0.07)} ${Math.round(size * 0.07) + 900 * ((size - Math.round(size * 0.07) * 2) / 1024)}) scale(${(size - Math.round(size * 0.07) * 2) / 1024} ${-(size - Math.round(size * 0.07) * 2) / 1024})`}>
            <path d={data.strokes[badge.n - 1]} fill="var(--color-brick)" />
          </g>
        </svg>
      )}
      {badge && (
        <span
          key={badge.key}
          className="hw-badge pointer-events-none absolute z-10 flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-ink bg-brick text-sm font-extrabold text-white"
          style={{ left: badge.x, top: badge.y }}
        >
          {badge.n}
        </span>
      )}
      {flash > 0 && <span key={flash} className="hw-glow pointer-events-none absolute inset-0" aria-hidden />}
    </div>
  )
}
