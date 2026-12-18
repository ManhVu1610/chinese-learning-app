import clsx from 'clsx'
import {
  ArrowLeft,
  CircleCheck,
  ClipboardPaste,
  Keyboard,
  Mic,
  PenLine,
  RotateCcw,
  Video,
  VideoOff,
  Eye,
  EyeOff,
  Flag,
  FlagOff,
  Gauge,
  Languages,
  Maximize,
  Maximize2,
  Minimize,
  Minimize2,
  Pause,
  Play,
  Repeat,
  Scissors,
  Settings2,
  SkipBack,
  SkipForward,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, Navigate, useParams } from 'react-router-dom'
import Page from '../components/layout/Page'
import Modal from '../components/Modal'
import { useDictionary } from '../hooks/useDictionary'
import {
  channelLabel,
  fetchPresetSegments,
  formatTime,
  lessonTitle,
  loadChannels,
  newSegmentId,
  parseTranscript,
  presetInfo,
  segMeaning,
  useShadowing,
  type ChannelInfo,
  type ShadowSegment,
} from '../hooks/useShadowing'
import { useYouTubePlayer } from '../hooks/useYouTubePlayer'
import { translate } from '../lib/textTools'
import { toWordChips, type WordChip } from '../lib/wordChips'

const SPEEDS = [1, 0.75, 0.5] as const
const SETTINGS_KEY = 'shadowing_view'
interface View {
  speed: number
  showPinyin: boolean
  showMeaning: boolean
  /** Tự ngắt câu: dừng video ở cuối mỗi câu để người học nói theo */
  autoPause: boolean
  quality: Quality
  /** Âm lượng 0–100 */
  volume: number
  /** Bắt chước phát âm hoặc Nghe - Viết chính tả (ghép mảnh câu) */
  mode: 'shadow' | 'dictation'
  /** Ẩn hình video, vẫn nghe tiếng */
  hideVideo: boolean
  /** Chép chính tả: gõ lại câu hoặc ghép mảnh */
  dictTab: 'type' | 'pieces'
}
const HAN = /\p{Script=Han}/u
/** Pinyin bỏ dấu, bỏ khoảng trắng để so (nǚ → nv). */
const plainPinyin = (s: string) =>
  s
    .normalize('NFD')
    .replace(/ü/g, 'v')
    .replace(/ü/g, 'v')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z]/g, '')
interface Piece {
  id: number
  text: string
}
const PUNCT = /[^，。！？、；：,.!?;:…—～~]+[，。！？、；：,.!?;:…—～~”」』）)]*/g
/** Cắt câu thành các mảnh để ghép: theo dấu câu; câu ngắn thì gom từng cụm từ. */
function splitPieces(text: string, chips: WordChip[] | undefined): string[] {
  const byPunct = (text.match(PUNCT) ?? []).map((s) => s.trim()).filter(Boolean)
  if (byPunct.length >= 3 && byPunct.length <= 7) return byPunct
  const words = chips?.length ? chips.map((c) => c.text) : [...text]
  // Gộp dấu câu đứng riêng vào từ đứng trước.
  const merged: string[] = []
  for (const w of words) {
    if (merged.length && /^[，。！？、；：,.!?;:…—～~”」』）)\s]+$/.test(w)) merged[merged.length - 1] += w
    else merged.push(w)
  }
  const n = Math.min(byPunct.length > 7 ? 7 : 5, merged.length)
  if (n <= 1) return merged.length ? [merged.join('')] : []
  const out: string[] = []
  const size = merged.length / n
  for (let i = 0; i < n; i++) out.push(merged.slice(Math.round(i * size), Math.round((i + 1) * size)).join(''))
  return out.filter(Boolean)
}
function shuffle<T>(list: T[]): T[] {
  const a = [...list]
  for (let tries = 0; tries < 5; tries++) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[a[i], a[j]] = [a[j], a[i]]
    }
    if (a.some((x, i) => x !== list[i])) break
  }
  return a
}
const norm = (s: string) => s.replace(/[\s，。！？、；：,.!?;:…—～~“”「」『』（）()"']/g, '')
type Quality = 'low' | 'auto' | 'high'
const QUALITIES: Quality[] = ['high', 'auto', 'low']
const QUALITY_SCALE: Record<Quality, number> = { low: 0.5, auto: 1, high: 2.5 }
/** Tên mức chất lượng YouTube đang phát → nhãn dễ hiểu. */
const QUALITY_LABEL: Record<string, string> = {
  tiny: '144p',
  small: '240p',
  medium: '360p',
  large: '480p',
  hd720: '720p',
  hd1080: '1080p',
  hd1440: '1440p',
  hd2160: '4K',
  highres: '4K+',
}
const DEFAULTS: View = { speed: 1, showPinyin: true, showMeaning: true, autoPause: false, quality: 'auto', volume: 100, mode: 'shadow', hideVideo: false, dictTab: 'type' }

/** Một bài shadowing: video + thanh điều khiển bên trái, bản chép từng câu bên phải; có chế độ phóng to. */
export default function ShadowingLesson() {
  const { id = '' } = useParams()
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const en = lang.startsWith('en')
  const { lessons, presetsLoaded, patch, patchSegment } = useShadowing()
  const [channels, setChannels] = useState<ChannelInfo[]>([])
  useEffect(() => {
    loadChannels().then(setChannels)
  }, [])
  const lesson = lessons.find((l) => l.id === id)
  const yt = useYouTubePlayer(lesson?.videoId ?? '')
  const { words: dictionary } = useDictionary()

  const [view, setView] = useState<View>(() => {
    try {
      return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}') }
    } catch {
      return DEFAULTS
    }
  })
  useEffect(() => localStorage.setItem(SETTINGS_KEY, JSON.stringify(view)), [view])
  const setV = (p: Partial<View>) => setView((s) => ({ ...s, ...p }))

  const segments = useMemo(() => lesson?.segments ?? [], [lesson?.segments])
  const [time, setTime] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [muted, setMuted] = useState(false)
  const [started, setStarted] = useState(false)
  const [qualityNow, setQualityNow] = useState('')
  const [qualityOpen, setQualityOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const [loopIdx, setLoopIdx] = useState<number | null>(null)
  const [zoom, setZoom] = useState(false)
  // Toàn màn hình thật (Fullscreen API) hoặc giả lập bằng CSS khi trình duyệt không hỗ trợ (vd. iPhone).
  const frameRef = useRef<HTMLDivElement>(null)
  const [nativeFull, setNativeFull] = useState(false)
  const [pseudoFull, setPseudoFull] = useState(false)
  const isFull = nativeFull || pseudoFull
  useEffect(() => {
    const on = () => setNativeFull(!!document.fullscreenElement && document.fullscreenElement === frameRef.current)
    document.addEventListener('fullscreenchange', on)
    return () => document.removeEventListener('fullscreenchange', on)
  }, [])
  const toggleFull = () => {
    if (pseudoFull) return setPseudoFull(false)
    if (document.fullscreenElement) return void document.exitFullscreen().catch(() => {})
    const el = frameRef.current
    if (!el?.requestFullscreen) return setPseudoFull(true)
    el.requestFullscreen()
      .then(() => (screen.orientation as unknown as { lock?: (o: string) => Promise<void> })?.lock?.('landscape').catch(() => {}))
      .catch(() => setPseudoFull(true))
  }
  const [keysOpen, setKeysOpen] = useState(false)
  // Nghe - Viết chính tả: câu đang chép, các mảnh (đã xáo), mảnh đã chọn, kết quả, thống kê.
  const dictation = view.mode === 'dictation'
  const [dIdx, setDIdx] = useState(0)
  const [pieces, setPieces] = useState<Piece[]>([])
  const [picked, setPicked] = useState<number[]>([])
  const [dState, setDState] = useState<'idle' | 'wrong' | 'right'>('idle')
  const [mistakes, setMistakes] = useState(0)
  const [replays, setReplays] = useState(0)
  const [typed, setTyped] = useState('')
  const [reveal, setReveal] = useState(false)
  /** Phát một câu rồi tự dừng ở cuối câu. */
  const stopAt = useRef<number | null>(null)
  const playedIdx = useRef(-1)
  const [pasteOpen, setPasteOpen] = useState(false)
  const [editing, setEditing] = useState(false)
  const [markStart, setMarkStart] = useState<number | null>(null)
  const [translating, setTranslating] = useState<string | null>(null)
  const [chips, setChips] = useState<Record<string, WordChip[]>>({})
  const listRef = useRef<HTMLDivElement>(null)
  const lastT = useRef(0)
  const live = useRef({ segments, active, loopIdx, autoPause: view.autoPause })
  live.current = { segments, active, loopIdx, autoPause: view.autoPause }

  // Video đã có file bài (do script tạo): nạp các câu khi chưa có, hoặc khi file bài đã được làm lại (rev đổi).
  useEffect(() => {
    if (!lesson) return
    const info = presetInfo(lesson.videoId)
    if (!info?.count) return
    if (lesson.segments.length && (lesson.rev ?? 0) === (info.rev ?? 0)) return
    fetchPresetSegments(lesson.videoId).then((d) => {
      if (!d?.segments.length) return
      // Bản mới của file bài: giữ lại đánh dấu và điểm tự chấm của những câu không đổi.
      const old = new Map(lesson.segments.map((s) => [`${s.start}|${s.text}`, s]))
      const segs = d.segments.map((s) => {
        const o = old.get(`${s.start}|${s.text}`)
        return o ? { ...s, id: o.id, starred: o.starred, grade: o.grade } : s
      })
      patch(lesson.id, { segments: segs, title: d.title ?? lesson.title, channel: d.channel, rev: info.rev ?? 0 })
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lesson?.id, presetsLoaded])

  // Lấy tiêu đề thật của video (bài mới dán link chỉ có tên tạm).
  useEffect(() => {
    if (lesson && yt.title && lesson.title !== yt.title && (lesson.title === t('shadowing.new_title') || /^Video mẫu/.test(lesson.title)))
      patch(lesson.id, { title: yt.title })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [yt.title])

  // Chia từ + pinyin cho mọi câu (theo danh sách từ vựng HSK).
  const known = useMemo(() => new Set(dictionary.map((w) => w.hanzi).filter((h) => h.length > 1 && h.length <= 4)), [dictionary])
  useEffect(() => {
    let alive = true
    Promise.all(segments.map(async (s) => [s.id, await toWordChips(s.text, known)] as const)).then(
      (list) => alive && setChips(Object.fromEntries(list)),
    )
    return () => {
      alive = false
    }
  }, [segments, known])

  // Theo dõi thời gian phát: câu đang chạy, lặp câu, tự ngắt câu.
  useEffect(() => {
    if (!yt.ready) return
    yt.player.current?.setPlaybackRate(view.speed)
    const id = setInterval(() => {
      const p = yt.player.current
      if (!p) return
      const now = p.getCurrentTime()
      const { segments: segs, loopIdx: loop, autoPause } = live.current
      const isPlaying = p.getPlayerState() === 1
      setPlaying(isPlaying)
      if (isPlaying) setStarted(true)
      setMuted(p.isMuted())
      setQualityNow(p.getPlaybackQuality?.() ?? '')
      if (stopAt.current !== null && isPlaying && now >= stopAt.current - 0.05) {
        stopAt.current = null
        p.pauseVideo()
      }
      if (loop !== null && segs[loop] && isPlaying && now >= segs[loop].end - 0.05) {
        p.seekTo(segs[loop].start, true)
        lastT.current = segs[loop].start
        return
      }
      let idx = -1
      for (let i = 0; i < segs.length; i++) if (segs[i].start <= now + 0.05) idx = i
      if (autoPause && isPlaying && loop === null) {
        const cur = segs[live.current.active]
        if (cur && lastT.current < cur.end - 0.05 && now >= cur.end - 0.05) {
          p.pauseVideo()
          p.seekTo(cur.end, true)
        }
      }
      lastT.current = now
      setTime(now)
      setActive(idx)
    }, 100)
    return () => clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [yt.ready])

  useEffect(() => {
    yt.player.current?.setPlaybackRate(view.speed)
  }, [view.speed, yt.player])
  useEffect(() => {
    if (yt.ready) yt.player.current?.setVolume(view.volume)
  }, [view.volume, yt.ready, yt.player])
  useEffect(() => {
    // YouTube thường bỏ qua lệnh này, kích thước khung (scale) mới là thứ quyết định; gọi thêm cho chắc.
    if (yt.ready) yt.player.current?.setPlaybackQuality?.(view.quality === 'high' ? 'hd1080' : view.quality === 'low' ? 'small' : 'default')
  }, [view.quality, yt.ready, yt.player])

  // Cuộn bản chép theo câu đang chạy.
  const activeId = segments[active]?.id
  useEffect(() => {
    if (!activeId || editing) return
    listRef.current?.querySelector(`[data-seg="${activeId}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [activeId, editing])

  // ---- Điều khiển ----
  const p = () => yt.player.current
  const seekTo = (s: number, play = true) => {
    p()?.seekTo(s, true)
    lastT.current = s
    setTime(s)
    if (play) {
      p()?.playVideo()
      yt.expectPlay()
    }
  }
  const togglePlay = () => {
    if (playing) return p()?.pauseVideo()
    p()?.playVideo()
    yt.expectPlay()
  }
  const goSeg = (i: number) => {
    const s = segments[Math.max(0, Math.min(segments.length - 1, i))]
    if (!s) return
    if (loopIdx !== null) setLoopIdx(segments.indexOf(s))
    seekTo(s.start)
  }
  const prev = () => {
    const cur = segments[active]
    // Đã vào câu hơn 1,5 giây: về đầu câu này; nếu không thì về câu trước.
    goSeg(cur && time - cur.start > 1.5 ? active : active - 1)
  }
  const next = () => goSeg(active + 1)
  const toggleLoop = () => setLoopIdx((l) => (l !== null ? null : active >= 0 ? active : 0))
  const cycleSpeed = () => setV({ speed: SPEEDS[(SPEEDS.indexOf(view.speed as (typeof SPEEDS)[number]) + 1) % SPEEDS.length] })
  const toggleMute = () => {
    if (muted) p()?.unMute()
    else p()?.mute()
    setMuted(!muted)
  }

  // ---- Nghe - Viết chính tả ----
  const dSeg = segments[dIdx]
  const dChipsReady = !!(dSeg && chips[dSeg.id])
  useEffect(() => {
    if (!dictation || !dSeg) return
    setPieces(shuffle(splitPieces(dSeg.text, chips[dSeg.id])).map((text, i) => ({ id: i, text })))
    setPicked([])
    setDState('idle')
    setTyped('')
    setReveal(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dictation, dIdx, dSeg?.id, dSeg?.text, dChipsReady, view.dictTab])
  /** Gõ chính tả: nhận chữ Hán (so từng chữ) hoặc pinyin không dấu (so cả câu). */
  const checkTyped = () => {
    if (!dSeg || !typed.trim() || dState === 'right') return
    const ok = HAN.test(typed)
      ? norm(typed) === norm(dSeg.text)
      : plainPinyin(typed) === plainPinyin((chips[dSeg.id] ?? []).map((c) => c.pinyin).join(''))
    setDState(ok ? 'right' : 'wrong')
    if (!ok) setMistakes((m) => m + 1)
  }
  const playSentence = (i: number) => {
    const s = segments[i]
    if (!s) return
    if (playedIdx.current === i) setReplays((r) => r + 1)
    playedIdx.current = i
    setLoopIdx(null)
    stopAt.current = s.end
    seekTo(s.start)
  }
  const goDict = (i: number) => {
    const n = Math.max(0, Math.min(segments.length - 1, i))
    setDIdx(n)
    playSentence(n)
  }
  const dTogglePlay = () => {
    if (playing) {
      stopAt.current = null
      return p()?.pauseVideo()
    }
    playSentence(dIdx)
  }
  const pick = (id: number) => {
    if (!dSeg || dState === 'right' || picked.includes(id)) return
    const list = [...picked, id]
    setPicked(list)
    if (list.length < pieces.length) return setDState('idle')
    const ok = norm(list.map((k) => pieces.find((x) => x.id === k)?.text ?? '').join('')) === norm(dSeg.text)
    setDState(ok ? 'right' : 'wrong')
    if (!ok) setMistakes((m) => m + 1)
  }
  const unpick = (id: number) => {
    if (dState === 'right') return
    setPicked((l) => l.filter((k) => k !== id))
    setDState('idle')
  }
  const setMode = (m: View['mode']) => {
    if (m === view.mode) return
    setV({ mode: m })
    stopAt.current = null
    if (m === 'dictation') {
      setLoopIdx(null)
      setZoom(false)
      setDIdx(Math.max(0, active))
      setMistakes(0)
      setReplays(0)
      playedIdx.current = -1
      p()?.pauseVideo()
    }
  }

  // Phím tắt: Space phát/dừng, ←/→ câu trước/sau, R nghe lại câu, L lặp câu, H ẩn video, F toàn màn hình, Esc thoát.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement
      if (el.closest('input, textarea, select, [contenteditable]') || e.ctrlKey || e.metaKey || e.altKey) return
      const k = e.key.toLowerCase()
      if (e.key === ' ') {
        e.preventDefault()
        if (dictation) dTogglePlay()
        else togglePlay()
      } else if (e.key === 'ArrowLeft') {
        if (dictation) goDict(dIdx - 1)
        else prev()
      } else if (e.key === 'ArrowRight') {
        if (dictation) goDict(dIdx + 1)
        else next()
      } else if (k === 'r') {
        if (dictation) playSentence(dIdx)
        else goSeg(active)
      }
      else if (k === 'l' && !dictation) toggleLoop()
      else if (k === 'h') setV({ hideVideo: !view.hideVideo })
      else if (e.key === '?') setKeysOpen((o) => !o)
      else if (k === 'f') toggleFull()
      else if (e.key === 'Escape' && pseudoFull) setPseudoFull(false)
      else if (e.key === 'Escape' && zoom) setZoom(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const translateSeg = async (s: ShadowSegment) => {
    if (!lesson) return
    setTranslating(s.id)
    try {
      if (en) patchSegment(lesson.id, s.id, { meaningEn: await translate(s.text, 'zh', 'en') })
      else patchSegment(lesson.id, s.id, { meaning: await translate(s.text, 'zh', 'vi') })
    } catch {
      /* lỗi mạng / hết lượt dịch miễn phí: giữ nguyên */
    } finally {
      setTranslating(null)
    }
  }

  if (!lesson) return presetsLoaded ? <Navigate to="/shadowing" replace /> : null

  const now = () => p()?.getCurrentTime() ?? 0
  const endSegment = () => {
    if (markStart === null) return
    const end = Math.max(now(), markStart + 0.5)
    const list = [...segments, { id: newSegmentId(), start: markStart, end, text: '' }].sort((a, b) => a.start - b.start)
    patch(lesson.id, { segments: list })
    setMarkStart(end)
    setEditing(true)
  }
  const updateSeg = (segId: string, v: Partial<ShadowSegment>) =>
    patch(lesson.id, { segments: segments.map((s) => (s.id === segId ? { ...s, ...v } : s)) })

  const cur = segments[active]
  const duration = yt.duration || segments[segments.length - 1]?.end || 0
  const title = lessonTitle(lesson, lang)
  const channelName = lesson.channel ? channelLabel(lesson.channel, channels, lang) : ''
  // Khung YouTube được làm cao hơn khung nhìn rồi cắt bớt trên/dưới để giấu tên video, kênh, logo của YouTube.
  // Chất lượng: YouTube tự chọn theo kích thước khung, nên vẽ khung to/nhỏ hơn rồi thu/phóng về vừa chỗ.
  const scale = QUALITY_SCALE[view.quality] ?? 1
  const crop = 70 / scale
  const hidden = view.hideVideo && !isFull
  // Câu hiển thị ở phụ đề: chế độ chép chính tả theo câu đang chép và chỉ hiện nghĩa (không lộ chữ Hán).
  const subSeg = dictation ? dSeg : cur

  const pill = (on: boolean, onClick: () => void, Icon: typeof Eye, label: string) => (
    <button key={label} type="button" onClick={onClick} aria-pressed={on} className={clsx('btn px-3 py-1.5 text-xs', on && 'bg-sand')}>
      <Icon size={14} />
      {label}
    </button>
  )
  const square = (onClick: () => void, label: string, children: ReactNode, on?: boolean, big?: boolean) => (
    <button
      key={label}
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      aria-pressed={on}
      disabled={!yt.ready}
      className={clsx('btn p-0', big ? 'h-12 w-12' : 'h-10 w-10', on && 'bg-sand', big && 'btn-primary')}
    >
      {children}
    </button>
  )

  /** Một câu dạng chữ + pinyin trên từng từ. */
  const words = (s: ShadowSegment, size: 'card' | 'line' | 'sub' | 'full') => {
    const list = chips[s.id] ?? [{ text: s.text, pinyin: '' }]
    if (size === 'full')
      // Toàn màn hình: chữ co theo cạnh ngắn của màn hình, vừa đủ đọc mà không che nhiều hình.
      return (
        <span className="flex flex-wrap items-end justify-center gap-x-1.5 gap-y-0.5">
          {list.map((c, i) => (
            <span key={i} className="inline-flex flex-col items-center leading-tight">
              {view.showPinyin && <span className="text-[clamp(10px,1.7vmin,15px)] text-white/75">{c.pinyin || ' '}</span>}
              <span className="font-kai text-[clamp(17px,3.4vmin,32px)] font-bold text-white">{c.text}</span>
            </span>
          ))}
        </span>
      )
    return (
      <span
        className={clsx('flex flex-wrap items-end', size === 'card' ? 'gap-1.5' : 'gap-x-2 gap-y-1', size === 'sub' && 'justify-center')}
      >
        {list.map((c, i) => (
          <span
            key={i}
            className={clsx(
              'inline-flex flex-col items-center leading-tight',
              size === 'card' && 'rounded-lg border-2 border-line bg-card px-1.5 py-0.5',
            )}
          >
            {view.showPinyin && (
              <span className={clsx('text-ink-soft', size === 'sub' ? 'text-sm text-white/80' : 'text-[11px]')}>{c.pinyin || ' '}</span>
            )}
            <span
              className={clsx('font-kai font-bold', size === 'card' ? 'text-xl' : size === 'line' ? 'text-2xl' : 'text-3xl text-white')}
            >
              {c.text}
            </span>
          </span>
        ))}
      </span>
    )
  }

  const controls = (
    <div className="flex flex-wrap items-center gap-2">
      {square(prev, t('shadowing.prev'), <SkipBack size={18} />, false)}
      {square(toggleLoop, t('shadowing.loop_sentence'), <Repeat size={18} />, loopIdx !== null)}
      {square(
        togglePlay,
        playing ? t('shadowing.pause') : t('shadowing.play'),
        playing ? <Pause size={22} /> : <Play size={22} />,
        false,
        true,
      )}
      {square(next, t('shadowing.next'), <SkipForward size={18} />, false)}
      {square(
        () => setZoom((z) => !z),
        zoom ? t('shadowing.exit_zoom') : t('shadowing.zoom'),
        zoom ? <Minimize2 size={18} /> : <Maximize2 size={18} />,
        zoom,
      )}
      <span className="ml-auto flex flex-wrap gap-2">
        {pill(view.autoPause, () => setV({ autoPause: !view.autoPause }), Scissors, t('shadowing.auto_pause'))}
        {pill(view.showMeaning, () => setV({ showMeaning: !view.showMeaning }), Languages, t('shadowing.show_meaning'))}
        {pill(view.showPinyin, () => setV({ showPinyin: !view.showPinyin }), view.showPinyin ? Eye : EyeOff, 'Pinyin')}
        <button
          type="button"
          onClick={cycleSpeed}
          title={t('shadowing.speed')}
          className={clsx('btn px-3 py-1.5 text-xs', view.speed !== 1 && 'bg-sand')}
        >
          <Gauge size={14} />
          {view.speed}x
        </button>
        <span className="relative">
          <button
            type="button"
            onClick={() => setQualityOpen((o) => !o)}
            aria-expanded={qualityOpen}
            title={t('shadowing.quality')}
            className={clsx('btn px-3 py-1.5 text-xs', view.quality !== 'auto' && 'bg-sand')}
          >
            <Settings2 size={14} />
            {(started && QUALITY_LABEL[qualityNow]) || t('shadowing.quality')}
          </button>
          {qualityOpen && (
            <span className="box absolute bottom-full left-0 z-20 mb-2 flex w-56 flex-col p-1.5 sm:right-0 sm:left-auto">
              {QUALITIES.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => {
                    setV({ quality: q })
                    setQualityOpen(false)
                  }}
                  aria-pressed={view.quality === q}
                  className={clsx('rounded-lg px-3 py-2 text-left text-sm', view.quality === q ? 'bg-sand font-bold' : 'hover:bg-paper')}
                >
                  {t(`shadowing.quality_${q}`)}
                </button>
              ))}
              <span className="px-3 pt-1 pb-1.5 text-[11px] text-ink-soft">
                {t('shadowing.quality_now', { q: (started && QUALITY_LABEL[qualityNow]) || '…' })}
              </span>
            </span>
          )}
        </span>
      </span>
    </div>
  )

  const progress = (
    <div className="flex items-center gap-3">
      <input
        type="range"
        min={0}
        max={Math.max(1, duration)}
        step={0.1}
        value={Math.min(time, duration)}
        onChange={(e) => seekTo(Number(e.target.value), playing)}
        aria-label={t('shadowing.seek')}
        className="h-2 min-w-0 flex-1 accent-[var(--color-brick)]"
      />
      <span className="shrink-0 text-xs font-semibold text-ink-soft tabular-nums">
        {formatTime(time)} / {formatTime(duration)}
      </span>
      <button
        type="button"
        onClick={toggleMute}
        title={t('shadowing.volume')}
        aria-label={t('shadowing.volume')}
        className="btn h-9 w-9 shrink-0 p-0"
      >
        {muted || view.volume === 0 ? <VolumeX size={16} /> : <Volume2 size={16} />}
      </button>
      <input
        type="range"
        min={0}
        max={100}
        step={5}
        value={muted ? 0 : view.volume}
        onChange={(e) => {
          const v = Number(e.target.value)
          setV({ volume: v })
          if (muted && v > 0) {
            p()?.unMute()
            setMuted(false)
          }
        }}
        aria-label={t('shadowing.volume')}
        className="h-2 w-16 shrink-0 accent-[var(--color-brick)] sm:w-24"
      />
    </div>
  )

  return (
    <Page feature="shadowing" size="full" title={title} crumbs={[{ label: title }]} description={channelName}>
      <div className={clsx(zoom && 'fixed inset-0 z-[60] overflow-y-auto bg-paper')}>
        <div
          className={clsx(zoom ? 'mx-auto space-y-3 px-4 py-4' : 'grid gap-5 lg:grid-cols-[minmax(0,1.55fr)_minmax(22rem,1fr)]')}
          // Phóng to: video vừa khoảng 60% chiều cao màn hình để còn chỗ cho bản chép bên dưới.
          style={zoom ? { maxWidth: 'min(64rem, calc((65vh - 12rem) * 16 / 9 + 2rem))' } : undefined}
        >
          {/* Cột trái: video + điều khiển */}
          <div className="min-w-0 space-y-3">
            {zoom ? (
              <div className="border-l-4 border-brick pl-3">
                <p className="text-lg font-extrabold">{title}</p>
                {channelName && <p className="text-xs text-ink-soft">{channelName}</p>}
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <Link to="/shadowing" className="inline-flex items-center gap-1 text-sm font-semibold text-ink-soft hover:text-ink">
                  <ArrowLeft size={15} />
                  {t('shadowing.back')}
                </Link>
                <div role="tablist" className="inline-flex rounded-xl border-2 border-ink bg-card p-0.5">
                  {(['shadow', 'dictation'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      role="tab"
                      aria-selected={view.mode === m}
                      onClick={() => setMode(m)}
                      className={clsx(
                        'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors',
                        view.mode === m ? 'bg-ink text-white' : 'text-ink-soft hover:text-ink',
                      )}
                    >
                      {m === 'shadow' ? <Mic size={14} /> : <PenLine size={14} />}
                      {t(`shadowing.mode_${m}`)}
                    </button>
                  ))}
                </div>
                <span className="ml-auto flex gap-2">
                  {pill(
                    view.hideVideo,
                    () => setV({ hideVideo: !view.hideVideo }),
                    view.hideVideo ? Video : VideoOff,
                    view.hideVideo ? t('shadowing.show_video') : t('shadowing.hide_video'),
                  )}
                  {pill(false, () => setKeysOpen(true), Keyboard, t('shadowing.shortcuts'))}
                </span>
              </div>
            )}
            <div
              ref={frameRef}
              className={
                isFull ? 'fixed inset-0 z-[90] flex items-center justify-center overflow-hidden bg-black' : 'box relative overflow-hidden'
              }
            >
              <div
                className={clsx('relative w-full overflow-hidden bg-black', hidden ? 'h-16' : 'aspect-video')}
                style={isFull ? { width: 'min(100vw, calc(100dvh * 16 / 9))' } : undefined}
              >
                <div
                  ref={yt.hostRef}
                  className="absolute left-0"
                  style={
                    hidden
                      ? // Ẩn video: khung YouTube vẫn đủ lớn (để vẫn phát), chỉ bị che đi.
                        { top: 0, width: '100%', aspectRatio: '16 / 9' }
                      : {
                          top: -crop,
                          width: `${scale * 100}%`,
                          height: `calc((100% + ${crop * 2}px) * ${scale})`,
                          transform: `scale(${1 / scale})`,
                          transformOrigin: '0 0',
                        }
                  }
                />
                {/* Lớp che bắt bấm: chạm vào video để phát/dừng, không lộ giao diện YouTube khi rê chuột */}
                <button
                  type="button"
                  onClick={dictation ? dTogglePlay : togglePlay}
                  disabled={!yt.ready}
                  aria-label={playing ? t('shadowing.pause') : t('shadowing.play')}
                  className="group absolute inset-0 flex items-center justify-center"
                >
                  {hidden && (
                    <span className="absolute inset-0 flex items-center justify-center gap-2 bg-ink px-12 text-sm font-semibold text-white/85">
                      {playing ? <Pause size={18} /> : <Play size={18} />}
                      <VideoOff size={16} className="opacity-70" />
                      {t('shadowing.video_hidden')}
                    </span>
                  )}
                  {!hidden && !started && (
                    <img
                      src={`https://i.ytimg.com/vi/${lesson.videoId}/hqdefault.jpg`}
                      alt=""
                      className="absolute inset-0 h-full w-full object-cover"
                    />
                  )}
                  {!playing && !hidden && (
                    <span className="sticker relative bg-card p-4 transition-transform group-hover:scale-110">
                      <Play size={28} />
                    </span>
                  )}
                </button>
              </div>
              {/* Nút toàn màn hình (ngoài) / cụm điều khiển nhỏ (trong toàn màn hình) */}
              {isFull ? (
                <div className="absolute top-3 right-3 flex gap-2 opacity-70 transition-opacity hover:opacity-100">
                  {[
                    { label: t('shadowing.prev'), on: dictation ? () => goDict(dIdx - 1) : prev, icon: <SkipBack size={18} /> },
                    {
                      label: playing ? t('shadowing.pause') : t('shadowing.play'),
                      on: dictation ? dTogglePlay : togglePlay,
                      icon: playing ? <Pause size={18} /> : <Play size={18} />,
                    },
                    { label: t('shadowing.next'), on: dictation ? () => goDict(dIdx + 1) : next, icon: <SkipForward size={18} /> },
                    { label: t('shadowing.exit_fullscreen'), on: toggleFull, icon: <Minimize size={18} /> },
                  ].map((b) => (
                    <button
                      key={b.label}
                      type="button"
                      onClick={b.on}
                      title={b.label}
                      aria-label={b.label}
                      className="flex h-10 w-10 items-center justify-center rounded-full bg-black/55 text-white hover:bg-black/75"
                    >
                      {b.icon}
                    </button>
                  ))}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={toggleFull}
                  title={t('shadowing.fullscreen')}
                  aria-label={t('shadowing.fullscreen')}
                  className="absolute right-2 bottom-2 flex h-9 w-9 items-center justify-center rounded-lg bg-black/55 text-white hover:bg-black/75"
                >
                  <Maximize size={18} />
                </button>
              )}
              {/* Phụ đề toàn màn hình: hộp nhỏ ở đáy, cỡ chữ theo màn hình */}
              {isFull && subSeg && (dictation ? !!segMeaning(subSeg, lang) : true) && (
                <div className="pointer-events-none absolute inset-x-0 bottom-[3%] flex justify-center px-3">
                  <div className="max-w-[92%] rounded-xl bg-black/55 px-4 py-1.5 text-center">
                    {!dictation && words(subSeg, 'full')}
                    {(dictation || view.showMeaning) && segMeaning(subSeg, lang) && (
                      <p className="mt-0.5 text-[clamp(12px,2.3vmin,20px)] leading-snug font-semibold text-white/95">
                        {segMeaning(subSeg, lang)}
                      </p>
                    )}
                  </div>
                </div>
              )}
              {/* Phụ đề đè lên video khi phóng to */}
              {zoom && !isFull && cur && (view.showMeaning || view.showPinyin) && (
                <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/55 to-transparent px-6 pt-10 pb-5 text-center">
                  {words(cur, 'sub')}
                  {view.showMeaning && segMeaning(cur, lang) && (
                    <p className="mt-2 text-lg font-bold text-white drop-shadow">{segMeaning(cur, lang)}</p>
                  )}
                </div>
              )}
            </div>
            {/* Thanh phụ đề dưới video: luyện nói hiện chữ Hán + nghĩa; chép chính tả chỉ hiện nghĩa */}
            {!zoom && !isFull && segments.length > 0 && (
              <div className="-mt-1 flex min-h-12 flex-col items-center justify-center rounded-xl bg-ink px-4 py-2 text-center text-white">
                {subSeg ? (
                  <>
                    {!dictation && <p className="font-kai text-xl leading-snug font-bold">{subSeg.text}</p>}
                    {(dictation || view.showMeaning) && segMeaning(subSeg, lang) && (
                      <p className={clsx('leading-snug', dictation ? 'text-base font-semibold' : 'mt-0.5 text-sm text-white/80')}>
                        {segMeaning(subSeg, lang)}
                      </p>
                    )}
                  </>
                ) : (
                  <p className="text-sm text-white/60">…</p>
                )}
              </div>
            )}
            {yt.problem !== null && lesson.videoId && (
              <div className="box border-l-4 border-brick px-3 py-2 text-sm">
                <p className="font-semibold">
                  {yt.problem === 101 || yt.problem === 150 || yt.problem === 152
                    ? t('shadowing.yt_no_embed')
                    : t('shadowing.yt_blocked')}
                </p>
                <a
                  href={`https://www.youtube.com/watch?v=${lesson.videoId}`}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1 inline-block font-semibold text-brick underline"
                >
                  {t('shadowing.yt_open')}
                </a>
              </div>
            )}
            {progress}
            {!dictation && controls}
            {/* Khung câu hiện tại: câu đang nói (có pinyin, nghĩa) và câu kế tiếp mờ hơn */}
            {!dictation && !zoom && segments.length > 0 && (
              <div className="box p-4">
                <p className="text-[11px] font-extrabold tracking-wide text-ink-muted uppercase">{t('shadowing.now_label')}</p>
                {cur ? (
                  <div className="mt-2 rounded-2xl border-2 border-ink bg-brick-soft/50 px-4 py-3">
                    {words(cur, 'line')}
                    {view.showMeaning && segMeaning(cur, lang) && <p className="mt-1.5 text-sm text-ink-soft">{segMeaning(cur, lang)}</p>}
                  </div>
                ) : (
                  <p className="mt-2 text-sm text-ink-soft">{t('shadowing.now_empty')}</p>
                )}
                {segments[active + 1] && (
                  <button
                    type="button"
                    onClick={() => goSeg(active + 1)}
                    className="mt-3 block w-full rounded-2xl px-4 py-2 text-left opacity-55 transition-opacity hover:opacity-90"
                  >
                    <p className="text-[11px] font-extrabold tracking-wide text-ink-muted uppercase">{t('shadowing.next_label')}</p>
                    <p className="mt-1 font-kai text-lg font-bold">{segments[active + 1].text}</p>
                  </button>
                )}
              </div>
            )}
            {!zoom && !dictation && <p className="text-xs text-ink-muted">{t('shadowing.keys_hint')}</p>}
          </div>

          {dictation ? (
            /* Nghe - Viết chính tả: nghe từng câu rồi chạm các mảnh để ghép lại */
            <aside className={clsx('box flex flex-col gap-4 p-4 lg:sticky lg:top-24 lg:self-start', isFull && 'invisible')}>
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-extrabold uppercase">{t('shadowing.dict_title')}</p>
                {segments.length > 0 && (
                  <span className="tag bg-paper px-2 text-[11px]">
                    {t('shadowing.dict_progress', { n: dIdx + 1, total: segments.length })}
                  </span>
                )}
              </div>
              {segments.length === 0 || !dSeg ? (
                <p className="text-sm text-ink-soft">{t('shadowing.dict_empty')}</p>
              ) : (
                <>
                  <div className="flex items-center justify-center gap-2">
                    {square(() => goDict(dIdx - 1), t('shadowing.dict_prev'), <SkipBack size={18} />)}
                    {square(() => playSentence(dIdx), t('shadowing.dict_replay'), <RotateCcw size={18} />)}
                    {square(
                      dTogglePlay,
                      playing ? t('shadowing.pause') : t('shadowing.play'),
                      playing ? <Pause size={22} /> : <Play size={22} />,
                      false,
                      true,
                    )}
                    {square(() => goDict(dIdx + 1), t('shadowing.dict_next_sent'), <SkipForward size={18} />)}
                    <button
                      type="button"
                      onClick={cycleSpeed}
                      title={t('shadowing.speed')}
                      className={clsx('btn h-10 px-3 text-xs', view.speed !== 1 && 'bg-sand')}
                    >
                      {view.speed}x
                    </button>
                  </div>
                  <div role="tablist" className="grid grid-cols-2 rounded-xl border-2 border-ink bg-paper p-0.5">
                    {(['type', 'pieces'] as const).map((tb) => (
                      <button
                        key={tb}
                        type="button"
                        role="tab"
                        aria-selected={view.dictTab === tb}
                        onClick={() => setV({ dictTab: tb })}
                        className={clsx(
                          'rounded-lg py-1.5 text-xs font-bold transition-colors',
                          view.dictTab === tb ? 'bg-ink text-white' : 'text-ink-soft hover:text-ink',
                        )}
                      >
                        {t(`shadowing.dict_tab_${tb}`)}
                      </button>
                    ))}
                  </div>
                  {view.dictTab === 'type' ? (
                    <>
                      <p className="text-[11px] font-extrabold tracking-wide text-ink-muted uppercase">{t('shadowing.dict_type_hint')}</p>
                      <form
                        className="flex gap-2"
                        onSubmit={(e) => {
                          e.preventDefault()
                          checkTyped()
                        }}
                      >
                        <input
                          value={typed}
                          onChange={(e) => {
                            setTyped(e.target.value)
                            if (dState === 'wrong') setDState('idle')
                          }}
                          readOnly={dState === 'right'}
                          placeholder={t('shadowing.dict_type_ph')}
                          lang="zh"
                          autoComplete="off"
                          className={clsx(
                            'field min-w-0 flex-1 py-2 font-kai text-lg',
                            dState === 'right' && 'bg-sage/60',
                            dState === 'wrong' && 'border-brick bg-brick-soft/50',
                          )}
                        />
                        <button type="submit" disabled={!typed.trim() || dState === 'right'} className="btn btn-accent shrink-0 px-4 text-sm">
                          {t('shadowing.dict_check')}
                        </button>
                      </form>
                      {dState === 'wrong' && HAN.test(typed) && (
                        // So từng chữ: chữ đúng vị trí màu thường, sai màu đỏ, thiếu thì gạch dưới.
                        <p className="-mt-2 font-kai text-xl tracking-wide">
                          {[...norm(dSeg.text)].map((ch, i) => {
                            const got = [...norm(typed)][i]
                            return (
                              <span key={i} className={clsx(got === ch ? 'text-ink' : got ? 'text-brick line-through' : 'text-ink-muted')}>
                                {got ?? '＿'}
                              </span>
                            )
                          })}
                        </p>
                      )}
                      {dState === 'wrong' && <p className="-mt-2 text-sm font-semibold text-brick">{t('shadowing.dict_type_wrong')}</p>}
                      {dState !== 'right' && (
                        <button
                          type="button"
                          onClick={() => setReveal((r) => !r)}
                          className="-mt-2 self-start text-xs font-semibold text-ink-soft underline-offset-2 hover:underline"
                        >
                          {t('shadowing.dict_reveal')}
                        </button>
                      )}
                      {reveal && dState !== 'right' && <div className="-mt-2 rounded-2xl bg-paper p-3">{words(dSeg, 'card')}</div>}
                    </>
                  ) : (
                  <>
                  <p className="text-[11px] font-extrabold tracking-wide text-ink-muted uppercase">{t('shadowing.dict_hint')}</p>
                  <div
                    className={clsx(
                      'flex min-h-24 flex-wrap content-start gap-2 rounded-2xl border-2 border-dashed p-3 transition-colors',
                      dState === 'right' ? 'border-ink bg-sage/60' : dState === 'wrong' ? 'border-brick bg-brick-soft/50' : 'border-line',
                    )}
                  >
                    {picked.length === 0 && <span className="m-auto text-sm text-ink-muted">{t('shadowing.dict_answer_ph')}</span>}
                    {picked.map((id) => {
                      const pc = pieces.find((x) => x.id === id)
                      return (
                        pc && (
                          <button
                            key={id}
                            type="button"
                            onClick={() => unpick(id)}
                            className="rounded-xl border-2 border-ink bg-card px-3 py-1.5 font-kai text-lg font-bold shadow-block-sm"
                          >
                            {pc.text}
                          </button>
                        )
                      )
                    })}
                  </div>
                  {dState === 'wrong' && <p className="-mt-2 text-sm font-semibold text-brick">{t('shadowing.dict_wrong')}</p>}
                  {pieces.some((pc) => !picked.includes(pc.id)) && (
                    <div className="flex flex-wrap justify-center gap-2">
                      {pieces
                        .filter((pc) => !picked.includes(pc.id))
                        .map((pc) => (
                          <button key={pc.id} type="button" onClick={() => pick(pc.id)} className="btn px-3 py-1.5 font-kai text-lg">
                            {pc.text}
                          </button>
                        ))}
                    </div>
                  )}
                  </>
                  )}
                  {dState === 'right' && (
                    <div className="-mt-1 rounded-2xl bg-sand/50 p-3">
                      <p className="mb-2 flex items-center gap-1.5 text-sm font-extrabold">
                        <CircleCheck size={16} className="text-brick" />
                        {t('shadowing.dict_right')}
                      </p>
                      {words(dSeg, 'card')}
                      {segMeaning(dSeg, lang) && <p className="mt-2 text-sm text-ink-soft italic">{segMeaning(dSeg, lang)}</p>}
                    </div>
                  )}
                  {dState === 'right' && dIdx >= segments.length - 1 ? (
                    <p className="rounded-2xl bg-sage/60 px-3 py-2 text-center text-sm font-bold">{t('shadowing.dict_done')}</p>
                  ) : (
                    <button
                      type="button"
                      onClick={() => goDict(dIdx + 1)}
                      disabled={dIdx >= segments.length - 1 || !yt.ready}
                      className={clsx('btn w-full justify-center py-2.5 text-sm font-extrabold uppercase', dState === 'right' && 'btn-primary')}
                    >
                      {t('shadowing.dict_next')}
                      <SkipForward size={16} />
                    </button>
                  )}
                  <div className="grid grid-cols-2 gap-3">
                    {[
                      { label: t('shadowing.dict_mistakes'), value: mistakes },
                      { label: t('shadowing.dict_replays'), value: replays },
                    ].map((st) => (
                      <div key={st.label} className="rounded-2xl border-2 border-line px-3 py-2 text-center">
                        <p className="text-2xl font-extrabold tabular-nums">{st.value}</p>
                        <p className="text-[11px] font-bold text-ink-muted uppercase">{st.label}</p>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </aside>
          ) : (
          /* Bản chép */
          <aside
            className={clsx(
              'box flex flex-col overflow-hidden',
              zoom ? 'max-h-[34vh] min-h-40' : 'max-h-[calc(100vh-7rem)] min-h-96 lg:sticky lg:top-24',
              isFull && 'invisible', // không đè lên khung video toàn màn hình
            )}
          >
            <div className="flex flex-wrap items-center gap-1.5 border-b-2 border-ink bg-sand/60 px-3 py-2.5">
              <p className="mr-auto text-sm font-extrabold uppercase">
                {t('shadowing.transcript')} <span className="font-semibold text-ink-muted normal-case">({segments.length})</span>
              </p>
              {pill(view.showPinyin, () => setV({ showPinyin: !view.showPinyin }), Eye, 'Pinyin')}
              {pill(view.showMeaning, () => setV({ showMeaning: !view.showMeaning }), Languages, t('shadowing.show_meaning'))}
            </div>
            {editing && !zoom && (
              <div className="flex flex-wrap items-center gap-2 border-b-2 border-line px-3 py-2 text-xs">
                <MarkButtons markStart={markStart} onStart={() => setMarkStart(now())} onEnd={endSegment} ready={yt.ready} small />
              </div>
            )}

            <div ref={listRef} className={clsx('min-h-0 flex-1 overflow-y-auto [scrollbar-width:thin]', zoom ? 'p-2' : 'space-y-2.5 p-3')}>
              {segments.length === 0 && (
                <div className="p-4 text-center">
                  <p className="font-bold">{t('shadowing.no_segments_title')}</p>
                  <p className="mt-1 text-sm text-ink-soft">{t('shadowing.no_segments_hint')}</p>
                  <div className="mt-3 flex flex-wrap justify-center gap-2">
                    <button type="button" onClick={() => setPasteOpen(true)} className="btn btn-accent px-4 py-2 text-sm">
                      <ClipboardPaste size={15} />
                      {t('shadowing.paste_transcript')}
                    </button>
                    <MarkButtons markStart={markStart} onStart={() => setMarkStart(now())} onEnd={endSegment} ready={yt.ready} />
                  </div>
                </div>
              )}
              {segments.map((s, i) =>
                editing && !zoom ? (
                  <div
                    key={s.id}
                    data-seg={s.id}
                    className={clsx('space-y-1.5 rounded-2xl border-2 p-2.5', i === active ? 'border-ink bg-brick-soft/50' : 'border-line')}
                  >
                    <div className="flex items-center gap-1.5 text-xs">
                      <span className="font-bold text-ink-muted">#{i + 1}</span>
                      <TimeInput value={s.start} onChange={(v) => updateSeg(s.id, { start: v })} />
                      –
                      <TimeInput value={s.end} onChange={(v) => updateSeg(s.id, { end: v })} />
                      <button type="button" onClick={() => goSeg(i)} className="btn ml-auto h-7 w-7 p-0" aria-label={t('shadowing.play')}>
                        <Play size={12} />
                      </button>
                      <button
                        type="button"
                        onClick={() => patch(lesson.id, { segments: segments.filter((x) => x.id !== s.id) })}
                        className="btn h-7 w-7 p-0 text-brick hover:bg-coral"
                        aria-label={t('notebook.delete')}
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                    <input
                      value={s.text}
                      onChange={(e) => updateSeg(s.id, { text: e.target.value })}
                      placeholder={t('shadowing.ph_text')}
                      className="field py-1 font-kai text-base"
                    />
                    <input
                      value={(en ? s.meaningEn : s.meaning) ?? ''}
                      onChange={(e) => updateSeg(s.id, en ? { meaningEn: e.target.value } : { meaning: e.target.value })}
                      placeholder={t('shadowing.ph_meaning')}
                      className="field py-1 text-xs"
                    />
                  </div>
                ) : zoom ? (
                  <button
                    key={s.id}
                    type="button"
                    data-seg={s.id}
                    onClick={() => goSeg(i)}
                    className={clsx('block w-full rounded-xl px-3 py-1.5 text-left', i === active ? 'bg-sand' : 'hover:bg-paper')}
                  >
                    {words(s, 'line')}
                  </button>
                ) : (
                  <div
                    key={s.id}
                    data-seg={s.id}
                    onClick={() => goSeg(i)}
                    className={clsx(
                      'cursor-pointer rounded-2xl border-2 p-3 transition-colors',
                      i === active ? 'border-ink bg-brick-soft/50 shadow-block-sm' : 'border-line hover:border-ink',
                    )}
                  >
                    <div className="mb-2 flex items-center justify-between">
                      <span className="tag bg-paper px-2 text-[11px]">#{i + 1}</span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          patchSegment(lesson.id, s.id, { starred: !s.starred })
                        }}
                        aria-pressed={!!s.starred}
                        title={t('shadowing.star')}
                        aria-label={t('shadowing.star')}
                        className={clsx('btn h-8 w-8 p-0', s.starred && 'bg-apricot')}
                      >
                        {s.starred ? <Flag size={14} className="fill-current" /> : <Flag size={14} />}
                      </button>
                    </div>
                    {words(s, 'card')}
                    {view.showMeaning &&
                      ((en ? s.meaningEn : s.meaning) ? (
                        <p className="mt-2 text-sm text-ink-soft italic">{en ? s.meaningEn : s.meaning}</p>
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            translateSeg(s)
                          }}
                          disabled={translating === s.id || !s.text}
                          className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-ink-soft hover:underline"
                        >
                          <Languages size={12} />
                          {translating === s.id ? t('common.loading') : t('shadowing.translate')}
                        </button>
                      ))}
                  </div>
                ),
              )}
            </div>
          </aside>
          )}
        </div>
      </div>

      {keysOpen && (
        <Modal onClose={() => setKeysOpen(false)} title={t('shadowing.shortcuts')}>
          <ul className="divide-y-2 divide-line">
            {[
              ['Space', t('shadowing.key_play')],
              ['←', t('shadowing.key_prev')],
              ['→', t('shadowing.key_next')],
              ['R', t('shadowing.key_replay')],
              ['L', t('shadowing.key_loop')],
              ['H', t('shadowing.key_hide')],
              ['F', t('shadowing.key_full')],
              ['Esc', t('shadowing.key_esc')],
              ['?', t('shadowing.shortcuts')],
            ].map(([k, label]) => (
              <li key={k} className="flex items-center gap-3 py-2 text-sm">
                <kbd className="min-w-14 rounded-lg border-2 border-ink bg-card px-2 py-0.5 text-center font-mono text-xs font-bold shadow-block-sm">
                  {k}
                </kbd>
                {label}
              </li>
            ))}
          </ul>
        </Modal>
      )}

      {pasteOpen && (
        <PasteTranscript
          hasExisting={segments.length > 0}
          duration={yt.duration}
          onClose={() => setPasteOpen(false)}
          onSave={(list) => {
            patch(lesson.id, { segments: list })
            setPasteOpen(false)
          }}
        />
      )}
    </Page>
  )
}

function MarkButtons({
  markStart,
  onStart,
  onEnd,
  ready,
  small,
}: {
  markStart: number | null
  onStart: () => void
  onEnd: () => void
  ready: boolean
  small?: boolean
}) {
  const { t } = useTranslation()
  const cls = small ? 'btn px-2.5 py-1 text-xs' : 'btn px-4 py-2 text-sm'
  return (
    <>
      <button type="button" onClick={onStart} disabled={!ready} className={cls}>
        <Flag size={small ? 12 : 15} />
        {t('shadowing.mark_start')}
        {markStart !== null && <span className="text-ink-muted">({formatTime(markStart)})</span>}
      </button>
      <button type="button" onClick={onEnd} disabled={!ready || markStart === null} className={cls}>
        <FlagOff size={small ? 12 : 15} />
        {t('shadowing.mark_end')}
      </button>
      {small && <span className="w-full text-ink-muted">{t('shadowing.mark_hint')}</span>}
    </>
  )
}

/** Ô sửa giờ dạng "m:ss.s". */
function TimeInput({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const fmt = (v: number) => `${Math.floor(v / 60)}:${(v % 60).toFixed(1).padStart(4, '0')}`
  const [text, setText] = useState(fmt(value))
  useEffect(() => setText(fmt(value)), [value])
  return (
    <input
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={() => {
        const m = text.match(/^(\d+):(\d+(?:\.\d+)?)$/)
        if (m) onChange(Number(m[1]) * 60 + Number(m[2]))
        else setText(fmt(value))
      }}
      className="field w-20 px-2 py-0.5 text-center text-xs tabular-nums"
    />
  )
}

function PasteTranscript({
  hasExisting,
  duration,
  onClose,
  onSave,
}: {
  hasExisting: boolean
  duration: number
  onClose: () => void
  onSave: (list: ShadowSegment[]) => void
}) {
  const { t } = useTranslation()
  const [raw, setRaw] = useState('')
  const parsed = useMemo(() => parseTranscript(raw, duration || undefined), [raw, duration])
  return (
    <Modal onClose={onClose} title={t('shadowing.paste_transcript')}>
      <ol className="list-decimal space-y-0.5 pl-5 text-sm text-ink-soft">
        <li>{t('shadowing.paste_step1')}</li>
        <li>{t('shadowing.paste_step2')}</li>
        <li>{t('shadowing.paste_step3')}</li>
      </ol>
      <textarea
        value={raw}
        onChange={(e) => setRaw(e.target.value)}
        placeholder={'0:01\n大家好，欢迎来到我的频道。\n0:04\n今天我们学习……'}
        className="field mt-3 h-56 resize-none font-mono text-xs"
        autoFocus
      />
      <p className="mt-2 text-sm">{raw.trim() ? t('shadowing.parsed', { count: parsed.length }) : ''}</p>
      {parsed.length > 0 && (
        <ul className="mt-1 max-h-28 overflow-y-auto rounded-xl border-2 border-line text-xs">
          {parsed.slice(0, 5).map((s) => (
            <li key={s.id} className="flex gap-2 px-2 py-1">
              <span className="text-ink-muted tabular-nums">{formatTime(s.start)}</span>
              <span className="font-kai">{s.text}</span>
            </li>
          ))}
          {parsed.length > 5 && <li className="px-2 py-1 text-ink-muted">…</li>}
        </ul>
      )}
      {hasExisting && <p className="mt-2 text-xs text-brick">{t('shadowing.replace_warning')}</p>}
      <div className="mt-4 flex justify-end gap-2">
        <button type="button" onClick={onClose} className="btn px-4">
          {t('common.cancel')}
        </button>
        <button type="button" onClick={() => onSave(parsed)} disabled={!parsed.length} className="btn btn-accent px-4">
          {t('shadowing.create_sentences', { count: parsed.length })}
        </button>
      </div>
    </Modal>
  )
}
