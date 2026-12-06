import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

/**
 * Thông tin chủ sở hữu dùng chung cho Điều khoản, Chính sách bảo mật, Xoá tài khoản.
 * TODO: điền tên chủ sở hữu / đơn vị chủ quản và email liên hệ thật trước khi công bố rộng rãi.
 */
export const LEGAL = {
  site: 'ChienHSK',
  owner: 'Chủ sở hữu website ChienHSK', // TODO: họ tên cá nhân hoặc tên tổ chức chủ quản
  email: '', // TODO: email nhận yêu cầu về dữ liệu cá nhân, ví dụ lienhe@chienhsk.com
  updated: '06/12/2026',
}

/** Cách liên hệ hiện có (email nếu đã điền, nếu chưa thì trỏ về mục Cộng đồng ở chân trang). */
export function Contact() {
  return LEGAL.email ? (
    <a href={`mailto:${LEGAL.email}`} className="font-semibold text-brick underline underline-offset-2">
      {LEGAL.email}
    </a>
  ) : (
    <span className="font-semibold">các kênh trong mục "Cộng đồng" ở chân trang</span>
  )
}

/** Khung trang văn bản pháp lý: tiêu đề, ngày cập nhật, mục lục và các mục đánh số. */
export function LegalPage({
  title,
  intro,
  sections,
}: {
  title: string
  intro: ReactNode
  sections: { id: string; title: string; body: ReactNode }[]
}) {
  return (
    <article className="mx-auto max-w-3xl px-4 py-8">
      <nav aria-label="Đường dẫn" className="text-sm text-ink-soft">
        <Link to="/" className="hover:text-brick hover:underline">
          Trang chủ
        </Link>{' '}
        › {title}
      </nav>
      <h1 className="mt-3 text-3xl font-extrabold">{title}</h1>
      <p className="mt-1 text-sm text-ink-soft">Cập nhật lần cuối: {LEGAL.updated}</p>
      <div className="box mt-5 p-5 leading-relaxed sm:p-7">
        <div className="space-y-3">{intro}</div>
        <nav aria-label="Mục lục" className="mt-5 rounded-2xl border-2 border-line bg-paper/60 p-4 text-sm">
          <p className="font-bold">Mục lục</p>
          <ol className="mt-2 list-decimal space-y-1 pl-5">
            {sections.map((s) => (
              <li key={s.id}>
                <a href={`#${s.id}`} className="hover:text-brick hover:underline">
                  {s.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>
        {sections.map((s, i) => (
          <section key={s.id} id={s.id} className="mt-7 scroll-mt-24">
            <h2 className="text-lg font-extrabold">
              {i + 1}. {s.title}
            </h2>
            <div className="mt-2 space-y-2.5 [&_li]:mt-1 [&_ul]:list-disc [&_ul]:pl-5">{s.body}</div>
          </section>
        ))}
      </div>
    </article>
  )
}
