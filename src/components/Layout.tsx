import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import Footer from './Footer'
import Navbar, { MobileTabBar } from './Navbar'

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
      <main className="pt-22 print:p-0">
        <Outlet />
      </main>
      <Footer />
      <div className="print:hidden">
        <MobileTabBar />
      </div>
    </div>
  )
}
