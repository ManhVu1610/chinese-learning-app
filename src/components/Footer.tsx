import clsx from 'clsx'
import { Link } from 'react-router-dom'
import { useSiteStatus, type ServiceState } from '../lib/systemStatus'

/**
 * Chân trang chung của ChienHSK.
 * - Tầng trên: thương hiệu (logo, mô tả) + 3 cột link (lấy từ `footerColumns`).
 * - Tầng dưới: điều khoản, chính sách bảo mật, xoá tài khoản, trạng thái hệ thống (chấm màu theo kiểm tra thật) và bản quyền.
 * Ba cột đầu chỉ liệt kê những trang đã có trong app. Cột Cộng đồng chờ link thật ("#" = TODO).
 * Khi có trang / kênh mới thì thêm hoặc sửa dòng trong `footerColumns`.
 */

interface FooterLink {
  label: string
  /** Route nội bộ ("/dictionary") hoặc URL ngoài ("https://…"). "#" = chưa có link. */
  to: string
  /** Link nhấn mạnh (màu accent, in đậm, có mũi tên) */
  strong?: boolean
}

export const footerColumns: { title: string; links: FooterLink[] }[] = [
  {
    title: 'Học',
    links: [
      { label: 'Khóa học HSK 1–9', to: '/courses' },
      { label: 'Từ vựng HSK', to: '/vocabulary' },
      { label: 'Ngữ pháp', to: '/grammar' },
      { label: 'Flashcard', to: '/flashcard' },
      { label: 'Bộ thủ', to: '/radicals' },
      { label: 'Kiểm tra HSK', to: '/test' },
      { label: 'Xem lộ trình', to: '/courses', strong: true },
    ],
  },
  {
    title: 'Luyện tập',
    links: [
      { label: 'Từ điển', to: '/dictionary' },
      { label: 'Tạo vở tập viết', to: '/worksheet' },
      { label: 'Bút thuận chữ Hán', to: '/strokes' },
      { label: 'Luyện nghe', to: '/listening' },
      { label: 'Luyện nói', to: '/speaking' },
      { label: 'Luyện gõ', to: '/typing' },
      { label: 'Dịch Việt - Trung', to: '/text' }, // trang Xử lý văn bản có chế độ Dịch
      { label: 'Tất cả công cụ', to: '/', strong: true }, // trang chủ liệt kê mọi công cụ
    ],
  },
  {
    title: 'Khám phá',
    links: [
      { label: 'Shadowing', to: '/shadowing' },
      { label: 'Truyện', to: '/stories' },
      { label: 'Trò chơi', to: '/games' },
      { label: 'Sổ tay từ vựng', to: '/notebook' },
      { label: 'Ghi chú học tập', to: '/notes' },
    ],
  },
  {
    title: 'Cộng đồng',
    links: [
      { label: 'Gửi góp ý (Messenger)', to: '#' }, // TODO: link m.me của fanpage
      { label: 'Theo dõi Facebook', to: '#' }, // TODO
      { label: 'Liên hệ', to: '#' }, // TODO
      { label: 'YouTube', to: '#' }, // TODO
    ],
  },
]

// Vòng focus dùng chung: vòng tím oải hương dày 3px quanh viền ink.
const focusRing =
  'focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-lilac focus-visible:ring-offset-2 focus-visible:ring-offset-ink'
// Link chữ: đổi sang hồng dâu + gạch chân khi rê / focus; cao tối thiểu 44px trên di động.
// Chữ và mũi tên nằm chung một dòng chữ (không tách thành 2 khối) nên xuống dòng tự nhiên.
const linkCls = clsx(
  'inline-block rounded-md py-2.5 leading-6 transition-colors duration-150 hover:text-brick hover:underline underline-offset-4 sm:py-0',
  focusRing,
)

const isExternal = (to: string) => /^https?:\/\//.test(to)

function FooterAnchor({ link }: { link: FooterLink }) {
  const text = link.strong ? `${link.label} →` : link.label
  const cls = clsx(linkCls, link.strong && 'font-bold text-brick')
  if (isExternal(link.to))
    return (
      <a href={link.to} target="_blank" rel="noopener noreferrer" className={cls}>
        {text}
      </a>
    )
  if (link.to === '#')
    return (
      <a href="#" onClick={(e) => e.preventDefault()} className={cls}>
        {text}
      </a>
    )
  return (
    <Link to={link.to} className={cls}>
      {text}
    </Link>
  )
}

const legal: FooterLink[] = [
  { label: 'Điều khoản sử dụng', to: '/dieu-khoan' },
  { label: 'Chính sách bảo mật', to: '/chinh-sach-bao-mat' },
  { label: 'Xoá tài khoản', to: '/xoa-tai-khoan' },
]

const STATUS_DOT: Record<ServiceState, string> = {
  checking: 'bg-ink-muted',
  ok: 'bg-[#3fa56b]',
  down: 'bg-brick',
  off: 'bg-ink-muted',
}
const STATUS_TEXT: Record<ServiceState, string> = {
  checking: 'đang kiểm tra',
  ok: 'hoạt động bình thường',
  down: 'có sự cố',
  off: 'chưa bật',
}

export default function Footer() {
  const year = new Date().getFullYear()
  const status = useSiteStatus()
  return (
    <footer className="mt-10 border-t-2 border-ink bg-paper bg-[radial-gradient(var(--color-line)_1.6px,transparent_1.6px)] bg-[size:24px_24px] text-[15px] text-ink print:hidden">
      <div className="mx-auto max-w-[1280px] px-5 pt-10 pb-28 sm:px-9 md:pb-6">
        {/* Tầng trên */}
        <div className="grid gap-10 lg:grid-cols-[1fr_3fr]">
          {/* Thương hiệu */}
          <div>
            <Link to="/" className={clsx('inline-flex min-h-11 items-center gap-2 rounded-full font-extrabold', focusRing)}>
              <span className="sticker flex h-8 -rotate-6 items-center rounded-full bg-brick px-2.5 text-lg leading-none text-white">汉字</span>
              <span className="text-xl">ChienHSK</span>
            </Link>
            <p className="mt-4 max-w-[320px] leading-[1.6] text-ink-soft">
              Nền tảng học tiếng Trung cho người Việt - tra chữ, luyện viết, gõ pinyin, ôn tập HSK. Miễn phí, không cần cài app.
            </p>
          </div>

          {/* 4 cột link: di động 2 cột, từ tablet 4 cột */}
          <div className="grid grid-cols-2 gap-x-8 gap-y-8 sm:grid-cols-4">
            {footerColumns.map((col, i) => (
              <nav
                key={col.title}
                aria-label={col.title}
                className={clsx('min-w-0', i === footerColumns.length - 1 && footerColumns.length % 2 === 1 && 'col-span-2 sm:col-span-1')}
              >
                <h2 className="text-[15px] font-bold">{col.title}</h2>
                <ul className="mt-2 sm:mt-3.5 sm:space-y-3">
                  {col.links.map((l) => (
                    <li key={l.label}>
                      <FooterAnchor link={l} />
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
        </div>

        {/* Tầng dưới: link pháp lý + trạng thái · bản quyền */}
        <div className="mt-10 flex flex-col gap-3 border-t-2 border-ink pt-6 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-x-4">
            {legal.map((l) => (
              <FooterAnchor key={l.to} link={l} />
            ))}
            <Link to="/trang-thai" className={clsx(linkCls, 'inline-flex items-center gap-2')}>
              <span aria-hidden="true" className={clsx('h-2 w-2 rounded-full', STATUS_DOT[status])} />
              Trạng thái hệ thống
              <span className="sr-only">: {STATUS_TEXT[status]}</span>
            </Link>
          </div>
          <p className="text-ink-soft">
            © {year} <span className="font-bold text-ink">ChienHSK</span> · Made in Vietnam
          </p>
        </div>
      </div>
    </footer>
  )
}
