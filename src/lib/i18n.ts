import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import vi from '../locales/vi.json'
import gamesVi from '../locales/games.vi.json'
import examVi from '../locales/exam.vi.json'

const savedLang = localStorage.getItem('lang') === 'en' ? 'en' : 'vi'

// Tiếng Việt nằm sẵn trong bundle; tiếng Anh chỉ tải khi cần.
// Chữ của mục Trò chơi (khoá game.*) và Kiểm tra (khoá exam.*) để ở tệp riêng.
let enLoading: Promise<void> | null = null
export function loadEnglish(): Promise<void> {
  enLoading ??= Promise.all([
    import('../locales/en.json'),
    import('../locales/games.en.json'),
    import('../locales/exam.en.json'),
  ]).then(([en, gamesEn, examEn]) => {
    i18n.addResourceBundle('en', 'translation', { ...en.default, game: gamesEn.default, exam: examEn.default }, true, true)
  })
  return enLoading
}

/** Đổi ngôn ngữ: tải gói tiếng Anh trước nếu chưa có. */
export async function setLanguage(lng: 'vi' | 'en') {
  if (lng === 'en') await loadEnglish()
  await i18n.changeLanguage(lng)
}

i18n.use(initReactI18next).init({
  resources: {
    vi: { translation: { ...vi, game: gamesVi, exam: examVi } },
  },
  lng: 'vi',
  fallbackLng: 'vi',
  interpolation: { escapeValue: false },
})

if (savedLang === 'en') void setLanguage('en')

i18n.on('languageChanged', (lng) => localStorage.setItem('lang', lng))

export default i18n
