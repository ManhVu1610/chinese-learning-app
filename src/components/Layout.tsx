import { Suspense, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { Outlet, useLocation } from 'react-router-dom'
import Footer from './Footer'
import Navbar, { MobileTabBar } from './Navbar'

function PageLoading() {
  const { t } = useTranslation()
  return <p className="box mx-auto mt-10 max-w-sm p-6 text-center text-ink-soft">{t('common.loading')}</p>
}

export default function Layout() {
  const { pathname, hash } = useLocation()
  // Mở trang mới luôn bắt đầu từ đầu trang (trừ khi có #mục).
  useEffect(() => {
    if (!hash) window.scrollTo(0, 0)
  }, [pathname, hash])
  return (
    <div className="min-h-screen bg-paper text-ink print:min-h-0 print:bg-white">
      <div className="print:hidden">
        <Navbar />
      </div>
      {/* min-h: giữ chân trang dưới màn hình trong lúc trang đang tải, tránh nhảy bố cục (CLS). */}
      <main className="min-h-svh pt-22 print:min-h-0 print:p-0">
        {/* Trang tải lazy: giữ thanh điều hướng, chỉ phần nội dung hiện "Đang tải". */}
        <Suspense fallback={<PageLoading />}>
          <Outlet />
        </Suspense>
      </main>
      <Footer />
      <div className="print:hidden">
        <MobileTabBar />
      </div>
    </div>
  )
}
