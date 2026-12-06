import { getMandarinVoice } from '../hooks/useSpeech'

const supported = typeof window !== 'undefined' && 'speechSynthesis' in window
export const speechSupported = supported

/** Tốc độ đọc gốc (giọng máy hơi nhanh với người mới), nhân với lựa chọn 0.75× / 1× / 1.25×. */
const BASE_RATE = 0.85

let current: SpeechSynthesisUtterance | null = null

/**
 * Đọc một câu tiếng Trung. onChar nhận vị trí chữ đang đọc (nếu trình duyệt hỗ trợ sự kiện boundary),
 * onEnd gọi khi đọc xong hoặc bị dừng. Trả về hàm dừng.
 */
export function speakLine(text: string, opts: { speed?: number; onChar?: (i: number) => void; onEnd?: () => void } = {}) {
  if (!supported || !text.trim()) {
    opts.onEnd?.()
    return () => {}
  }
  if (speechSynthesis.speaking || speechSynthesis.pending) speechSynthesis.cancel()
  if (speechSynthesis.paused) speechSynthesis.resume()
  const u = new SpeechSynthesisUtterance(text)
  const voice = getMandarinVoice()
  if (voice) {
    u.voice = voice
    u.lang = voice.lang
  } else u.lang = 'zh-CN'
  u.rate = BASE_RATE * (opts.speed ?? 1)
  let ended = false
  const finish = () => {
    if (ended) return
    ended = true
    if (current === u) current = null
    opts.onEnd?.()
  }
  u.onboundary = (e) => opts.onChar?.(e.charIndex)
  u.onend = finish
  u.onerror = finish
  current = u
  speechSynthesis.speak(u)
  return () => {
    if (current === u) speechSynthesis.cancel()
    finish()
  }
}

export function stopSpeech() {
  if (supported && (speechSynthesis.speaking || speechSynthesis.pending)) speechSynthesis.cancel()
  current = null
}

/** Thanh điệu của một âm tiết pinyin có dấu: 1–4, 0 = thanh nhẹ / không phải pinyin. */
export function toneOf(syllable: string): 0 | 1 | 2 | 3 | 4 {
  if (/[āēīōūǖ]/i.test(syllable)) return 1
  if (/[áéíóúǘ]/i.test(syllable)) return 2
  if (/[ǎěǐǒǔǚ]/i.test(syllable)) return 3
  if (/[àèìòùǜ]/i.test(syllable)) return 4
  return 0
}

/** Bỏ dấu thanh, khoảng trắng, dấu câu; đổi ü → v. Dùng để chấm bài gõ pinyin. */
export const plainPinyin = (s: string) =>
  s
    .toLowerCase()
    .replace(/[üǖǘǚǜ]/g, 'v')
    .replace(/u:/g, 'v')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[0-9\s'’.,!?。，！？-]/g, '')
