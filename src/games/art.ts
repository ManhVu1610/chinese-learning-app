import { useEffect, type CSSProperties } from 'react'

/**
 * Hình watercolor của các trò chơi (src/games/art/<trò>/*.webp). Mỗi trò tự gọi import.meta.glob thư mục của mình
 * để chỉ tải hình của trò đó. Cách cắt hình và danh sách: docs/games/hinh-watercolor.md
 */
export type Art = Record<string, string>

/** Kết quả import.meta.glob → { 'tên-hình': đường dẫn }. */
export const artMap = (mods: Record<string, unknown>): Art =>
  Object.fromEntries(Object.entries(mods).map(([p, url]) => [p.slice(p.lastIndexOf('/') + 1, p.lastIndexOf('.')), url as string]))

/** Hình dùng chung: tim, sao, lửa, cúp, pháo giấy, vòng sáng. */
export const shared = artMap(import.meta.glob(['./art/shared/*.webp', '!./art/shared/cover-*.webp'], { eager: true, import: 'default' }))

/** Nạp sẵn hình khi mở trò để hiệu ứng đầu tiên không bị trễ. */
export function usePreloadArt(art: Art) {
  useEffect(() => {
    for (const url of [...Object.values(art), ...Object.values(shared)]) new Image().src = url
  }, [art])
}

/** Nền là một hình kéo vừa khít phần tử. */
export const fill = (url: string): CSSProperties => ({
  backgroundImage: `url("${url}")`,
  backgroundSize: '100% 100%',
  backgroundRepeat: 'no-repeat',
})

/** Nền cảnh: phủ kín, cắt bớt mép nếu khác tỉ lệ. */
export const cover = (url: string, position = 'center'): CSSProperties => ({
  backgroundImage: `url("${url}")`,
  backgroundSize: 'cover',
  backgroundPosition: position,
})

/** Khung vẽ tay co giãn theo nội dung: giữ nguyên bốn góc bo, chỉ kéo phần giữa. */
export const frame = (url: string, width = 16, slice = 56): CSSProperties => ({
  borderColor: 'transparent',
  backgroundColor: 'transparent',
  borderImage: `url("${url}") ${slice} fill / ${width}px stretch`,
})
