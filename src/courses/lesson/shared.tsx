import { Volume2 } from 'lucide-react'
import { useState } from 'react'
import type { Sentence } from '../data'
import { speakLine, speechSupported } from '../speech'
import { HanziText, Switch } from '../ui'

/** Tuỳ chọn hiển thị trong bài: pinyin, nghĩa tiếng Việt, màu thanh điệu (lưu ở localStorage). */
export interface Display {
  pinyin: boolean
  vi: boolean
  tone: boolean
}
const KEY = 'lesson_display'
const def: Display = { pinyin: true, vi: true, tone: false }

export function useDisplay() {
  const [d, setD] = useState<Display>(() => {
    try {
      return { ...def, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }
    } catch {
      return def
    }
  })
  const set = (n: Display) => {
    setD(n)
    try {
      localStorage.setItem(KEY, JSON.stringify(n))
    } catch {
      /* bỏ qua */
    }
  }
  return [d, set] as const
}

export function DisplayToggles({ display, setDisplay }: { display: Display; setDisplay: (d: Display) => void }) {
  return (
    <>
      <Switch checked={display.pinyin} onChange={(v) => setDisplay({ ...display, pinyin: v })}>
        Pinyin
      </Switch>
      <Switch checked={display.vi} onChange={(v) => setDisplay({ ...display, vi: v })}>
        Nghĩa
      </Switch>
      <Switch checked={display.tone} onChange={(v) => setDisplay({ ...display, tone: v })}>
        Màu thanh điệu
      </Switch>
    </>
  )
}

/** Một câu ví dụ nghe được: chữ Hán (pinyin từng chữ), nghĩa. */
export function SentenceRow({ s, display, known }: { s: Sentence; display: Display; known: Set<string> }) {
  return (
    <div className="flex items-start gap-3 rounded-xl bg-paper px-3 py-2">
      {speechSupported && (
        <button type="button" className="btn mt-1 min-h-10 shrink-0 px-2 py-1" onClick={() => speakLine(s.hanzi)} aria-label={`Nghe: ${s.hanzi}`}>
          <Volume2 size={15} />
        </button>
      )}
      <div className="min-w-0">
        <HanziText text={s.hanzi} showPinyin={display.pinyin} toneColor={display.tone} known={known} className="font-kai text-[22px]" />
        {display.vi && <p className="mt-1 text-sm text-ink-soft">{s.vi}</p>}
      </div>
    </div>
  )
}
