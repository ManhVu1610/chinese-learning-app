import { Play } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import Page from '../../components/layout/Page'
import { Choice } from '../../components/practice/PracticeSetup'
import SfxToggle from '../../components/practice/SfxToggle'
import SettingsSection from '../../components/ui/SettingsSection'
import type { Word } from '../../types'
import { useWordPool, WordSourcePanel } from '../WordSource'
import type { Config } from './storage'

/** Màn cấu hình trước khi chơi, trong khung trang chung của app. Phần "Lấy từ" dùng chung với các trò khác (WordSource). */
export default function SetupCard({
  config,
  onChange,
  onStart,
  busy,
  error,
}: {
  config: Config
  onChange: (c: Config) => void
  onStart: (pool: Word[], label: string) => void
  busy: boolean
  error?: string
}) {
  const { t } = useTranslation()
  const set = (patch: Partial<Config>) => onChange({ ...config, ...patch })
  const data = useWordPool(config)
  const { pool, label } = data
  const rules = t('game.hanzi-write.rules', { returnObjects: true }) as string[]

  return (
    <Page
      feature="games"
      size="narrow"
      title={t('game.hanzi-write.name')}
      description={t('game.hanzi-write.intro')}
      crumbs={[{ label: t('game.hanzi-write.name') }]}
    >
      <div className="space-y-3">
        <SettingsSection title={t('game.how_to')} defaultOpen storageKey="howto_hanzi-write">
          <ul className="list-disc space-y-1 pl-5 text-sm text-ink-soft">{Array.isArray(rules) && rules.map((r, i) => <li key={i}>{r}</li>)}</ul>
        </SettingsSection>

        <WordSourcePanel value={config} onChange={(c) => onChange({ ...config, ...c })} data={data} storageKey="hw_source" />

        <SettingsSection title={t('practice.options')} storageKey="practice_options_hanzi-write">
          <div className="space-y-5">
            <Choice
              label="Độ khó"
              value={config.difficulty}
              onChange={(v) => set({ difficulty: v })}
              options={[
                { value: 'trace', label: 'Tô theo' },
                { value: 'faint', label: 'Nét mờ' },
                { value: 'blank', label: 'Tự viết' },
              ]}
            />
            <Choice
              label="Đếm ngược"
              value={config.countdown ? 'on' : 'off'}
              onChange={(v) => set({ countdown: v === 'on' })}
              options={[
                { value: 'on', label: 'Có' },
                { value: 'off', label: 'Không' },
              ]}
            />
            <Choice
              label="Hiện pinyin"
              value={config.pinyin ? 'on' : 'off'}
              onChange={(v) => set({ pinyin: v === 'on' })}
              options={[
                { value: 'on', label: 'Có' },
                { value: 'off', label: 'Không' },
              ]}
            />
            <SfxToggle className="rounded-2xl border-2 border-line px-3 py-2" />
          </div>
        </SettingsSection>

        <button type="button" disabled={busy || pool.length === 0} onClick={() => onStart(pool, label)} className="btn btn-accent w-full py-3">
          <Play size={18} />
          {busy ? t('common.loading') : `Bắt đầu · ${label}`}
        </button>
        {error && <p className="text-center text-sm text-brick">{error}</p>}
      </div>
    </Page>
  )
}
