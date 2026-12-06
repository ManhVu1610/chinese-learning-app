import clsx from 'clsx'
import { RefreshCw } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { serviceChecks, type ServiceState } from '../../lib/systemStatus'

const LABEL: Record<ServiceState, string> = {
  checking: 'Đang kiểm tra…',
  ok: 'Hoạt động bình thường',
  down: 'Không kết nối được',
  off: 'Chưa bật',
}
const DOT: Record<ServiceState, string> = {
  checking: 'bg-ink-muted animate-pulse',
  ok: 'bg-[#3fa56b]',
  down: 'bg-brick',
  off: 'bg-ink-muted',
}

/** Trang trạng thái hệ thống: kiểm tra trực tiếp từ trình duyệt của người dùng tới từng dịch vụ. */
export default function Status() {
  const [states, setStates] = useState<Record<string, ServiceState>>({})
  const [checkedAt, setCheckedAt] = useState<Date | null>(null)

  const runAll = useCallback(() => {
    setStates(Object.fromEntries(serviceChecks.map((c) => [c.key, 'checking'])))
    Promise.all(
      serviceChecks.map((c) => c.run().then((s) => setStates((prev) => ({ ...prev, [c.key]: s })))),
    ).then(() => setCheckedAt(new Date()))
  }, [])
  useEffect(runAll, [runAll])

  const values = serviceChecks.map((c) => states[c.key] ?? 'checking')
  const overall: ServiceState = values.includes('checking') ? 'checking' : values.includes('down') ? 'down' : 'ok'

  return (
    <article className="mx-auto max-w-3xl px-4 py-8">
      <nav aria-label="Đường dẫn" className="text-sm text-ink-soft">
        <Link to="/" className="hover:text-brick hover:underline">
          Trang chủ
        </Link>{' '}
        › Trạng thái hệ thống
      </nav>
      <h1 className="mt-3 text-3xl font-extrabold">Trạng thái hệ thống</h1>

      <div
        className={clsx(
          'box mt-5 flex flex-wrap items-center gap-3 p-5',
          overall === 'ok' ? 'bg-sage/60' : overall === 'down' ? 'bg-brick-soft' : '',
        )}
        role="status"
        aria-live="polite"
      >
        <span aria-hidden="true" className={clsx('h-3 w-3 rounded-full', DOT[overall])} />
        <p className="flex-1 text-lg font-extrabold">
          {overall === 'checking'
            ? 'Đang kiểm tra các dịch vụ…'
            : overall === 'ok'
              ? 'Mọi dịch vụ đang hoạt động bình thường'
              : 'Một số dịch vụ đang gặp sự cố'}
        </p>
        <button type="button" onClick={runAll} disabled={overall === 'checking'} className="btn px-3 py-1.5 text-sm">
          <RefreshCw size={15} className={overall === 'checking' ? 'animate-spin' : ''} />
          Kiểm tra lại
        </button>
      </div>

      <ul className="box mt-4 divide-y-2 divide-line">
        {serviceChecks.map((c) => {
          const s = states[c.key] ?? 'checking'
          return (
            <li key={c.key} className="flex items-center gap-3 px-5 py-4">
              <span aria-hidden="true" className={clsx('h-2.5 w-2.5 shrink-0 rounded-full', DOT[s])} />
              <span className="min-w-0 flex-1">
                <span className="block font-bold">{c.name}</span>
                <span className="block text-sm text-ink-soft">{c.desc}</span>
              </span>
              <span className={clsx('text-sm font-semibold', s === 'down' ? 'text-brick' : 'text-ink-soft')}>{LABEL[s]}</span>
            </li>
          )
        })}
      </ul>

      <p className="mt-4 text-sm leading-relaxed text-ink-soft">
        Kết quả được kiểm tra trực tiếp từ trình duyệt và mạng của bạn
        {checkedAt && ` lúc ${checkedAt.toLocaleTimeString('vi-VN')}`}. Nếu chỉ một mình bạn thấy lỗi, hãy thử kiểm tra kết nối mạng
        hoặc tắt tiện ích chặn quảng cáo.
      </p>
    </article>
  )
}
