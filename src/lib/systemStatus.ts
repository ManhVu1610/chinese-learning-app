import { useEffect, useState } from 'react'
import { isFirebaseConfigured } from './firebase'

/** Trạng thái một dịch vụ: đang kiểm tra · hoạt động · lỗi · không bật. */
export type ServiceState = 'checking' | 'ok' | 'down' | 'off'

export interface ServiceCheck {
  key: string
  name: string
  desc: string
  run: () => Promise<ServiceState>
}

/** fetch có giới hạn thời gian; "no-cors" chỉ để biết máy chủ có trả lời hay không (không đọc nội dung). */
async function ping(url: string, init: RequestInit = {}, ms = 6000): Promise<ServiceState> {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), ms)
  try {
    const res = await fetch(url, { cache: 'no-store', ...init, signal: ctrl.signal })
    return res.type === 'opaque' || res.ok ? 'ok' : 'down'
  } catch {
    return 'down'
  } finally {
    clearTimeout(timer)
  }
}

/** Website của ChienHSK có tải được không (dùng cho chấm trạng thái ở chân trang). */
export const checkSite = () => (navigator.onLine ? ping('/favicon.svg', { method: 'HEAD' }) : Promise.resolve<ServiceState>('down'))

export const serviceChecks: ServiceCheck[] = [
  { key: 'site', name: 'Website', desc: 'Trang web và giao diện', run: checkSite },
  {
    key: 'data',
    name: 'Dữ liệu học',
    desc: 'Từ vựng, bài học, dữ liệu trò chơi',
    run: () => ping('/games/topics.json', { method: 'HEAD' }),
  },
  {
    key: 'auth',
    name: 'Đăng nhập và đồng bộ',
    desc: 'Đăng nhập Google, lưu thẻ ôn tập (Firebase)',
    run: () => (isFirebaseConfigured ? ping('https://firestore.googleapis.com/$discovery/rest?version=v1', { mode: 'no-cors' }) : Promise.resolve<ServiceState>('off')),
  },
  {
    key: 'video',
    name: 'Video Shadowing',
    desc: 'Phát video YouTube',
    run: () => ping('https://www.youtube.com/iframe_api', { mode: 'no-cors' }),
  },
  {
    key: 'translate',
    name: 'Dịch máy',
    desc: 'Chức năng Dịch (MyMemory)',
    run: () => ping('https://api.mymemory.translated.net/', { mode: 'no-cors' }),
  },
]

/** Kiểm tra website một lần khi mở trang (chấm xanh / đỏ ở chân trang). */
export function useSiteStatus() {
  const [state, setState] = useState<ServiceState>('checking')
  useEffect(() => {
    let alive = true
    const run = () => checkSite().then((s) => alive && setState(s))
    run()
    const onChange = () => run()
    window.addEventListener('online', onChange)
    window.addEventListener('offline', onChange)
    return () => {
      alive = false
      window.removeEventListener('online', onChange)
      window.removeEventListener('offline', onChange)
    }
  }, [])
  return state
}
