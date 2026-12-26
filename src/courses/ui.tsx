import clsx from 'clsx'
import { Check, Plus, Volume2 } from 'lucide-react'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { loadDictionary } from '../data/dictionary'
import { useFlashcard } from '../hooks/useFlashcard'
import { hasHan, toPinyinTokens, type PinyinToken } from '../lib/textTools'
import type { Word } from '../types'
import { speakLine, speechSupported, toneOf } from './speech'

/* ---------- Thành phần nhỏ dùng chung ---------- */

/** Thanh tiến độ: nền hồng nhạt, phần đã học hồng dâu, viền 2px. */
export function ProgressBar({ value, max, label, className }: { value: number; max: number; label: string; className?: string }) {
  const pct = max ? Math.min(100, Math.round((value / max) * 100)) : 0
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      className={clsx('h-3.5 overflow-hidden rounded-full border-2 border-ink bg-brick-soft', className)}
    >
      <div className="h-full rounded-full bg-brick transition-[width] duration-300" style={{ width: `${pct}%` }} />
    </div>
  )
}

/** Công tắc bật/tắt (vùng bấm cao 44px). */
export function Switch({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={clsx('btn min-h-11 gap-2 px-3 py-1.5 text-sm', checked && 'bg-sage')}
    >
      <span
        aria-hidden="true"
        className={clsx('relative h-5 w-9 rounded-full border-2 border-ink transition-colors', checked ? 'bg-brick' : 'bg-card')}
      >
        <span
          className={clsx(
            'absolute top-1/2 h-3 w-3 -translate-y-1/2 rounded-full border-2 border-ink bg-card transition-[left]',
            checked ? 'left-[18px]' : 'left-0.5',
          )}
        />
      </span>
      {children}
    </button>
  )
}

/** Nền màu theo thanh điệu (kèm dấu thanh trên pinyin nên không chỉ dựa vào màu). */
export const toneBg: Record<number, string> = { 1: 'bg-sky', 2: 'bg-sage', 3: 'bg-sand', 4: 'bg-coral', 0: '' }

export function ToneLegend() {
  return (
    <p className="flex flex-wrap items-center gap-1.5 text-xs text-ink-soft">
      Màu thanh điệu:
      {[
        [1, 'ā thanh 1'],
        [2, 'á thanh 2'],
        [3, 'ǎ thanh 3'],
        [4, 'à thanh 4'],
      ].map(([n, l]) => (
        <span key={n} className={clsx('tag px-2', toneBg[n as number])}>
          {l}
        </span>
      ))}
    </p>
  )
}

/* ---------- Tra nghĩa từ trong bài ---------- */

export interface WordInfo {
  hanzi: string
  pinyin: string
  hanViet?: string
  vi: string
  pos?: string
  /** Id trong từ điển HSK (để thêm vào bộ thẻ ôn tập) */
  dictId?: string
}

let dictIndex: Promise<Map<string, Word>> | null = null
/** Từ điển HSK 2.0 theo chữ Hán (bộ Flashcard dùng id của bộ này). */
export function loadDictIndex() {
  dictIndex ??= loadDictionary().then((all) => {
    const m = new Map<string, Word>()
    for (const w of all) if (!m.has(w.hanzi)) m.set(w.hanzi, w)
    return m
  })
  return dictIndex
}

export function useDictIndex() {
  const [index, setIndex] = useState<Map<string, Word> | null>(null)
  useEffect(() => {
    let alive = true
    loadDictIndex().then((m) => alive && setIndex(m))
    return () => {
      alive = false
    }
  }, [])
  return index
}

/** Thêm các từ (theo chữ Hán) vào bộ thẻ ôn tập; từ không có trong từ điển HSK thì bỏ qua. */
export function useAddToReview() {
  const fc = useFlashcard()
  const index = useDictIndex()
  const idsOf = (hanzi: string[]) => hanzi.map((h) => index?.get(h)?.id).filter((x): x is string => Boolean(x))
  // Chờ cả bộ thẻ nạp xong (nhất là khi đăng nhập, thẻ tải từ Firestore):
  // nếu thêm sớm (hoặc khi tải thẻ bị lỗi), thẻ đã có sẽ bị coi là mới và mất lịch ôn.
  const ready = Boolean(index) && !fc.loading && !fc.syncError
  return {
    ready,
    /** Trả về số thẻ mới được thêm (0 nếu bộ thẻ chưa nạp xong). */
    add: (hanzi: string[]) => (ready ? fc.addIds(idsOf(hanzi)) : 0),
    has: (h: string) => {
      const id = index?.get(h)?.id
      return id ? fc.hasCard(id) : false
    },
    inDict: (h: string) => Boolean(index?.get(h)),
  }
}

/* ---------- Câu chữ Hán có pinyin từng chữ, màu thanh điệu, chạm để tra ---------- */

interface Char {
  text: string
  py: string
  /** Vị trí trong câu gốc */
  at: number
}
interface Chunk {
  han: boolean
  chars: Char[]
  text: string
}

/** Biến điệu của 不 (bú trước thanh 4), vì bộ tách pinyin để nguyên bù. */
function sandhi(tokens: PinyinToken[]) {
  return tokens.map((tk, i) => {
    const next = tokens[i + 1]
    if (tk.text === '不' && next && toneOf(next.pinyin) === 4) return { ...tk, pinyin: 'bú' }
    return tk
  })
}

function chunkWords(tokens: PinyinToken[], known: Set<string>): Chunk[] {
  const chars: Char[] = []
  let at = 0
  for (const tk of tokens) {
    chars.push({ text: tk.text, py: tk.pinyin, at })
    at += tk.text.length
  }
  const out: Chunk[] = []
  let i = 0
  while (i < chars.length) {
    const c = chars[i]
    if (!hasHan(c.text)) {
      out.push({ han: false, chars: [c], text: c.text })
      i++
      continue
    }
    let len = 1
    for (let n = Math.min(4, chars.length - i); n > 1; n--) {
      const part = chars.slice(i, i + n)
      if (part.every((p) => hasHan(p.text)) && known.has(part.map((p) => p.text).join(''))) {
        len = n
        break
      }
    }
    const part = chars.slice(i, i + len)
    out.push({ han: true, chars: part, text: part.map((p) => p.text).join('') })
    i += len
  }
  return out
}

export function HanziText({
  text,
  showPinyin,
  toneColor,
  known,
  active = -1,
  onTap,
  selected,
  className,
}: {
  text: string
  showPinyin: boolean
  toneColor: boolean
  known: Set<string>
  /** Vị trí chữ đang được đọc (sáng lên) */
  active?: number
  onTap?: (word: string, pinyin: string) => void
  selected?: string
  className?: string
}) {
  const [tokens, setTokens] = useState<PinyinToken[] | null>(null)
  useEffect(() => {
    let alive = true
    toPinyinTokens(text).then((t) => alive && setTokens(sandhi(t)))
    return () => {
      alive = false
    }
  }, [text])
  const chunks = useMemo(
    () => chunkWords(tokens ?? [...text].map((ch) => ({ text: ch, pinyin: '' })), known),
    [tokens, text, known],
  )

  return (
    <span lang="zh-CN" className={clsx('inline-flex flex-wrap items-end gap-x-0.5 gap-y-1 leading-none', className)}>
      {chunks.map((ck, i) => {
        const inner = ck.chars.map((c) => {
          const tone = toneColor ? toneOf(c.py) : 0
          const lit = active >= c.at && active < c.at + c.text.length
          return (
            <span key={c.at} className="inline-flex flex-col items-center">
              {showPinyin && (
                <span className="mb-0.5 font-sans text-[0.42em] leading-none font-semibold text-ink-soft">{c.py || ' '}</span>
              )}
              <span
                className={clsx(
                  'rounded-md px-[1px] transition-colors',
                  toneBg[tone],
                  lit && 'bg-brick text-white outline-2 outline-ink',
                )}
              >
                {c.text}
              </span>
            </span>
          )
        })
        if (!ck.han || !onTap) return <span key={i} className="inline-flex items-end">{inner}</span>
        return (
          <button
            key={i}
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onTap(ck.text, ck.chars.map((c) => c.py).join(' '))
            }}
            className={clsx(
              'inline-flex items-end rounded-lg border-b-2 border-dashed border-transparent hover:border-ink-muted focus-visible:outline-3 focus-visible:outline-lilac',
              selected === ck.text && 'border-brick bg-brick-soft',
            )}
          >
            {inner}
          </button>
        )
      })}
    </span>
  )
}

/** Ô nghĩa của một từ khi chạm vào: nghĩa, Hán Việt, nghe, thêm vào ôn tập. */
export function WordPanel({ info, onClose }: { info: WordInfo; onClose: () => void }) {
  const review = useAddToReview()
  const [added, setAdded] = useState(false)
  const inDeck = review.has(info.hanzi)
  return (
    <div className="mt-3 flex flex-wrap items-center gap-3 rounded-2xl border-2 border-ink bg-sand/60 p-3" role="status">
      <span lang="zh-CN" className="font-kai text-3xl leading-none">
        {info.hanzi}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold">
          {info.pinyin}
          {info.hanViet && <span className="ml-2 text-xs tracking-wide text-ink-soft uppercase">{info.hanViet}</span>}
          {info.pos && <span className="tag ml-2 bg-card px-1.5 text-[10px]">{info.pos}</span>}
        </span>
        <span className="block text-sm">{info.vi || 'Chưa có nghĩa trong từ điển'}</span>
      </span>
      {speechSupported && (
        <button type="button" className="btn min-h-11 px-3 py-1.5 text-sm" onClick={() => speakLine(info.hanzi)} aria-label={`Nghe ${info.hanzi}`}>
          <Volume2 size={16} />
        </button>
      )}
      {review.inDict(info.hanzi) && (
        <button
          type="button"
          className={clsx('btn min-h-11 px-3 py-1.5 text-sm', (added || inDeck) && 'bg-sage')}
          disabled={!review.ready || (inDeck && !added)}
          onClick={() => {
            review.add([info.hanzi])
            setAdded(true)
          }}
        >
          {added || inDeck ? <Check size={16} /> : <Plus size={16} />}
          {added || inDeck ? 'Đã có trong ôn tập' : 'Thêm vào ôn tập'}
        </button>
      )}
      <button type="button" className="btn min-h-11 px-3 py-1.5 text-sm" onClick={onClose}>
        Đóng
      </button>
    </div>
  )
}
