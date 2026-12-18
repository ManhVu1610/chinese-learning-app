import type { Word } from '../types'

/** Phần chữ Hán của một chuỗi / một từ (bỏ ngoặc, chữ Latin…). */
export const onlyHanText = (s: string) => [...s].filter((c) => /\p{Script=Han}/u.test(c)).join('')
export const han = (w: Word) => onlyHanText(w.hanzi)

export { shuffle } from '../lib/random'
