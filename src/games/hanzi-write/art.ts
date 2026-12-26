import { artMap } from '../art'

/** Hình màu nước của trò Luyện viết chữ Hán (src/games/art/hanzi-write). */
export const art = artMap(import.meta.glob('../art/hanzi-write/*.webp', { eager: true, import: 'default' }))
