import { useCallback, useEffect, useState } from 'react'

/**
 * Chế độ sáng / tối. Mặc định sáng; người dùng bật tối bằng nút trên thanh điều hướng.
 * Lưu ở localStorage 'theme' ('dark' | 'light'); index.html đọc trước khi vẽ trang để không nháy.
 * Màu tối nằm ở index.css (html.dark).
 */
export type Theme = 'light' | 'dark'
const KEY = 'theme'
const EVENT = 'theme_change'
const META = { light: '#fff5f8', dark: '#1d1820' } as const

const read = (): Theme => {
  try {
    return localStorage.getItem(KEY) === 'dark' ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}

function apply(theme: Theme) {
  document.documentElement.classList.toggle('dark', theme === 'dark')
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', META[theme])
}

export function useTheme() {
  const [theme, setThemeState] = useState<Theme>(read)

  useEffect(() => {
    const sync = () => {
      const t = read()
      apply(t)
      setThemeState(t)
    }
    const onStorage = (e: StorageEvent) => e.key === KEY && sync()
    window.addEventListener(EVENT, sync)
    window.addEventListener('storage', onStorage)
    return () => {
      window.removeEventListener(EVENT, sync)
      window.removeEventListener('storage', onStorage)
    }
  }, [])

  const setTheme = useCallback((t: Theme) => {
    try {
      localStorage.setItem(KEY, t)
    } catch {
      /* bỏ qua */
    }
    apply(t)
    window.dispatchEvent(new Event(EVENT))
  }, [])

  const toggle = useCallback(() => setTheme(read() === 'dark' ? 'light' : 'dark'), [setTheme])

  return { theme, setTheme, toggle }
}
