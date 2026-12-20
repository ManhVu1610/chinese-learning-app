import type { User } from 'firebase/auth'
import { useEffect, useState } from 'react'
import { AUTH_READY_EVENT, getAuthInstance, isFirebaseConfigured, mayHaveSession, SIGNED_IN_FLAG } from '../lib/firebase'

/** Chạy khi trình duyệt rảnh (sau khi trang đầu đã hiện). */
const whenIdle = (fn: () => void) => {
  const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }
  if (w.requestIdleCallback) w.requestIdleCallback(fn, { timeout: 2000 })
  else setTimeout(fn, 300)
}

/**
 * Lắng nghe trạng thái đăng nhập Firebase.
 * Component nên dùng useAuth() từ contexts/AuthContext thay vì gọi trực tiếp hook này.
 * Máy đã đăng nhập: chờ Auth. Máy có thể còn phiên cũ: tải Auth lúc rảnh.
 * Máy chưa từng đăng nhập: không tải Auth (tiết kiệm ~40 KB); chỉ bắt đầu lắng nghe khi một trang
 * (Đăng nhập, Xoá tài khoản…) tự tải Auth — nhận biết qua sự kiện AUTH_READY_EVENT.
 */
export function useAuth() {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(() => isFirebaseConfigured && localStorage.getItem(SIGNED_IN_FLAG) === '1')

  useEffect(() => {
    if (!isFirebaseConfigured) return
    let unsub: (() => void) | undefined
    let alive = true
    let started = false
    const start = () => {
      if (started) return
      started = true
      void Promise.all([getAuthInstance(), import('firebase/auth')]).then(([auth, m]) => {
        if (!alive || !auth) return
        unsub = m.onAuthStateChanged(auth, (u) => {
          if (u) localStorage.setItem(SIGNED_IN_FLAG, '1')
          else localStorage.removeItem(SIGNED_IN_FLAG)
          setUser(u)
          setLoading(false)
        })
      })
    }
    window.addEventListener(AUTH_READY_EVENT, start)
    if (localStorage.getItem(SIGNED_IN_FLAG) === '1') start()
    else whenIdle(() => void mayHaveSession().then((yes) => alive && yes && start()))
    return () => {
      alive = false
      window.removeEventListener(AUTH_READY_EVENT, start)
      unsub?.()
    }
  }, [])

  return { user, loading }
}
