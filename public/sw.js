/* Service worker của ChienHSK: cache để mở lại nhanh và dùng được khi mất mạng.
 *  - Trang (điều hướng): mạng trước, mất mạng thì dùng bản index.html đã lưu.
 *  - /assets/* (tên có hash), /fonts/*, /icons/*: cache trước (không bao giờ đổi nội dung).
 *  - Dữ liệu JSON (/data, /courses, /games, /stories, /shadowing, /strokes): dùng bản đã lưu ngay, tải bản mới ở nền.
 *  - Tài nguyên ở tên miền khác (Firebase, YouTube, đề thi mp3) không đi qua đây.
 * Đổi VERSION khi cần xoá toàn bộ cache cũ. */
const VERSION = 'v1'
const STATIC = `chienhsk-static-${VERSION}`
const DATA = `chienhsk-data-${VERSION}`
const PAGES = `chienhsk-pages-${VERSION}`

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(PAGES).then((c) => c.add('/index.html')).catch(() => {}))
  self.skipWaiting()
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => ![STATIC, DATA, PAGES].includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

const cacheFirst = async (req) => {
  const cache = await caches.open(STATIC)
  const hit = await cache.match(req)
  if (hit) return hit
  const res = await fetch(req)
  if (res.ok) cache.put(req, res.clone())
  return res
}

const staleWhileRevalidate = async (req, event) => {
  const cache = await caches.open(DATA)
  const hit = await cache.match(req)
  const update = fetch(req)
    .then((res) => {
      if (res.ok) cache.put(req, res.clone())
      return res
    })
    .catch(() => hit)
  if (hit) {
    event.waitUntil(update.then(() => {}))
    return hit
  }
  return update
}

const networkFirstPage = async (req) => {
  const cache = await caches.open(PAGES)
  try {
    const res = await fetch(req)
    if (res.ok) cache.put('/index.html', res.clone())
    return res
  } catch {
    return (await cache.match('/index.html')) || Response.error()
  }
}

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return
  if (req.headers.has('range')) return // âm thanh/video tua: để trình duyệt tự xử lý

  if (req.mode === 'navigate') return event.respondWith(networkFirstPage(req))
  if (/^\/(assets|fonts|icons)\//.test(url.pathname)) return event.respondWith(cacheFirst(req))
  if (/^\/(data|courses|games|stories|shadowing|strokes)\//.test(url.pathname) && url.pathname.endsWith('.json'))
    return event.respondWith(staleWhileRevalidate(req, event))
})
