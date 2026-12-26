import { lazy, Suspense } from 'react'
import { useTranslation } from 'react-i18next'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import { AuthProvider } from './contexts/AuthContext'
import Home from './pages/Home'

const Vocabulary = lazy(() => import('./pages/Vocabulary'))
const Flashcard = lazy(() => import('./pages/Flashcard'))
const Test = lazy(() => import('./pages/Test'))
const Login = lazy(() => import('./pages/Login'))

// Các trang công cụ có dữ liệu lớn: chỉ tải khi mở.
// Bảng Pinyin tạm ẩn (sắp có), mã và dữ liệu giữ nguyên: pages/Pinyin.tsx
// const Pinyin = lazy(() => import('./pages/Pinyin'))
const Radicals = lazy(() => import('./pages/Radicals'))
const Dictionary = lazy(() => import('./pages/Dictionary'))
const Notebook = lazy(() => import('./pages/Notebook'))
const NotebookSet = lazy(() => import('./pages/NotebookSet'))
const Worksheet = lazy(() => import('./pages/Worksheet'))
const Grammar = lazy(() => import('./pages/Grammar'))
const Analyze = lazy(() => import('./pages/Analyze'))
const TextTool = lazy(() => import('./pages/TextTool'))
const Listening = lazy(() => import('./pages/Listening'))
const Speaking = lazy(() => import('./pages/Speaking'))
const Typing = lazy(() => import('./pages/Typing'))
const Mixed = lazy(() => import('./pages/Mixed'))
const Shadowing = lazy(() => import('./pages/Shadowing'))
const ShadowingLesson = lazy(() => import('./pages/ShadowingLesson'))
const Notes = lazy(() => import('./pages/Notes'))
const StrokeOrder = lazy(() => import('./pages/StrokeOrder'))
const Games = lazy(() => import('./pages/Games'))
const Stories = lazy(() => import('./pages/Stories'))
const StoryReader = lazy(() => import('./pages/StoryReader'))
const Courses = lazy(() => import('./pages/Courses'))
const CourseDetail = lazy(() => import('./pages/CourseDetail'))
const Lesson = lazy(() => import('./pages/Lesson'))
const Progress = lazy(() => import('./pages/Progress'))
const Placement = lazy(() => import('./pages/Placement'))
const ComingSoon = lazy(() => import('./components/ComingSoon'))
const Terms = lazy(() => import('./pages/legal/Terms'))
const Privacy = lazy(() => import('./pages/legal/Privacy'))
const DeleteAccount = lazy(() => import('./pages/legal/DeleteAccount'))
const Status = lazy(() => import('./pages/legal/Status'))

function PageLoading() {
  const { t } = useTranslation()
  return <p className="box mx-auto mt-10 max-w-sm p-6 text-center text-ink-soft">{t('common.loading')}</p>
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Suspense fallback={<PageLoading />}>
          <Routes>
            <Route path="/" element={<Layout />}>
              <Route index element={<Home />} />
              <Route path="courses" element={<Courses />} />
              <Route path="courses/:courseId" element={<CourseDetail />} />
              <Route path="courses/:courseId/:lessonId" element={<Lesson />} />
              <Route path="progress" element={<Progress />} />
              <Route path="placement" element={<Placement />} />
              <Route path="vocabulary" element={<Vocabulary />} />
              <Route path="flashcard" element={<Flashcard />} />
              <Route path="test/*" element={<Test />} />
              <Route path="login" element={<Login />} />
              <Route path="pinyin" element={<ComingSoon feature="pinyin" />} />
              <Route path="radicals" element={<Radicals />} />
              <Route path="dictionary" element={<Dictionary />} />
              <Route path="notebook" element={<Notebook />} />
              <Route path="notebook/:id" element={<NotebookSet />} />
              <Route path="worksheet" element={<Worksheet />} />
              <Route path="worksheet/:template" element={<Worksheet />} />
              <Route path="grammar" element={<Grammar />} />
              <Route path="analyze" element={<Analyze />} />
              <Route path="text" element={<TextTool />} />
              <Route path="listening" element={<Listening />} />
              <Route path="speaking" element={<Speaking />} />
              <Route path="typing" element={<Typing />} />
              <Route path="mixed" element={<Mixed />} />
              <Route path="notes" element={<Notes />} />
              <Route path="strokes" element={<StrokeOrder />} />
              <Route path="games" element={<Games />} />
              <Route path="games/:game" element={<Games />} />
              <Route path="stories" element={<Stories />} />
              <Route path="stories/:id" element={<StoryReader />} />
              <Route path="shadowing" element={<Shadowing />} />
              <Route path="shadowing/:id" element={<ShadowingLesson />} />
              <Route path="dieu-khoan" element={<Terms />} />
              <Route path="chinh-sach-bao-mat" element={<Privacy />} />
              <Route path="xoa-tai-khoan" element={<DeleteAccount />} />
              <Route path="trang-thai" element={<Status />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </Suspense>
      </BrowserRouter>
    </AuthProvider>
  )
}
