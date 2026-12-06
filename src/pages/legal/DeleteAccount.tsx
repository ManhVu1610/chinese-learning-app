import { deleteUser, GoogleAuthProvider, reauthenticateWithPopup } from 'firebase/auth'
import { getDocs, writeBatch } from 'firebase/firestore'
import { AlertTriangle, CheckCircle2, Loader2, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { auth, db, isFirebaseConfigured } from '../../lib/firebase'
import { cardsCollection } from '../../lib/srsStore'
import { Contact, LEGAL } from './legal'

const CONFIRM_WORD = 'XOÁ'

/** Xoá mọi thẻ ôn tập của tài khoản trên Firestore (users/{uid}/cards). */
async function deleteCloudData(uid: string) {
  if (!db) return
  const snap = await getDocs(cardsCollection(uid))
  for (let i = 0; i < snap.docs.length; i += 500) {
    const batch = writeBatch(db)
    for (const d of snap.docs.slice(i, i + 500)) batch.delete(d.ref)
    await batch.commit()
  }
}

/**
 * Xoá tài khoản: xoá dữ liệu trên máy chủ (thẻ ôn tập) rồi xoá tài khoản đăng nhập Firebase.
 * Google yêu cầu đăng nhập gần đây mới cho xoá tài khoản: khi cần sẽ mở cửa sổ đăng nhập lại.
 * Riêng dữ liệu trên trình duyệt có nút xoá riêng (dùng được cả khi không có tài khoản).
 */
export default function DeleteAccount() {
  const { user, loading, logout } = useAuth()
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [accountDone, setAccountDone] = useState(false)
  const [localDone, setLocalDone] = useState(false)

  const deleteAccount = async () => {
    if (!user || !auth?.currentUser) return
    setBusy(true)
    setError('')
    try {
      await deleteCloudData(user.uid)
      try {
        await deleteUser(auth.currentUser)
      } catch (e) {
        if ((e as { code?: string }).code !== 'auth/requires-recent-login') throw e
        await reauthenticateWithPopup(auth.currentUser, new GoogleAuthProvider())
        await deleteUser(auth.currentUser)
      }
      await logout()
      setAccountDone(true)
    } catch (e) {
      const code = (e as { code?: string }).code ?? ''
      setError(
        code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request'
          ? 'Bạn đã đóng cửa sổ đăng nhập lại nên tài khoản chưa bị xoá (dữ liệu thẻ ôn tập đã được xoá). Hãy thử lại.'
          : `Không xoá được tài khoản (${code || 'lỗi không rõ'}). Hãy thử lại hoặc liên hệ để được hỗ trợ.`,
      )
    } finally {
      setBusy(false)
    }
  }

  const clearLocal = () => {
    if (!window.confirm('Xoá toàn bộ dữ liệu ChienHSK trên trình duyệt này (tiến độ, sổ tay, ghi chú, cài đặt)? Không thể hoàn tác.')) return
    localStorage.clear()
    sessionStorage.clear()
    setLocalDone(true)
  }

  return (
    <article className="mx-auto max-w-3xl px-4 py-8">
      <nav aria-label="Đường dẫn" className="text-sm text-ink-soft">
        <Link to="/" className="hover:text-brick hover:underline">
          Trang chủ
        </Link>{' '}
        › Xoá tài khoản
      </nav>
      <h1 className="mt-3 text-3xl font-extrabold">Xoá tài khoản và dữ liệu</h1>
      <p className="mt-2 leading-relaxed text-ink-soft">
        Theo pháp luật về bảo vệ dữ liệu cá nhân, bạn có quyền yêu cầu xoá dữ liệu cá nhân của mình. Tại đây bạn có thể tự xoá ngay,
        không cần gửi yêu cầu. Xem thêm{' '}
        <Link to="/chinh-sach-bao-mat" className="font-semibold text-brick underline underline-offset-2">
          Chính sách bảo mật
        </Link>
        .
      </p>

      {/* 1. Tài khoản đăng nhập */}
      <section className="box mt-6 p-5 sm:p-7">
        <h2 className="text-lg font-extrabold">1. Tài khoản đăng nhập Google</h2>
        {accountDone ? (
          <p className="mt-3 flex items-start gap-2 rounded-2xl bg-sage/60 px-4 py-3 font-semibold">
            <CheckCircle2 size={20} className="mt-0.5 shrink-0" />
            Đã xoá tài khoản và toàn bộ thẻ ôn tập lưu trên máy chủ.
          </p>
        ) : !isFirebaseConfigured ? (
          <p className="mt-2 text-ink-soft">Phiên bản này chưa bật đăng nhập, nên không có dữ liệu nào của bạn trên máy chủ.</p>
        ) : loading ? (
          <p className="mt-2 text-ink-soft">Đang kiểm tra đăng nhập…</p>
        ) : !user ? (
          <p className="mt-2 leading-relaxed text-ink-soft">
            Bạn chưa đăng nhập. Nếu bạn từng đăng nhập và muốn xoá tài khoản,{' '}
            <Link to="/login" className="font-semibold text-brick underline underline-offset-2">
              đăng nhập
            </Link>{' '}
            rồi quay lại trang này. Nếu chưa từng đăng nhập thì {LEGAL.site} không lưu dữ liệu nào của bạn trên máy chủ.
          </p>
        ) : (
          <>
            <p className="mt-2 leading-relaxed">
              Đang đăng nhập: <b>{user.email ?? user.displayName}</b>
            </p>
            <div className="mt-3 rounded-2xl border-2 border-brick/40 bg-brick-soft/60 px-4 py-3 text-sm leading-relaxed">
              <p className="flex items-center gap-1.5 font-bold text-brick">
                <AlertTriangle size={16} /> Việc xoá không thể hoàn tác
              </p>
              <ul className="mt-1 list-disc pl-5">
                <li>Xoá toàn bộ thẻ flashcard và lịch ôn tập lưu trên máy chủ.</li>
                <li>Xoá tài khoản đăng nhập (tên, email, ảnh đại diện) khỏi hệ thống {LEGAL.site}.</li>
                <li>Tài khoản Google của bạn vẫn giữ nguyên, chỉ bị gỡ khỏi {LEGAL.site}.</li>
              </ul>
            </div>
            <label className="mt-4 block text-sm font-semibold" htmlFor="confirm-delete">
              Gõ <b>{CONFIRM_WORD}</b> để xác nhận
            </label>
            <input
              id="confirm-delete"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              autoComplete="off"
              className="field mt-1 max-w-xs py-2"
            />
            <div className="mt-3">
              <button
                type="button"
                onClick={deleteAccount}
                disabled={busy || typed.trim().toUpperCase() !== CONFIRM_WORD}
                className="btn bg-brick px-4 py-2 text-white disabled:opacity-50"
              >
                {busy ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />}
                Xoá tài khoản vĩnh viễn
              </button>
            </div>
            {error && <p className="mt-3 text-sm font-semibold text-brick">{error}</p>}
          </>
        )}
      </section>

      {/* 2. Dữ liệu trên trình duyệt */}
      <section className="box mt-5 p-5 sm:p-7">
        <h2 className="text-lg font-extrabold">2. Dữ liệu trên trình duyệt này</h2>
        <p className="mt-2 leading-relaxed text-ink-soft">
          Tiến độ khóa học, sổ tay từ vựng, ghi chú, cài đặt và điểm trò chơi được lưu ngay trên trình duyệt, không gửi về máy chủ.
          Nếu muốn giữ lại sổ tay, hãy xuất ra file ở trang Sổ tay trước khi xoá.
        </p>
        {localDone ? (
          <p className="mt-3 flex items-start gap-2 rounded-2xl bg-sage/60 px-4 py-3 font-semibold">
            <CheckCircle2 size={20} className="mt-0.5 shrink-0" />
            Đã xoá dữ liệu trên trình duyệt này.
          </p>
        ) : (
          <button type="button" onClick={clearLocal} className="btn mt-3 px-4 py-2">
            <Trash2 size={16} />
            Xoá dữ liệu trên máy này
          </button>
        )}
      </section>

      <p className="mt-5 text-sm leading-relaxed text-ink-soft">
        Cần hỗ trợ hoặc muốn gửi yêu cầu khác về dữ liệu cá nhân? Liên hệ qua <Contact />.
      </p>
    </article>
  )
}
