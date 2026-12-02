/**
 * Âm thanh riêng cho mục Trò chơi, tổng hợp bằng Web Audio (không dùng tệp âm thanh).
 * Dùng chung công tắc âm báo của cả app (localStorage 'sfx_on', bật/tắt ở màn cài đặt) — tắt là im hết.
 * Mỗi âm ghép từ vài nốt ngắn (oscillator) và/hoặc tiếng xào xạc (nhiễu trắng qua bộ lọc).
 */
import { sfxEnabled } from '../lib/sfx'

let ctx: AudioContext | null = null
let noise: AudioBuffer | null = null

function ac(): AudioContext | null {
  if (!sfxEnabled() || typeof window === 'undefined') return null
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AC) return null
  ctx ??= new AC()
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

/** Một nốt: tần số (có thể trượt tới `to`), bắt đầu sau `at` giây, dài `dur` giây. */
function note(c: AudioContext, freq: number, at: number, dur: number, vol: number, type: OscillatorType = 'sine', to?: number) {
  const t = c.currentTime + at
  const osc = c.createOscillator()
  const g = c.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, t)
  if (to) osc.frequency.exponentialRampToValueAtTime(to, t + dur)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  osc.connect(g).connect(c.destination)
  osc.start(t)
  osc.stop(t + dur + 0.03)
}

/** Tiếng xào xạc (giấy, gió): nhiễu trắng qua bộ lọc, tần số lọc trượt từ f1 tới f2. */
function swish(c: AudioContext, at: number, dur: number, vol: number, f1: number, f2: number, q = 1.2) {
  if (!noise) {
    noise = c.createBuffer(1, c.sampleRate * 0.6, c.sampleRate)
    const d = noise.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  }
  const t = c.currentTime + at
  const src = c.createBufferSource()
  src.buffer = noise
  const f = c.createBiquadFilter()
  f.type = 'bandpass'
  f.Q.value = q
  f.frequency.setValueAtTime(f1, t)
  f.frequency.exponentialRampToValueAtTime(f2, t + dur)
  const g = c.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.25)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  src.connect(f).connect(g).connect(c.destination)
  src.start(t)
  src.stop(t + dur + 0.02)
}

let splat: HTMLAudioElement | null = null
/** Tệp tiếng "bẹp" (nạp một lần, dùng lại). */
function splatAudio(): HTMLAudioElement | null {
  if (typeof Audio === 'undefined') return null
  if (!splat) {
    splat = new Audio('/sounds/splat.mp3')
    splat.preload = 'auto'
    splat.volume = 0.9
  }
  return splat
}

/** Tiếng "bẹp" tổng hợp, dự phòng khi không phát được tệp: cú đập trầm + tiếng chát + tiếng bẹt ướt. */
function squashSynth() {
  const c = ac()
  if (!c) return
  note(c, 160, 0, 0.12, 0.22, 'sine', 55)
  swish(c, 0, 0.05, 0.22, 2500, 1200, 0.7)
  swish(c, 0.03, 0.16, 0.16, 900, 180, 3)
  swish(c, 0.07, 0.1, 0.06, 1600, 500, 6)
}

/** Nạp sẵn các tệp âm thanh (gọi khi mở trò) để lần phát đầu không bị trễ. */
export const preloadGameSounds = () => void splatAudio()?.load()

export const gameSfx = {
  /** Chia bài: chuỗi tiếng "tạch" nhẹ, mỗi thẻ một tiếng. */
  deal(cards = 12, gap = 0.055) {
    const c = ac()
    if (!c) return
    for (let i = 0; i < Math.min(cards, 24); i++) {
      swish(c, i * gap, 0.06, 0.1, 2600, 1800, 2)
      note(c, 520 + (i % 4) * 40, i * gap, 0.04, 0.03, 'triangle')
    }
  },
  /** Đặt thẻ xuống cột: tiếng "cộp" gỗ ngắn. */
  place() {
    const c = ac()
    if (!c) return
    note(c, 220, 0, 0.09, 0.16, 'triangle', 140)
    swish(c, 0, 0.07, 0.07, 1800, 900, 1.5)
  },
  /** Lật thẻ: tiếng phẩy giấy đi lên. */
  flip() {
    const c = ac()
    if (!c) return
    swish(c, 0, 0.14, 0.12, 900, 3200, 1.8)
  },
  /** Rút bài từ chồng: tiếng trượt giấy. */
  draw() {
    const c = ac()
    if (!c) return
    swish(c, 0, 0.18, 0.14, 3000, 1200, 1.4)
    note(c, 660, 0.08, 0.05, 0.03, 'triangle')
  },
  /** Xếp lại chồng bài: tiếng xào bài dài. */
  shuffle() {
    const c = ac()
    if (!c) return
    for (let i = 0; i < 6; i++) swish(c, i * 0.05, 0.08, 0.09, 2400, 1500, 2)
  },
  /** Thẻ lên ô đích: "ting" trong. */
  slot() {
    const c = ac()
    if (!c) return
    note(c, 784, 0, 0.16, 0.14) // G5
    note(c, 1175, 0.06, 0.22, 0.1) // D6
  },
  /** Hoàn thành một nhóm: hợp âm rải đi lên lấp lánh. */
  groupDone() {
    const c = ac()
    if (!c) return
    ;[523.3, 659.3, 784, 1046.5, 1318.5].forEach((f, i) => note(c, f, i * 0.07, 0.35, 0.12, i % 2 ? 'triangle' : 'sine'))
    swish(c, 0.3, 0.35, 0.05, 5000, 8000, 3)
  },
  /** Thắng ván: kèn vui ngắn. */
  win() {
    const c = ac()
    if (!c) return
    const seq: [number, number, number][] = [
      [523.3, 0, 0.14],
      [659.3, 0.13, 0.14],
      [784, 0.26, 0.14],
      [1046.5, 0.39, 0.45],
    ]
    seq.forEach(([f, at, d]) => {
      note(c, f, at, d, 0.13, 'triangle')
      note(c, f * 2, at, d, 0.04, 'sine')
    })
    ;[1318.5, 1568, 2093].forEach((f, i) => note(c, f, 0.55 + i * 0.08, 0.3, 0.06))
  },
  /** Thua / hết lượt: hai nốt đi xuống buồn. */
  lose() {
    const c = ac()
    if (!c) return
    note(c, 392, 0, 0.28, 0.12, 'triangle', 370)
    note(c, 311.1, 0.26, 0.5, 0.12, 'triangle', 262)
  },
  /** Nổ / bắt trúng: tiếng "bụp" có độ vang. */
  pop() {
    const c = ac()
    if (!c) return
    note(c, 600, 0, 0.12, 0.16, 'sine', 180)
    swish(c, 0, 0.12, 0.12, 4000, 600, 0.8)
  },
  /**
   * Đập bẹp con bọ: phát tệp tiếng "bẹp" người dùng gửi (public/sounds/splat.mp3); dự phòng bằng âm tổng hợp.
   */
  squash() {
    if (!sfxEnabled()) return
    // Dùng tệp âm thanh người dùng cung cấp (public/sounds/splat.mp3); không phát được thì dùng âm tổng hợp.
    const a = splatAudio()
    if (a) {
      a.currentTime = 0
      a.play().catch(() => squashSynth())
      return
    }
    squashSynth()
  },
  /** Bắn tên: tiếng vút. */
  whoosh() {
    const c = ac()
    if (!c) return
    swish(c, 0, 0.2, 0.12, 600, 4000, 1)
  },
  /** Gợi ý: tiếng "bíp" nhẹ hai nốt. */
  hint() {
    const c = ac()
    if (!c) return
    note(c, 988, 0, 0.08, 0.07)
    note(c, 1319, 0.08, 0.12, 0.06)
  },
  /** Hoàn tác: tiếng trượt đi xuống. */
  undo() {
    const c = ac()
    if (!c) return
    swish(c, 0, 0.16, 0.1, 3000, 700, 1.4)
  },
  /** Chọn / cầm thẻ: tiếng "tích" nhỏ. */
  pick() {
    const c = ac()
    if (!c) return
    note(c, 1200, 0, 0.04, 0.05, 'triangle')
  },
}
