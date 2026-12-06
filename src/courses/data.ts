/**
 * Dữ liệu phần Khóa học.
 *  - Danh mục 9 khóa, 4 module, lộ trình bài: src/data/courses/courses.json (nhỏ, nhập thẳng).
 *  - Nội dung từng bài: public/courses/lessons/<id>.json, chỉ tải khi mở bài.
 *    Id bài = <khóa>-<module>-<số bài 2 chữ số>, vd hsk1-grammar-listen-01.
 * Bài nào chưa có file nội dung thì hiện "Đang soạn".
 */
import raw from '../data/courses/courses.json'
import ready from '../data/courses/ready.json'

export type StageId = 'foundation' | 'communication' | 'advanced' | 'academic'
export type ModuleId = 'grammar-listen' | 'speaking' | 'reading' | 'writing'

export interface Stage {
  id: StageId
  name: string
  levels: number[]
}
export interface ModuleInfo {
  id: ModuleId
  name: string
  short: string
}
export interface Course {
  id: string
  level: number
  stage: StageId
  title: string
  desc: string
  lessons: number
  words: number
  hours: number
  modules: Record<ModuleId, number>
}
export interface PathLesson {
  id: string
  number: number
  title: string
  grammar: string
  items: number
  minutes: number
  xp: number
}

export interface Line {
  speaker: string
  hanzi: string
  pinyin: string
  vi: string
}
export interface Sentence {
  hanzi: string
  pinyin: string
  vi: string
}
export interface LessonVocab {
  hanzi: string
  pinyin: string
  hanViet: string
  pos: string
  vi: string
  example?: Sentence
}
export type Exercise =
  | { type: 'listen-choice'; prompt: string; audio: string; options: string[]; answer: number; explain: string }
  | { type: 'choice'; prompt: string; options: string[]; answer: number; explain: string }
  | { type: 'fill'; prompt: string; before: string; after: string; options: string[]; answer: number; vi: string; explain: string }
  | { type: 'order'; prompt: string; tokens: string[]; vi: string; explain: string }
  | { type: 'match'; prompt: string; pairs: [string, string][]; explain: string }
  | { type: 'pinyin'; prompt: string; hanzi: string; answer: string; vi: string; explain: string }
  | { type: 'shadow'; prompt: string; hanzi: string; pinyin: string; vi: string }

export interface LessonData {
  id: string
  course: string
  module: ModuleId
  number: number
  title: string
  desc: string
  grammar: string
  minutes: number
  xp: number
  speakers: Record<string, { name: string; hanViet: string; color: string }>
  dialogue: Line[]
  lecture: string[]
  grammarPoints: { title: string; formula: string; examples: Sentence[] }[]
  notes: string[]
  vocab: LessonVocab[]
  exercises: Exercise[]
}

export const stages = raw.stages as Stage[]
export const modules = raw.modules as ModuleInfo[]
export const courses = raw.courses as Course[]

/**
 * Các bài đã có nội dung (có file trong public/courses/lessons).
 * Danh sách nằm ở src/data/courses/ready.json; thêm bài mới: thêm file bài và id vào đó.
 */
export const READY_LESSONS = new Set<string>(ready as string[])

/** Khóa chưa có bài nào sẵn sàng thì hiện là "Sắp có". */
export const isCourseComingSoon = (courseId: string) => ![...READY_LESSONS].some((id) => id.startsWith(`${courseId}-`))

export const courseById = (id?: string) => courses.find((c) => c.id === id)
export const stageById = (id: StageId) => stages.find((s) => s.id === id)!
export const moduleById = (id: string) => modules.find((m) => m.id === id)

export const lessonId = (course: string, module: string, n: number) => `${course}-${module}-${String(n).padStart(2, '0')}`

/** Màu nền theo chặng và theo kỹ năng (token Tailwind của app). */
export const stageColor: Record<StageId, string> = {
  foundation: 'bg-sage',
  communication: 'bg-sky',
  advanced: 'bg-sand',
  academic: 'bg-lilac',
}
export const moduleColor: Record<ModuleId, string> = {
  'grammar-listen': 'bg-sky',
  speaking: 'bg-apricot',
  reading: 'bg-sage',
  writing: 'bg-coral',
}

const paths = raw.paths as unknown as Record<string, [string, string, number][]>
const extras = raw.extras as unknown as Record<string, [string, number][]>

/** Danh sách bài của một module (chỉ module đã lên lộ trình mới có). */
export function modulePath(course: string, module: ModuleId): PathLesson[] {
  return (paths[`${course}/${module}`] ?? []).map(([title, grammar, items], i) => ({
    id: lessonId(course, module, i + 1),
    number: i + 1,
    title,
    grammar,
    items,
    minutes: 12,
    xp: 15,
  }))
}

/** Các bài "Từ vựng mở rộng" ngoài lộ trình. */
export const courseExtras = (course: string) => (extras[course] ?? []).map(([title, words]) => ({ title, words }))

/** Mọi bài đã lên lộ trình (để tìm bài kế tiếp, tên bài…). */
export function findPathLesson(id: string) {
  for (const key of Object.keys(paths)) {
    const [course, module] = key.split('/') as [string, ModuleId]
    const list = modulePath(course, module)
    const i = list.findIndex((l) => l.id === id)
    if (i >= 0) return { course, module, lesson: list[i], next: list[i + 1] as PathLesson | undefined, list }
  }
  return null
}

const lessonCache = new Map<string, Promise<LessonData | null>>()
export function loadLesson(id: string): Promise<LessonData | null> {
  let p = lessonCache.get(id)
  if (!p) {
    p = fetch(`/courses/lessons/${id}.json`)
      .then((r) => (r.ok ? (r.json() as Promise<LessonData>) : null))
      .catch(() => null)
    lessonCache.set(id, p)
  }
  return p
}
