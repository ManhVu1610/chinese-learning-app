import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './fonts.css'
import './index.css'
import './lib/i18n'
import App from './App.tsx'

// Tính năng key API đã bỏ: xoá key cũ còn sót trong trình duyệt (nếu có).
localStorage.removeItem('ai_api_keys_v1')

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// PWA: service worker (public/sw.js) cache để mở lại nhanh và dùng khi mất mạng. Không bật ở máy dev.
if ('serviceWorker' in navigator && import.meta.env.PROD && !['localhost', '127.0.0.1'].includes(location.hostname)) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  })
}
