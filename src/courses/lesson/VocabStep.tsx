import clsx from 'clsx'
import { Check, Layers, PenTool, Plus, Volume2 } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { HSKLevel, Word } from '../../types'
import { courseById, type LessonData } from '../data'
import { speakLine, speechSupported } from '../speech'
import { HanziText, useAddToReview, useDictIndex } from '../ui'
import { DisplayToggles, type Display } from './shared'

/** Từ của bài thành Word của app (dùng id từ điển HSK khi có, để Flashcard nhận ra). */
export function lessonWords(lesson: LessonData, index: Map<string, Word> | null): Word[] {
  const level = (courseById(lesson.course)?.level ?? 1) as HSKLevel
  return lesson.vocab.map((v) => {
    const d = index?.get(v.hanzi)
    return {
      id: d?.id ?? `course:${lesson.id}:${v.hanzi}`,
      hanzi: v.hanzi,
      pinyin: v.pinyin,
      meaning_vi: v.vi,
      meaning_en: d?.meaning_en ?? '',
      hsk_level: d?.hsk_level ?? level,
      han_viet: v.hanViet,
      word_type: v.pos,
      example: v.example?.hanzi,
      example_pinyin: v.example?.pinyin,
      example_vi: v.example?.vi,
    }
  })
}

/** Bước 4 – Từ vựng: lưới thẻ từ, thêm vào ôn tập, học bằng Flashcard, tạo vở tập viết. */
export default function VocabStep({
  lesson,
  display,
  setDisplay,
  known,
}: {
  lesson: LessonData
  display: Display
  setDisplay: (d: Display) => void
  known: Set<string>
}) {
  const navigate = useNavigate()
  const index = useDictIndex()
  const review = useAddToReview()
  const [notice, setNotice] = useState('')
  const words = lessonWords(lesson, index)

  const addAll = () => {
    const n = review.add(lesson.vocab.map((v) => v.hanzi))
    setNotice(n ? `Đã thêm ${n} từ vào ôn tập.` : 'Các từ của bài đã có sẵn trong ôn tập.')
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn btn-primary min-h-11 px-4 text-sm" onClick={addAll} disabled={!review.ready}>
          <Plus size={16} /> Thêm cả bài vào ôn tập
        </button>
        <button
          type="button"
          className="btn min-h-11 px-4 text-sm"
          onClick={() => navigate('/flashcard', { state: { practiceWords: words } })}
        >
          <Layers size={16} /> Học bằng Flashcard
        </button>
        <button
          type="button"
          className="btn min-h-11 px-4 text-sm"
          onClick={() => navigate('/worksheet', { state: { words, title: `Bài ${lesson.number}: ${lesson.title}` } })}
        >
          <PenTool size={16} /> Tạo vở tập viết (PDF)
        </button>
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        <DisplayToggles display={display} setDisplay={setDisplay} />
      </div>
      {notice && (
        <p role="status" className="mt-3 rounded-xl border-2 border-ink bg-sage/60 px-3 py-2 text-sm font-bold">
          {notice}
        </p>
      )}

      <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {lesson.vocab.map((v) => {
          const inDeck = review.has(v.hanzi)
          return (
            <li key={v.hanzi} className="box flex flex-col p-4">
              <div className="flex items-start justify-between gap-2">
                <HanziText text={v.hanzi} showPinyin={false} toneColor={display.tone} known={known} className="font-kai text-[40px]" />
                <span className="tag bg-paper">{v.pos}</span>
              </div>
              {display.pinyin && <p className="mt-1 font-bold text-ink-soft">{v.pinyin}</p>}
              <p className="text-xs font-bold tracking-wide text-ink-muted uppercase">{v.hanViet}</p>
              {display.vi && <p className="mt-1 font-semibold">{v.vi}</p>}
              {v.example && (
                <button
                  type="button"
                  onClick={() => speakLine(v.example!.hanzi)}
                  className="mt-3 block w-full rounded-xl border-l-4 border-sage bg-paper px-2.5 py-1.5 text-left hover:bg-sand/40"
                  title="Bấm để nghe câu ví dụ"
                >
                  <HanziText text={v.example.hanzi} showPinyin={display.pinyin} toneColor={display.tone} known={known} className="font-kai text-lg" />
                  {display.vi && <span className="mt-1 block text-xs text-ink-soft">{v.example.vi}</span>}
                </button>
              )}
              <div className="mt-auto flex justify-end gap-2 pt-3">
                {review.inDict(v.hanzi) && (
                  <button
                    type="button"
                    className={clsx('btn min-h-10 px-3 py-1 text-xs', inDeck && 'bg-sage')}
                    disabled={inDeck}
                    onClick={() => review.add([v.hanzi])}
                  >
                    {inDeck ? <Check size={14} /> : <Plus size={14} />}
                    {inDeck ? 'Đã ôn tập' : 'Ôn tập'}
                  </button>
                )}
                {speechSupported && (
                  <button type="button" className="btn min-h-10 px-2.5 py-1" onClick={() => speakLine(v.hanzi)} aria-label={`Nghe ${v.hanzi}`}>
                    <Volume2 size={16} />
                  </button>
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
