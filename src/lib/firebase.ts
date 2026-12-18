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

let appP: Promise<FirebaseApp> | null = null
let authP: Promise<Auth | null> | null = null
let dbP: Promise<Firestore | null> | null = null

const getApp = () => (appP ??= import('firebase/app').then((m) => m.initializeApp(firebaseConfig)))

export function getAuthInstance(): Promise<Auth | null> {
  if (!isFirebaseConfigured) return Promise.resolve(null)
  // initializeAuth không kèm popupRedirectResolver: không tải iframe Google (gapi ~130 KB) lúc mở trang.
  // Nơi mở cửa sổ đăng nhập truyền browserPopupRedirectResolver khi gọi signInWithPopup/reauthenticateWithPopup.
  return (authP ??= Promise.all([getApp(), import('firebase/auth')]).then(([app, m]) =>
    m.initializeAuth(app, { persistence: [m.indexedDBLocalPersistence, m.browserLocalPersistence] }),
  ))
}

export function getDb(): Promise<Firestore | null> {
  if (!isFirebaseConfigured) return Promise.resolve(null)
  return (dbP ??= Promise.all([getApp(), import('firebase/firestore')]).then(([app, m]) => m.getFirestore(app)))
}
