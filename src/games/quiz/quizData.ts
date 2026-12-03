import { commonRadicals } from '../../data/radicals'
import { loadDictionary } from '../../data/dictionary'
import type { VocabSet } from '../../types'
import { shuffle } from '../util'
import { loadTopics, type Topic } from '../solitaireEngine'

/**
 * Dữ liệu của Quiz từ vựng (Tết cổ phong). Mọi nguồn được đưa về cùng một dạng QuizWord:
 *  - public/games/quiz-words.json: từ mẫu (≥ 60 từ HSK 1–2), sửa / thêm tay được, xem _readme trong tệp;
 *  - public/games/topics.json: 600 chủ đề HSK 1–6 (tab Khoá học), chủ đề được xếp vào 27 nhóm theo tên;
 *  - từ điển HSK 1–6 (tab Cấp HSK), 50 bộ thủ thường dùng (tab Bộ thủ), các bộ trong Sổ tay (tab Bộ từ).
 */

export interface QuizWord {
  id: string
  hanzi: string
  pinyin: string
  meaningVi: string
  /** 1–9; 0 = không rõ (từ sổ tay tự nhập) */
  hsk: number
  /** slug trong TOPICS */
  topic?: string
  radical?: string
  /** hsk1..hsk9 */
  course?: string
  wordSet?: string
  /** loại từ (Danh từ, Động từ…) */
  type?: string
}

export type SourceKind = 'hsk' | 'topic' | 'radical' | 'course' | 'set'
export const SOURCE_KINDS: SourceKind[] = ['hsk', 'topic', 'radical', 'course', 'set']

/** 27 chủ đề (slug, tên Việt, tên Anh, từ khoá trong tên chủ đề của topics.json). Thứ tự = thứ tự ưu tiên khi xếp nhóm. */
export const TOPICS: { slug: string; vi: string; en: string; keys: string[] }[] = [
  { slug: 'gia-dinh', vi: 'Gia đình', en: 'Family', keys: ['gia đình', 'người thân', 'hôn nhân', 'nuôi dạy', 'thế hệ', 'giai đoạn của cuộc đời'] },
  { slug: 'ban-be', vi: 'Bạn bè & Quan hệ', en: 'Friends & relationships', keys: ['bạn bè', 'tình bạn', 'mối quan hệ', 'tình yêu', 'hẹn hò', 'xã giao', 'lời mời', 'tiệc', 'đưa đón', 'tình cảm'] },
  { slug: 'co-the', vi: 'Cơ thể & Sức khoẻ', en: 'Body & health', keys: ['cơ thể', 'sức khỏe', 'vệ sinh', 'ngoại hình', 'trang điểm', 'răng miệng', 'dưỡng sinh', 'vóc dáng'] },
  { slug: 'benh-vien', vi: 'Bệnh viện & Khám bệnh', en: 'Hospital & check-ups', keys: ['bệnh', 'khám', 'thuốc', 'y tế', 'y học', 'triệu chứng'] },
  { slug: 'an-uong', vi: 'Ăn uống & Ẩm thực', en: 'Food & drink', keys: ['ăn', 'uống', 'món', 'trái cây', 'rau', 'thịt', 'đồ ngọt', 'bếp', 'nấu', 'gia vị', 'hạt', 'trà', 'bánh', 'hương vị', 'ẩm thực', 'dinh dưỡng'] },
  { slug: 'nha-hang', vi: 'Nhà hàng & Quán ăn', en: 'Restaurants', keys: ['nhà hàng', 'quán ăn', 'gọi món', 'đường phố', 'bàn tiệc'] },
  { slug: 'mua-sam', vi: 'Mua sắm', en: 'Shopping', keys: ['mua sắm', 'mặc cả', 'cửa hàng', 'chợ', 'tiêu dùng', 'mua bán', 'thương mại'] },
  { slug: 'quan-ao', vi: 'Quần áo & Thời trang', en: 'Clothes & fashion', keys: ['quần áo', 'trang phục', 'thời trang', 'phụ kiện', 'vải', 'ăn mặc'] },
  { slug: 'nha-cua', vi: 'Nhà cửa & Đồ dùng', en: 'Home & household', keys: ['nhà', 'đồ đạc', 'gia dụng', 'phòng', 'dọn dẹp', 'dụng cụ', 'kiến trúc', 'nội thất', 'đồ dùng cá nhân', 'chất liệu', 'vật liệu', 'may vá', 'giặt', 'không gian sống'] },
  { slug: 'truong-hoc', vi: 'Trường học & Học tập', en: 'School & study', keys: ['trường', 'học', 'lớp', 'thi cử', 'môn', 'giáo dục', 'sinh viên', 'đọc sách', 'thư viện', 'ngoại ngữ', 'nghiên cứu', 'ngoại khóa'] },
  { slug: 'cong-viec', vi: 'Công việc & Văn phòng', en: 'Work & office', keys: ['công việc', 'văn phòng', 'nghề', 'công sở', 'phỏng vấn', 'doanh nghiệp', 'kinh doanh', 'sự nghiệp', 'nhân sự', 'đàm phán', 'khách hàng', 'làm việc', 'khởi nghiệp', 'quản trị', 'chức vụ', 'hợp tác', 'chuyên môn'] },
  { slug: 'tien-bac', vi: 'Tiền bạc & Ngân hàng', en: 'Money & banking', keys: ['tiền', 'ngân hàng', 'tài chính', 'kinh tế', 'đầu tư', 'giá cả', 'thị trường', 'thanh toán'] },
  { slug: 'du-lich', vi: 'Du lịch', en: 'Travel', keys: ['du lịch', 'tham quan', 'khám phá', 'cắm trại', 'di sản', 'lữ hành', 'kỳ nghỉ'] },
  { slug: 'giao-thong', vi: 'Giao thông & Di chuyển', en: 'Transport', keys: ['giao thông', 'phương tiện', 'chỉ đường', 'hỏi đường', 'di chuyển', 'tàu', 'xe', 'phương hướng', 'vị trí', 'sân bay', 'máy bay', 'vận tải', 'đô thị'] },
  { slug: 'khach-san', vi: 'Khách sạn & Lưu trú', en: 'Hotels & lodging', keys: ['khách sạn', 'thuê nhà', 'tìm phòng', 'đặt phòng', 'ký túc xá'] },
  { slug: 'thoi-tiet', vi: 'Thời tiết & Mùa', en: 'Weather & seasons', keys: ['thời tiết', 'mùa', 'khí hậu', 'thiên tai'] },
  { slug: 'thoi-gian', vi: 'Thời gian & Lịch', en: 'Time & calendar', keys: ['thời gian', 'ngày', 'tháng', 'giờ', 'thứ trong tuần', 'buổi', 'trình tự', 'sinh hoạt hàng ngày', 'tương lai'] },
  { slug: 'giai-tri', vi: 'Giải trí & Sở thích', en: 'Leisure & hobbies', keys: ['giải trí', 'sở thích', 'phim', 'âm nhạc', 'nghệ thuật', 'nhiếp ảnh', 'truyền hình', 'văn học', 'sân khấu', 'cuối tuần', 'thẩm mỹ'] },
  { slug: 'the-thao', vi: 'Thể thao', en: 'Sports', keys: ['thể thao', 'thể dục', 'sức bền', 'rèn luyện'] },
  { slug: 'cong-nghe', vi: 'Công nghệ & Internet', en: 'Technology & Internet', keys: ['công nghệ', 'internet', 'mạng', 'điện thoại', 'liên lạc', 'dữ liệu', 'trí tuệ nhân tạo', 'thiết bị', 'truyền thông', 'tin tức', 'báo chí', 'đời sống số', 'tra cứu', 'khoa học'] },
  { slug: 'cam-xuc', vi: 'Cảm xúc & Tính cách', en: 'Feelings & personality', keys: ['cảm xúc', 'tâm trạng', 'tính cách', 'tâm lý', 'tự tin', 'lo âu', 'thái độ', 'nội tâm', 'ngạc nhiên', 'khí chất', 'tinh thần', 'động lực'] },
  { slug: 'dong-vat', vi: 'Động vật', en: 'Animals', keys: ['động vật', 'côn trùng', 'thú cưng', 'chim', 'gia cầm', 'thủy sinh', 'vật nuôi', 'trang trại'] },
  { slug: 'thien-nhien', vi: 'Thiên nhiên & Môi trường', en: 'Nature & environment', keys: ['thiên nhiên', 'cảnh quan', 'môi trường', 'sinh thái', 'hoa', 'cây', 'năng lượng', 'tài nguyên', 'nông nghiệp', 'địa lý', 'sống xanh', 'phát triển xanh'] },
  { slug: 'le-hoi', vi: 'Lễ hội & Phong tục', en: 'Festivals & customs', keys: ['lễ', 'tết', 'phong tục', 'chúc', 'văn hóa', 'lịch sử', 'truyền thống', 'dân gian', 'sinh nhật'] },
  { slug: 'hanh-chinh', vi: 'Hành chính & Pháp luật', en: 'Admin & law', keys: ['hành chính', 'pháp luật', 'luật', 'cảnh sát', 'an ninh', 'bưu', 'giấy tờ', 'hỏa hoạn', 'an toàn', 'khẩn cấp', 'quy tắc', 'chính sách', 'pháp lý', 'hiến pháp', 'chính trị', 'xã hội', 'tình nguyện'] },
  { slug: 'so-dem', vi: 'Số đếm & Số lượng', en: 'Numbers & quantities', keys: ['số đếm', 'lượng từ', 'đo lường', 'phép tính', 'tỷ lệ', 'hình học', 'số lượng', 'số thứ tự'] },
  { slug: 'co-ban', vi: 'Từ cơ bản & Hư từ', en: 'Basic & function words', keys: [] },
]
export const topicLabel = (slug: string | undefined, en = false) => {
  const tp = TOPICS.find((x) => x.slug === slug)
  return tp ? (en ? tp.en : tp.vi) : ''
}

/** Chủ đề ngữ pháp (Động từ, Liên từ…), chào hỏi, giao tiếp chung → "Từ cơ bản & Hư từ". */
const GRAMMAR =
  /^(đại từ|chào hỏi|giới thiệu bản thân|từ để hỏi|phó từ|động từ|tính từ|liên từ|giới từ|cấu trúc|phủ định|chỉ định|bổ ngữ|thành ngữ|các cặp từ|so sánh|giao tiếp|biểu đạt|các từ chỉ|tổng hợp|tổng kết)/

/** Xếp một chủ đề của topics.json (theo tên tiếng Việt) vào 1 trong 27 nhóm. */
export function topicSlugFor(name: string): string {
  const n = name.toLowerCase()
  if (/^(số đếm|lượng từ|đơn vị đo|số lượng)/.test(n)) return 'so-dem'
  if (/^tính từ miêu tả tính cách/.test(n)) return 'cam-xuc'
  if (/^(giao tiếp qua điện thoại)/.test(n)) return 'cong-nghe'
  if (GRAMMAR.test(n)) return 'co-ban'
  for (const tp of TOPICS) if (tp.keys.some((k) => n.includes(k))) return tp.slug
  return 'co-ban'
}

/** 9 khoá học (HSK 7–9 chưa có dữ liệu: bấm Bắt đầu sẽ báo chưa đủ từ). */
export const COURSES = [
  { id: 'hsk1', vi: 'HSK 1 — Làm quen', en: 'HSK 1 — Getting started' },
  { id: 'hsk2', vi: 'HSK 2 — Giao tiếp cơ bản', en: 'HSK 2 — Basic conversation' },
  { id: 'hsk3', vi: 'HSK 3 — Diễn đạt trôi chảy', en: 'HSK 3 — Speaking smoothly' },
  { id: 'hsk4', vi: 'HSK 4 — Tiến bộ rõ rệt', en: 'HSK 4 — Clear progress' },
  { id: 'hsk5', vi: 'HSK 5 — Diễn đạt đa dạng', en: 'HSK 5 — Varied expression' },
  { id: 'hsk6', vi: 'HSK 6 — Trôi chảy nâng cao', en: 'HSK 6 — Advanced fluency' },
  { id: 'hsk7', vi: 'HSK 7 — Học thuật & báo chí', en: 'HSK 7 — Academic & press' },
  { id: 'hsk8', vi: 'HSK 8 — Chuyên sâu', en: 'HSK 8 — In depth' },
  { id: 'hsk9', vi: 'HSK 9 — Thành thạo', en: 'HSK 9 — Mastery' },
]

/** 50 bộ thủ thường dùng để chọn ở tab Bộ thủ. */
export const RADICALS = commonRadicals.map((r) => ({ id: r.radical, label: `${r.radical} · ${r.han_viet}`, forms: [r.radical, ...r.variants] }))

export interface QuizBank {
  /** tab Cấp HSK: từ điển HSK 1–6 */
  dictionary: QuizWord[]
  /** tab Khoá học / Chủ đề: tài liệu chủ đề + từ mẫu */
  course: QuizWord[]
  /** tab Bộ thủ: từ ví dụ của 50 bộ thủ + từ mẫu có radical */
  radical: QuizWord[]
  /** các bộ mẫu trong quiz-words.json */
  sampleSets: { id: string; name: string }[]
  sample: QuizWord[]
  /** mọi từ (bỏ trùng chữ Hán), dùng để tìm đáp án gây nhiễu */
  all: QuizWord[]
}

interface SampleFile {
  wordSets?: Record<string, string>
  words: QuizWord[]
}

let bankLoading: Promise<QuizBank> | null = null

export function loadQuizBank(): Promise<QuizBank> {
  bankLoading ??= Promise.all([
    fetch('/games/quiz-words.json')
      .then((r) => r.json() as Promise<SampleFile | QuizWord[]>)
      .catch(() => ({ words: [] }) as SampleFile),
    loadTopics().catch(() => [] as Topic[]),
    loadDictionary().catch(() => []),
  ]).then(([rawSample, topics, dict]) => {
    const file: SampleFile = Array.isArray(rawSample) ? { words: rawSample } : rawSample
    const sample = (file.words ?? []).filter((w) => w?.hanzi && w.meaningVi)

    const typeOf = new Map<string, string>()
    const hskOf = new Map<string, number>()
    for (const w of sample) if (w.type) typeOf.set(w.hanzi, w.type)
    for (const w of dict) {
      if (w.word_type && !typeOf.has(w.hanzi)) typeOf.set(w.hanzi, w.word_type)
      if (!hskOf.has(w.hanzi)) hskOf.set(w.hanzi, w.hsk_level)
    }

    // Khoá học = từ mẫu + tài liệu chủ đề (mỗi chủ đề được xếp vào một trong 27 nhóm).
    const course: QuizWord[] = [...sample]
    const topicOf = new Map<string, string>(sample.filter((w) => w.topic).map((w) => [w.hanzi, w.topic!]))
    for (const tp of topics) {
      const slug = topicSlugFor(tp.vi)
      for (const [hanzi, pinyin, vi] of tp.words) {
        if (!hanzi || !vi) continue
        course.push({ id: `t${tp.id}-${hanzi}`, hanzi, pinyin, meaningVi: vi, hsk: tp.hsk, topic: slug, course: `hsk${tp.hsk}`, type: typeOf.get(hanzi) })
        if (!topicOf.has(hanzi)) topicOf.set(hanzi, slug)
      }
    }

    const dictionary: QuizWord[] = dict.map((w) => ({
      id: `d${w.id}`,
      hanzi: w.hanzi,
      pinyin: w.pinyin,
      meaningVi: w.meaning_vi,
      hsk: w.hsk_level,
      topic: topicOf.get(w.hanzi),
      course: `hsk${w.hsk_level}`,
      type: w.word_type || undefined,
    }))

    const radical: QuizWord[] = sample.filter((w) => w.radical)
    for (const r of commonRadicals)
      for (const ex of r.examples)
        radical.push({
          id: `r${r.id}-${ex.hanzi}`,
          hanzi: ex.hanzi,
          pinyin: ex.pinyin,
          meaningVi: ex.meaning_vi,
          hsk: hskOf.get(ex.hanzi) ?? 0,
          topic: topicOf.get(ex.hanzi),
          radical: r.radical,
          type: typeOf.get(ex.hanzi),
        })

    const seen = new Set<string>()
    const all = [...sample, ...dictionary, ...course, ...radical].filter((w) => !seen.has(w.hanzi) && !!seen.add(w.hanzi))
    const sampleSets = Object.entries(file.wordSets ?? {}).map(([id, name]) => ({ id, name }))
    for (const w of sample) if (w.wordSet && !sampleSets.some((s) => s.id === w.wordSet)) sampleSets.push({ id: w.wordSet, name: w.wordSet })
    return { dictionary, course, radical, sampleSets, sample, all }
  })
  return bankLoading
}

/** Từ trong một bộ của Sổ tay → QuizWord. */
export const fromNotebook = (s: VocabSet): QuizWord[] =>
  s.words.map((w) => ({
    id: `n${s.id}-${w.id}`,
    hanzi: w.hanzi,
    pinyin: w.pinyin,
    meaningVi: w.meaning_vi,
    hsk: w.custom ? 0 : w.hsk_level,
    wordSet: s.id,
    type: w.word_type || w.word_types?.[0],
  }))

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[\s,.;:()（）、/]+/g, ' ')
    .trim()
const hanChars = (s: string) => [...s].filter((c) => /\p{Script=Han}/u.test(c))

/**
 * 3 đáp án "dễ nhầm" cho một từ, theo thứ tự ưu tiên:
 *  1. chung chữ Hán (吃 / 吃饭 / 做饭; 右边 / 左边 / 后边; 水 / 水果): chung nhiều chữ, cùng độ dài, gần cấp thì trước;
 *  2. cùng chủ đề hoặc cùng cấp HSK (trong bộ đang chơi trước, rồi toàn bộ);
 *  3. cùng loại từ hoặc cùng số chữ;
 *  4. ngẫu nhiên trong toàn bộ từ vựng.
 * Không trùng chữ Hán / nghĩa với đáp án đúng và với nhau.
 */
export function pickDistractors(answer: QuizWord, pool: QuizWord[], all: QuizWord[]): QuizWord[] {
  const aChars = new Set(hanChars(answer.hanzi))
  const aMeaning = norm(answer.meaningVi)
  const len = aChars.size
  const out: QuizWord[] = []
  // Các nghĩa tách theo ; , / — đáp án nhiễu không được trùng nghĩa nào của đáp án đúng (vd 回 "trở về" với 回到 "trở về; quay lại").
  const senses = (s: string) => s.split(/[;,/、，；]/).map(norm).filter(Boolean)
  const aSenses = new Set(senses(answer.meaningVi))
  const ok = (w: QuizWord) =>
    w.hanzi !== answer.hanzi &&
    !!w.meaningVi &&
    norm(w.meaningVi) !== aMeaning &&
    !senses(w.meaningVi).some((x) => aSenses.has(x)) &&
    !out.some((o) => o.hanzi === w.hanzi || norm(o.meaningVi) === norm(w.meaningVi))
  const take = (list: QuizWord[]) => {
    for (const w of list) {
      if (out.length >= 3) return
      if (ok(w)) out.push(w)
    }
  }

  // 1. Chung chữ Hán.
  const shared: { w: QuizWord; s: number }[] = []
  for (const w of [...pool, ...all]) {
    const c = hanChars(w.hanzi)
    if (c.length > 4) continue
    // chỉ lấy từ gần cấp (±1) để không lẫn từ quá khó vào câu dễ
    if (answer.hsk && w.hsk && Math.abs(w.hsk - answer.hsk) > 1) continue
    const common = c.filter((x) => aChars.has(x)).length
    if (!common) continue
    shared.push({ w, s: common * 4 + (c.length === len ? 2 : 0) + (w.hsk && Math.abs(w.hsk - answer.hsk) <= 1 ? 1.5 : 0) + Math.random() })
  }
  take(shared.sort((a, b) => b.s - a.s).map((x) => x.w))

  // 2. Cùng chủ đề / cùng cấp.
  const sameTopic = (w: QuizWord) => !!answer.topic && w.topic === answer.topic
  const sameLevel = (w: QuizWord) => answer.hsk > 0 && w.hsk === answer.hsk
  take(shuffle(pool.filter(sameTopic)))
  take(shuffle(pool.filter(sameLevel)))
  take(shuffle(all.filter((w) => sameTopic(w) && (sameLevel(w) || !answer.hsk))))

  // 3. Cùng loại từ / cùng độ dài.
  const alike = (w: QuizWord) => (!!answer.type && w.type === answer.type) || hanChars(w.hanzi).length === len
  take(shuffle(pool.filter(alike)))
  take(shuffle(all.filter((w) => alike(w) && (sameLevel(w) || sameTopic(w)))))

  // 4. Ngẫu nhiên.
  take(shuffle(pool))
  take(shuffle(all))
  return out
}
