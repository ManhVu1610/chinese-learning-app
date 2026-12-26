import clsx from 'clsx'
import { BookOpen, ClipboardCheck, GraduationCap, Home, Languages, Layers, LogIn, Moon, Sun, type LucideIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { setLanguage } from '../lib/i18n'
import { useTheme } from '../lib/theme'
import QuickSearch from './QuickSearch'
import ToolsMenu from './ToolsMenu'
import UserMenu from './UserMenu'

const links: { to: string; key: string; icon: LucideIcon; desktopOnly?: boolean }[] = [
  { to: '/', key: 'nav.home', icon: Home },
  { to: '/courses', key: 'nav.courses', icon: GraduationCap },
  // Trên điện thoại, Từ vựng nằm trong menu Công cụ để thanh dưới đáy giữ 5 mục.
  { to: '/vocabulary', key: 'nav.vocabulary', icon: BookOpen, desktopOnly: true },
  { to: '/flashcard', key: 'nav.flashcard', icon: Layers },
  { to: '/test', key: 'nav.test', icon: ClipboardCheck },
]

/** Thanh điều hướng dưới đáy màn hình, chỉ hiện trên điện thoại. */
export function MobileTabBar() {
  const { t } = useTranslation()
  return (
    <nav className="box fixed inset-x-3 bottom-3 z-50 grid h-16 grid-cols-5 gap-1 p-1.5 lg:hidden">
      {links.filter((l) => !l.desktopOnly).map(({ to, key, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          end={to === '/'}
          className={({ isActive }) =>
            clsx(
              'flex flex-col items-center justify-center gap-0.5 rounded-2xl text-[11px] font-bold transition-colors',
              isActive ? 'bg-coral text-ink' : 'text-ink-soft',
            )
          }
        >
          <Icon size={20} />
          {t(key)}
        </NavLink>
      ))}
      <ToolsMenu variant="tabbar" />
    </nav>
  )
}

export default function Navbar() {
  const { t, i18n } = useTranslation()
  const { user, loading, logout } = useAuth()
  const navigate = useNavigate()
  const toggleLang = () => void setLanguage(i18n.language === 'vi' ? 'en' : 'vi')
  const { theme, toggle: toggleTheme } = useTheme()

  const handleLogout = async () => {
    await logout()
    navigate('/')
  }

  return (
    <header className="fixed inset-x-0 top-0 z-50 px-3 pt-3">
      <nav className="box mx-auto flex h-16 max-w-6xl items-center gap-3 rounded-full px-3 md:px-4">
        <Link to="/" className="group flex shrink-0 items-center gap-2 font-extrabold">
          <span className="sticker -rotate-6 rounded-full bg-brick px-2.5 py-1 text-lg leading-none text-white">汉字</span>
          {/* Tên web chỉ hiện trên màn rộng; màn 768–1279px không đủ chỗ cho cả tên lẫn nút Đăng nhập. */}
          <span className="hidden text-ink xl:inline">ChienHSK</span>
        </Link>

        {/* Thanh liên kết đầy đủ từ 1024px; máy tính bảng dùng thanh tab dưới đáy như điện thoại (tránh tràn). */}
        <div className="flex-1 lg:hidden" />
        <div className="hidden flex-1 items-center gap-1 py-1 lg:flex">
          {links.map(({ to, key }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                clsx(
                  // Màn 1024–1279px chật: thu khoảng đệm để nút Đăng nhập không bị tràn.
                  'whitespace-nowrap rounded-full border-2 px-2.5 py-1.5 text-sm font-bold transition-colors xl:px-3.5',
                  isActive
                    ? 'border-ink bg-coral text-ink shadow-block-sm'
                    : 'border-transparent text-ink-soft hover:bg-brick-soft hover:text-ink',
                )
              }
            >
              {t(key)}
            </NavLink>
          ))}
          <ToolsMenu variant="navbar" />
        </div>

        <QuickSearch />

        <button
          type="button"
          onClick={toggleTheme}
          title={theme === 'dark' ? t('common.theme_light') : t('common.theme_dark')}
          aria-label={theme === 'dark' ? t('common.theme_light') : t('common.theme_dark')}
          className="btn px-2.5 py-1.5 text-sm"
        >
          {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
        </button>

        <button type="button" onClick={toggleLang} title={t('common.toggle_lang')} className="btn px-2.5 py-1.5 text-sm">
          <Languages size={16} />
          {i18n.language === 'vi' ? 'VI' : 'EN'}
        </button>

        {loading ? (
          <div className="flex items-center gap-2" aria-busy="true" aria-label={t('common.loading')}>
            <div className="h-8 w-8 animate-pulse rounded-full border-2 border-line bg-line/40" />
            <div className="hidden h-4 w-20 animate-pulse rounded-full bg-line md:block" />
          </div>
        ) : user ? (
          <UserMenu user={user} onLogout={handleLogout} />
        ) : (
          <Link to="/login" className="btn btn-primary px-3 py-1.5 text-sm">
            <LogIn size={16} />
            <span className="hidden md:inline">{t('common.login')}</span>
          </Link>
        )}
      </nav>
    </header>
  )
}
