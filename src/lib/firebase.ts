import type { FirebaseApp } from 'firebase/app'
import type { Auth } from 'firebase/auth'
import type { Firestore } from 'firebase/firestore'

/**
 * Firebase tải lười (dynamic import) để không nằm trong bundle mở trang đầu:
 *  - Auth: tải ngay sau khi trang hiện (hoặc khi cần đăng nhập).
 *  - Firestore: chỉ tải khi đã đăng nhập và cần đọc/ghi thẻ.
 */
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
}

/** false khi .env.local chưa được điền: app vẫn chạy, chỉ tắt đăng nhập. */
export const isFirebaseConfigured = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId)
if (!isFirebaseConfigured) console.warn('Firebase chưa được cấu hình: hãy điền các biến VITE_FIREBASE_* trong .env.local')

/** Cờ trong localStorage: máy này từng đăng nhập, nên chờ Auth trước khi coi là "khách". */
export const SIGNED_IN_FLAG = 'fb_signed_in'

/** Sự kiện phát ra khi Firebase Auth vừa được tải (bởi bất kỳ trang nào). */
export const AUTH_READY_EVENT = 'fb-auth-ready'

/**
 * Máy này có thể còn phiên đăng nhập cũ (từ trước khi có cờ SIGNED_IN_FLAG)?
 * Firebase lưu phiên trong IndexedDB "firebaseLocalStorageDb" hoặc localStorage "firebase:authUser:…".
 * Trình duyệt không liệt kê được IndexedDB thì trả về true cho chắc.
 */
export async function mayHaveSession(): Promise<boolean> {
  if (localStorage.getItem(SIGNED_IN_FLAG) === '1') return true
  for (let i = 0; i < localStorage.length; i++) if (localStorage.key(i)?.startsWith('firebase:authUser')) return true
  const idb = indexedDB as IDBFactory & { databases?: () => Promise<{ name?: string }[]> }
  if (!idb.databases) return true
  try {
    return (await idb.databases()).some((d) => d.name === 'firebaseLocalStorageDb')
  } catch {
    return true
  }
}

let appP: Promise<FirebaseApp> | null = null
let authP: Promise<Auth | null> | null = null
let dbP: Promise<Firestore | null> | null = null

const getApp = () => (appP ??= import('firebase/app').then((m) => m.initializeApp(firebaseConfig)))

export function getAuthInstance(): Promise<Auth | null> {
  if (!isFirebaseConfigured) return Promise.resolve(null)
  // initializeAuth không kèm popupRedirectResolver: không tải iframe Google (gapi ~130 KB) lúc mở trang.
  // Nơi mở cửa sổ đăng nhập truyền browserPopupRedirectResolver khi gọi signInWithPopup/reauthenticateWithPopup.
  return (authP ??= Promise.all([getApp(), import('firebase/auth')]).then(([app, m]) => {
    const auth = m.initializeAuth(app, { persistence: [m.indexedDBLocalPersistence, m.browserLocalPersistence] })
    // Báo cho useAuth bắt đầu lắng nghe (khách chưa từng đăng nhập chỉ tải Auth khi mở trang Đăng nhập).
    queueMicrotask(() => window.dispatchEvent(new Event(AUTH_READY_EVENT)))
    return auth
  }))
}

export function getDb(): Promise<Firestore | null> {
  if (!isFirebaseConfigured) return Promise.resolve(null)
  return (dbP ??= Promise.all([getApp(), import('firebase/firestore')]).then(([app, m]) => m.getFirestore(app)))
}
