import type { CardState } from '../types'
import { getDb } from './firebase'

export const LOCAL_KEY = 'srs_cards'

// ---------- localStorage (chế độ offline) ----------

export function loadLocalCards(): CardState[] {
  try {
    const raw = localStorage.getItem(LOCAL_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function saveLocalCards(cards: CardState[]): void {
  localStorage.setItem(LOCAL_KEY, JSON.stringify(cards))
}

export function clearLocalCards(): void {
  localStorage.removeItem(LOCAL_KEY)
}

// ---------- Firestore: users/{uid}/cards/{wordId} = CardState ----------
// Firestore chỉ được tải (dynamic import) khi thật sự cần.

async function fs(uid: string) {
  const [db, m] = await Promise.all([getDb(), import('firebase/firestore')])
  if (!db) throw new Error('Firestore chưa được cấu hình')
  return { db, m, col: m.collection(db, 'users', uid, 'cards') }
}

/** Lắng nghe realtime bộ thẻ trên cloud. Trả về hàm huỷ lắng nghe. */
export function subscribeCloudCards(uid: string, onData: (cards: CardState[]) => void, onError: (err: Error) => void): () => void {
  let unsub: (() => void) | undefined
  let alive = true
  fs(uid)
    .then(({ m, col }) => {
      if (!alive) return
      unsub = m.onSnapshot(col, (snap) => onData(snap.docs.map((d) => d.data() as CardState)), onError)
    })
    .catch(onError)
  return () => {
    alive = false
    unsub?.()
  }
}

export async function loadCloudCards(uid: string): Promise<CardState[]> {
  const { m, col } = await fs(uid)
  const snap = await m.getDocs(col)
  return snap.docs.map((d) => d.data() as CardState)
}

export async function saveCloudCard(uid: string, card: CardState): Promise<void> {
  const { m, col } = await fs(uid)
  await m.setDoc(m.doc(col, card.wordId), card, { merge: true })
}

export async function deleteCloudCard(uid: string, wordId: string): Promise<void> {
  const { m, col } = await fs(uid)
  await m.deleteDoc(m.doc(col, wordId))
}

/** Ghi nhiều thẻ bằng batch (Firestore giới hạn 500 thao tác mỗi batch). */
export async function saveCloudCards(uid: string, cards: CardState[]): Promise<void> {
  const { db, m, col } = await fs(uid)
  for (let i = 0; i < cards.length; i += 500) {
    const batch = m.writeBatch(db)
    for (const card of cards.slice(i, i + 500)) batch.set(m.doc(col, card.wordId), card, { merge: true })
    await batch.commit()
  }
}

/** Xoá toàn bộ thẻ trên cloud (dùng khi xoá tài khoản). */
export async function deleteAllCloudCards(uid: string): Promise<void> {
  const { db, m, col } = await fs(uid)
  const snap = await m.getDocs(col)
  for (let i = 0; i < snap.docs.length; i += 500) {
    const batch = m.writeBatch(db)
    for (const d of snap.docs.slice(i, i + 500)) batch.delete(d.ref)
    await batch.commit()
  }
}

/**
 * Đưa thẻ trong localStorage lên Firestore sau khi đăng nhập.
 * Nếu cloud đã có thẻ cùng từ, giữ bản đã ôn nhiều lần hơn.
 * Chỉ xóa localStorage khi upload thành công. Trả về số thẻ đã upload.
 */
export async function migrateLocalToCloud(uid: string): Promise<number> {
  const local = loadLocalCards()
  if (!local.length) return 0

  const cloud = new Map((await loadCloudCards(uid)).map((c) => [c.wordId, c]))
  const toUpload = local.filter((c) => {
    const existing = cloud.get(c.wordId)
    return !existing || c.reps > existing.reps
  })

  if (toUpload.length) await saveCloudCards(uid, toUpload)
  clearLocalCards()
  return toUpload.length
}
