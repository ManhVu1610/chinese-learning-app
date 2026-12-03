/** Các mảnh giao diện nhỏ của trò Luyện viết chữ Hán (dùng lớp chung của app: box, btn, tag…). */
import clsx from 'clsx'
import { Star, Volume2 } from 'lucide-react'

/** Thẻ đề bài: nghĩa tiếng Việt to, dòng "viết bằng chữ Hán · pinyin", nút nghe lại. */
export function PromptCard({ meaning, pinyin, showPinyin, onListen }: { meaning: string; pinyin: string; showPinyin: boolean; onListen: () => void }) {
  return (
    <div className="box px-4 py-4 text-center">
      <p className="text-3xl leading-tight font-extrabold text-brick sm:text-4xl">{meaning}</p>
      <p className="mt-2 flex flex-wrap items-center justify-center gap-2 text-sm text-ink-soft">
        <span>
          viết bằng chữ Hán
          {showPinyin && pinyin ? (
            <>
              {' '}
              · <span className="font-bold text-ink italic">{pinyin}</span>
            </>
          ) : null}
        </span>
        <button type="button" onClick={onListen} className="btn px-2.5 py-1 text-xs" aria-label="Nghe lại">
          <Volume2 size={14} />
          Nghe lại
        </button>
      </p>
    </div>
  )
}

/** Dải ô tiến trình: mỗi chữ của từ một ô ("?" chưa viết, ô vàng đang viết, chữ thật khi xong). */
export function CharProgress({ chars, current, revealFrom, done }: { chars: string[]; current: number; revealFrom: number | null; done: boolean }) {
  return (
    <div className="flex justify-center gap-2" aria-label="Tiến trình chữ">
      {chars.map((c, i) => {
        const finished = i < current || done
        const missed = revealFrom !== null && i >= revealFrom && finished
        const active = i === current && !done
        return (
          <span
            key={i}
            className={clsx(
              'flex h-11 w-11 items-center justify-center rounded-xl border-2 font-kai text-2xl font-bold transition-colors',
              finished && 'hw-flip',
              missed
                ? 'border-ink bg-brick-soft text-brick'
                : finished
                  ? 'border-ink bg-sage text-ink'
                  : active
                    ? 'border-ink bg-sand text-ink shadow-block-sm'
                    : 'border-line bg-card text-ink-muted',
            )}
          >
            {finished ? c : '?'}
          </span>
        )
      })}
    </div>
  )
}

/** Đồng hồ đếm ngược tròn; tắt đếm ngược thì hiện ∞. */
export function CountdownRing({ left, total, enabled, paused }: { left: number; total: number; enabled: boolean; paused: boolean }) {
  const r = 24
  const c = 2 * Math.PI * r
  const frac = enabled && total ? left / total : 1
  const danger = enabled && left <= 5
  return (
    <div
      className={clsx('relative h-[60px] w-[60px] shrink-0', danger && !paused && 'hw-shake')}
      role="timer"
      aria-label={enabled ? `Còn ${Math.ceil(left)} giây` : 'Không giới hạn thời gian'}
    >
      <svg width="60" height="60" viewBox="0 0 60 60">
        <circle cx="30" cy="30" r={r} fill="var(--color-card)" stroke="var(--color-ink)" strokeWidth="2.5" />
        {enabled && (
          <circle
            cx="30"
            cy="30"
            r={r}
            fill="none"
            stroke={danger ? 'var(--color-brick)' : '#7fc8a0'}
            strokeWidth="5"
            strokeDasharray={c}
            strokeDashoffset={c * (1 - frac)}
            strokeLinecap="round"
            transform="rotate(-90 30 30)"
            style={{ transition: 'stroke-dashoffset 0.25s linear' }}
          />
        )}
      </svg>
      <span
        className={clsx(
          'absolute inset-0 flex items-center justify-center font-extrabold tabular-nums',
          enabled ? 'text-lg' : 'text-2xl',
          danger && 'text-brick',
        )}
      >
        {enabled ? Math.ceil(left) : '∞'}
      </span>
    </div>
  )
}

/** Hàng sao (đầy / rỗng). */
export const Stars = ({ n, of = 3, size = 16 }: { n: number; of?: number; size?: number }) => (
  <span className="inline-flex gap-0.5" aria-label={`${n}/${of} sao`}>
    {Array.from({ length: of }, (_, i) => (
      <Star key={i} size={size} className={i < n ? 'text-[#f2b705]' : 'text-line'} fill="currentColor" />
    ))}
  </span>
)
