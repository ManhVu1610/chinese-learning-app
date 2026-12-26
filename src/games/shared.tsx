import clsx from 'clsx'
import { Gamepad2, Maximize2, Minimize2, Play, RotateCcw, Settings2, Volume2, X } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import Page from '../components/layout/Page'
import SfxToggle from '../components/practice/SfxToggle'
import SettingsSection from '../components/ui/SettingsSection'
import { shuffle } from './util'
import { useSavedWordSource, useWordPool, WordSourcePanel } from './WordSource'
import { useSpeech } from '../hooks/useSpeech'
import type { Word } from '../types'
import { cover, shared as art } from './art'
import type { GameKey } from './registry'
import './games.css'
import { gameSfx } from './gameSfx'

export { han, shuffle } from './util'

export const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)]

/** mm:ss */
export const fmtTime = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** Đồng hồ đếm lên, dừng khi `running` = false. */
export function useStopwatch(running: boolean, resetKey: unknown) {
  const [ms, setMs] = useState(0)
  const startRef = useRef(0)
  const baseRef = useRef(0)
  useEffect(() => {
    setMs(0)
    baseRef.current = 0
  }, [resetKey])
  useEffect(() => {
    if (!running) return
    startRef.current = performance.now()
    const id = setInterval(() => setMs(baseRef.current + performance.now() - startRef.current), 250)
    return () => {
      baseRef.current += performance.now() - startRef.current
      clearInterval(id)
    }
  }, [running, resetKey])
  return ms
}

/** Lưu một lựa chọn cài đặt của trò chơi vào localStorage. */
export function useSetting<T extends string | number | boolean>(key: string, initial: T) {
  const [v, setV] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key)
      return raw === null ? initial : (JSON.parse(raw) as T)
    } catch {
      return initial
    }
  })
  const set = (next: T) => {
    setV(next)
    localStorage.setItem(key, JSON.stringify(next))
  }
  return [v, set] as const
}

/** Màn chọn nguồn từ (HSK + sổ tay) của một trò chơi, trong khung trang chung. */
export function GameSetup({
  game,
  filter,
  children,
  onStart,
}: {
  game: GameKey
  filter?: (w: Word) => boolean
  children?: ReactNode
  onStart: (words: Word[]) => void
}) {
  const { t } = useTranslation()
  const [source, setSource] = useSavedWordSource()
  const data = useWordPool(source, filter)
  const name = t(`game.${game}.name`)
  return (
    <Page feature="games" size="narrow" title={name} description={t(`game.${game}.intro`)} crumbs={[{ label: name }]}>
      <div className="space-y-3">
        <HowTo game={game} />
        <WordSourcePanel value={source} onChange={setSource} data={data} />
        <SettingsSection title={t('practice.options')} storageKey={`practice_options_${game}`}>
          <div className="space-y-5">
            {children}
            <SfxToggle className="rounded-2xl border-2 border-line px-3 py-2" />
          </div>
        </SettingsSection>
        <button
          type="button"
          onClick={() => onStart(shuffle(data.pool))}
          disabled={!data.pool.length}
          className="btn btn-accent w-full py-3"
        >
          <Play size={18} />
          {data.loading ? t('common.loading') : `${t('practice.start')} · ${data.label}`}
        </button>
        {!data.pool.length && !data.loading && <p className="text-center text-sm text-ink-soft">{t('practice.empty_pool')}</p>}
      </div>
    </Page>
  )
}

/** Hộp "Cách chơi" ngắn, lấy các dòng game.<key>.rules (mảng). */
function HowTo({ game }: { game: GameKey }) {
  const { t } = useTranslation()
  const rules = t(`game.${game}.rules`, { returnObjects: true }) as string[]
  return (
    <SettingsSection title={t('game.how_to')} defaultOpen storageKey={`howto_${game}`}>
      <ul className="list-disc space-y-1 pl-5 text-sm text-ink-soft">
        {Array.isArray(rules) && rules.map((r, i) => <li key={i}>{r}</li>)}
      </ul>
    </SettingsSection>
  )
}

/** Khung khi đang chơi: tên trò, các chỉ số, nút thoát. */
export function GameFrame({
  game,
  stats,
  onExit,
  wide,
  children,
}: {
  game: GameKey
  stats?: ReactNode
  onExit: () => void
  wide?: boolean
  children: ReactNode
}) {
  const { t } = useTranslation()
  const [full, toggleFull] = useFullscreen()
  const width = wide ? 'max-w-6xl' : 'max-w-4xl'
  const bar = (
    <>
      <h1 className="mr-auto text-xl font-bold">{t(`game.${game}.name`)}</h1>
      <div className="flex flex-wrap items-center gap-2 text-sm font-semibold tabular-nums">{stats}</div>
      <FullscreenButton full={full} onClick={toggleFull} />
      <button type="button" onClick={onExit} aria-label={t('practice.exit')} title={t('practice.exit')} className="btn p-1.5">
        <X size={16} />
      </button>
    </>
  )
  // Toàn màn hình: phủ kín cửa sổ (ẩn thanh điều hướng của app), thanh trên cùng cố định, phần chơi ở giữa.
  // Cùng một cây phần tử cho cả hai chế độ để phần chơi không bị dựng lại khi bật / tắt.
  return (
    // theme-light: bàn chơi giữ màu sáng khi bật chế độ tối (các trò có nhiều màu vẽ cố định); ở chế độ sáng không đổi gì.
    <section
      className={clsx(
        'theme-light',
        full
          ? 'fixed inset-0 z-[100] flex flex-col overflow-y-auto bg-paper'
          : clsx('mx-auto px-3 py-6 sm:px-4 dark:my-4 dark:rounded-3xl dark:bg-paper', width),
      )}
    >
      <div className={full ? 'sticky top-0 z-10 border-b-2 border-ink bg-card/95 backdrop-blur' : ''}>
        <div className={clsx('flex flex-wrap items-center gap-2', full && clsx('mx-auto px-4 py-2.5', width))}>{bar}</div>
      </div>
      <div className={full ? 'flex flex-1 items-center justify-center px-3 py-6 sm:px-6' : 'mt-4'}>
        <div className={full ? clsx('w-full [&_.pb-24]:pb-0', width) : ''}>{children}</div>
      </div>
    </section>
  )
}

/**
 * Chế độ toàn màn hình của khung chơi: phủ kín cửa sổ bằng CSS và xin trình duyệt vào toàn màn hình thật
 * (nếu trình duyệt không cho thì vẫn phủ kín cửa sổ). Thoát toàn màn hình của trình duyệt (Esc) thì thoát luôn.
 */
export function useFullscreen() {
  const [full, setFull] = useState(false)
  useEffect(() => {
    const on = () => {
      if (!document.fullscreenElement) setFull(false)
    }
    document.addEventListener('fullscreenchange', on)
    return () => document.removeEventListener('fullscreenchange', on)
  }, [])
  // Khoá cuộn trang phía sau khi đang phủ kín; rời trang thì thoát toàn màn hình của trình duyệt.
  useEffect(() => {
    if (!full) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [full])
  useEffect(
    () => () => {
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
    },
    [],
  )
  const toggle = () => {
    if (full) {
      setFull(false)
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
    } else {
      setFull(true)
      void document.documentElement.requestFullscreen?.().catch(() => {})
    }
  }
  return [full, toggle] as const
}

/** Nút tròn bật / tắt toàn màn hình. */
export function FullscreenButton({ full, onClick }: { full: boolean; onClick: () => void }) {
  const Icon = full ? Minimize2 : Maximize2
  const label = full ? 'Thoát toàn màn hình' : 'Toàn màn hình'
  return (
    <button type="button" onClick={onClick} aria-label={label} title={label} className="btn rounded-full p-1.5">
      <Icon size={16} />
    </button>
  )
}

/** Một ô chỉ số nhỏ trong thanh trên cùng. */
export const Stat = ({ children, className, label }: { children: ReactNode; className?: string; label?: string }) => (
  <span title={label} aria-label={label} className={clsx('tag gap-1 px-2.5 py-1 text-sm', className)}>
    {children}
  </span>
)

/** Biểu tượng nhỏ vẽ watercolor (sao, lửa…) trong thanh chỉ số. */
export const ArtIcon = ({ name, size = 18, className }: { name: string; size?: number; className?: string }) => (
  <img
    src={art[name]}
    alt=""
    width={size}
    height={size}
    draggable={false}
    className={clsx('inline-block shrink-0 object-contain', className)}
    style={{ width: size, height: size }}
  />
)

/** Số mạng còn lại, vẽ bằng trái tim; tim vừa mất nứt đôi rồi mới rỗng. */
export function Lives({ left, total }: { left: number; total: number }) {
  const { t } = useTranslation()
  const prev = useRef(left)
  const [broken, setBroken] = useState<number | null>(null)
  useEffect(() => {
    const lost = left < prev.current
    prev.current = left
    if (!lost) return
    setBroken(left)
    const id = setTimeout(() => setBroken(null), 700)
    return () => clearTimeout(id)
  }, [left])
  return (
    <Stat className="text-brick" label={t('game.lives', { n: left })}>
      {Array.from({ length: total }, (_, i) =>
        broken === i ? (
          <ArtIcon key={`b${i}`} name="heart-broken" size={18} className="g-bounce-in" />
        ) : (
          <ArtIcon key={i} name={i < left ? 'heart' : 'heart-empty'} size={18} />
        ),
      )}
    </Stat>
  )
}

/** Khung cảnh watercolor bao quanh phần chơi (các trò không có sân riêng). */
export const Scene = ({ bg, className, children }: { bg: string; className?: string; children: ReactNode }) => (
  <div className={clsx('relative overflow-hidden rounded-3xl border-2 border-ink p-3 shadow-block sm:p-6', className)} style={cover(bg)}>
    {children}
  </div>
)

/** Màn kết thúc: thắng / thua, các chỉ số, danh sách từ vừa gặp. */
export function GameOver({
  game,
  win,
  lines,
  words,
  wrongIds = [],
  loseText,
  actions,
  onReplay,
  onSetup,
}: {
  game: GameKey
  win: boolean
  /** Nút thêm, đặt trước "Chơi lại" (vd Màn tiếp theo) */
  actions?: ReactNode
  /** Câu báo thua riêng (mặc định: hết mạng) */
  loseText?: string
  lines: { label: string; value: ReactNode }[]
  words: Word[]
  wrongIds?: string[]
  onReplay: () => void
  onSetup: () => void
}) {
  const { t } = useTranslation()
  const { speak, supported } = useSpeech()
  // Tiếng kèn khi thắng, hai nốt buồn khi thua (một lần khi màn kết thúc hiện ra).
  useEffect(() => {
    if (win) gameSfx.win()
    else gameSfx.lose()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  // Từ sai đưa lên đầu.
  const list = [...words].sort((a, b) => Number(wrongIds.includes(b.id)) - Number(wrongIds.includes(a.id)))
  return (
    <section className="mx-auto max-w-2xl px-4 py-8">
      <h1 className="text-xl font-bold">{t(`game.${game}.name`)}</h1>
      <div className="box relative mt-5 overflow-hidden p-6 text-center">
        {win && <Confetti />}
        <img src={art[win ? 'trophy' : 'plant']} alt="" className="g-bounce-in mx-auto h-28 w-auto" />
        <p className="mt-2 text-2xl font-extrabold">{win ? t('game.win') : (loseText ?? t('game.lose'))}</p>
        <dl className="mx-auto mt-4 grid max-w-md grid-cols-2 gap-2 text-sm sm:grid-cols-3">
          {lines.map((l, i) => (
            <div
              key={l.label}
              className="g-fade-up rounded-2xl border-2 border-line px-2 py-2"
              style={{ animationDelay: `${300 + i * 90}ms` }}
            >
              <dt className="text-xs text-ink-muted">{l.label}</dt>
              <dd className="text-lg font-extrabold tabular-nums">{l.value}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          {actions}
          <button type="button" onClick={onReplay} className="btn btn-accent px-4 py-2 text-sm">
            <RotateCcw size={15} />
            {t('game.replay')}
          </button>
          <button type="button" onClick={onSetup} className="btn px-4 py-2 text-sm">
            <Settings2 size={15} />
            {t('practice.change_setup')}
          </button>
          <Link to="/games" className="btn px-4 py-2 text-sm">
            <Gamepad2 size={15} />
            {t('game.all_games')}
          </Link>
        </div>
      </div>
      {list.length > 0 && (
        <div className="box mt-5 p-4">
          <h2 className="font-bold">{t('game.words_seen')}</h2>
          <ul className="mt-2 max-h-96 divide-y-2 divide-line overflow-y-auto">
            {list.map((w) => (
              <li key={w.id} className="flex items-baseline gap-3 py-1.5">
                <span className={clsx('text-xl font-bold', wrongIds.includes(w.id) ? 'text-brick' : '')}>{w.hanzi}</span>
                <span className="text-sm text-ink-soft italic">{w.pinyin}</span>
                <span className="min-w-0 flex-1 truncate text-sm">{w.meaning_vi}</span>
                {supported && (
                  <button
                    type="button"
                    onClick={() => speak(w.hanzi)}
                    className="self-center rounded-full p-1 text-ink-soft hover:bg-paper"
                    aria-label={t('practice.play')}
                  >
                    <Volume2 size={15} />
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}

/** Phase chung: cài đặt → chơi → kết thúc. */
export type Phase = 'setup' | 'play' | 'over'

const CONFETTI = Array.from({ length: 8 }, (_, i) => art[`confetti-${i + 1}`])

/** Pháo giấy rơi (màn thắng): mảnh giấy và cánh hoa vẽ tay. Vị trí, góc xoay ngẫu nhiên, tạo một lần khi hiện. */
export function Confetti({ count = 46, images = CONFETTI }: { count?: number; images?: string[] }) {
  const [pieces] = useState(() =>
    Array.from({ length: count }, (_, i) => ({
      left: Math.random() * 100,
      x: `${(Math.random() - 0.5) * 160}px`,
      r: `${(Math.random() - 0.5) * 900}deg`,
      d: `${Math.random() * 0.5}s`,
      w: 13 + Math.random() * 10,
      src: images[i % images.length],
    })),
  )
  return (
    <div className="pointer-events-none absolute inset-0 z-10" aria-hidden>
      {pieces.map((p, i) => (
        <img
          key={i}
          src={p.src}
          alt=""
          className="g-confetti absolute top-0"
          style={
            {
              left: `${p.left}%`,
              width: p.w,
              '--x': p.x,
              '--r': p.r,
              '--d': p.d,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  )
}

/** Hiệu ứng nổ nhỏ: vòng màu loang ra + tia lấp lánh, đặt trong một khung position: relative. `ring` đổi hình vòng. */
export function Burst({ ring = art.ring, size = 64 }: { ring?: string; size?: number }) {
  const sparks = 8
  return (
    <span className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center" aria-hidden>
      <img src={ring} alt="" className="g-ring absolute max-w-none" style={{ width: size * 1.2, height: size * 1.2 }} />
      {Array.from({ length: sparks }, (_, i) => {
        const a = (i / sparks) * Math.PI * 2
        return (
          <img
            key={i}
            src={art.sparkle}
            alt=""
            className="g-spark absolute"
            style={
              {
                width: i % 2 ? 12 : 18,
                '--dx': `${Math.cos(a) * size * 0.75}px`,
                '--dy': `${Math.sin(a) * size * 0.75}px`,
              } as React.CSSProperties
            }
          />
        )
      })}
    </span>
  )
}
