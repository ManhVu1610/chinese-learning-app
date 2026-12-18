import type { User } from 'firebase/auth'
import { useEffect, useState } from 'react'
import { getAuthInstance, isFirebaseConfigured, SIGNED_IN_FLAG } from '../lib/firebase'

/** Chạy khi trình duyệt rảnh (sau khi trang đầu đã hiện). */
const whenIdle = (fn: () => void) => {
  const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }
  if (w.requestIdleCallback) w.requestIdleCallback(fn, { timeout: 2000 })
  else setTimeout(fn, 300)
}

/**
 * Lắng nghe trạng thái đăng nhập Firebase.
 * Component nên dùng useAuth() từ contexts/AuthContext thay vì gọi trực tiếp hook này.
 * Máy chưa từng đăng nhập: coi là khách ngay, Auth tải lúc rảnh. Máy đã đăng nhập: chờ Auth.
 */
export function useAuth() {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(() => isFirebaseConfigured && localStorage.getItem(SIGNED_IN_FLAG) === '1')

  useEffect(() => {
    if (!isFirebaseConfigured) return
    let unsub: (() => void) | undefined
    let alive = true
    const start = () =>
      Promise.all([getAuthInstance(), import('firebase/auth')]).then(([auth, m]) => {
        if (!alive || !auth) return
        unsub = m.onAuthStateChanged(auth, (u) => {
          if (u) localStorage.setItem(SIGNED_IN_FLAG, '1')
          else localStorage.removeItem(SIGNED_IN_FLAG)
          setUser(u)
          setLoading(false)
        })
      })
    if (localStorage.getItem(SIGNED_IN_FLAG) === '1') start()
    else whenIdle(start)
    return () => {
      alive = false
      unsub?.()
    }
  }, [])

  return { user, loading }
}
