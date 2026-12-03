/**
 * Nguồn từ cho trò "Luyện viết chữ Hán".
 *  - Cấp HSK: từ điển HSK 1–6 của app (data-src/hsk, nhập từ Learn).
 *  - Chủ đề / Khoá học: 600 bài theo chủ đề trong public/games/topics.json (dùng chung với các trò khác),
 *    mỗi bài được xếp vào 1 hoặc nhiều nhóm trong 27 chủ đề lớn bằng từ khoá trên tên bài.
 *  - Bộ thủ: 50 bộ thủ thường gặp; lấy những từ có chữ chứa bộ đó (bảng thành phần chữ chars.json).
 *  - Bộ từ: các bộ người dùng tạo trong Sổ tay (localStorage).
 */
import type { HSKLevel, Word } from '../../types'
import { onlyHanText } from '../util'

export type SourceTab = 'hsk' | 'topic' | 'radical' | 'course' | 'set'

export const LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const

/** 27 chủ đề lớn: khoá, tên, từ khoá nhận diện trong tên bài (chữ thường, có dấu). */
export const TOPICS: { key: string; name: string; re: RegExp }[] = [
  { key: 'family', name: 'Gia đình', re: /gia đình|người thân|hôn nhân|con cái|thế hệ|cha mẹ|giai đoạn của cuộc đời/ },
  { key: 'friends', name: 'Bạn bè & Quan hệ', re: /bạn bè|tình bạn|mối quan hệ|tình yêu|hẹn hò|xã giao|ứng xử|giới thiệu bản thân|lời mời/ },
  { key: 'body', name: 'Cơ thể & Sức khoẻ', re: /cơ thể|sức khỏe|ngoại hình|vệ sinh|dưỡng sinh|vóc dáng|răng miệng|chăm sóc da|chăm sóc bản thân/ },
  { key: 'hospital', name: 'Bệnh viện & Khám bệnh', re: /bệnh|khám|thuốc|y tế|y học|triệu chứng/ },
  { key: 'food', name: 'Ăn uống & Ẩm thực', re: /món ăn|ăn uống|đồ uống|đồ ăn|ăn sáng|ăn vặt|trái cây|rau|thịt|hải sản|gia vị|nhà bếp|trong bếp|nấu ăn|trà|bánh|các loại hạt|ẩm thực|hương vị|dinh dưỡng|chế độ ăn/ },
  { key: 'restaurant', name: 'Nhà hàng & Quán ăn', re: /nhà hàng|quán ăn|gọi món|đường phố|bàn tiệc/ },
  { key: 'shopping', name: 'Mua sắm', re: /mua sắm|mua bán|mặc cả|cửa hàng|chợ|siêu thị|tiêu dùng|khách hàng/ },
  { key: 'clothes', name: 'Quần áo & Thời trang', re: /quần áo|trang phục|thời trang|phụ kiện|chất liệu vải|ăn mặc|trang điểm|cắt tóc/ },
  { key: 'home', name: 'Nhà cửa & Đồ dùng', re: /nhà cửa|trong nhà|đồ đạc|gia dụng|đồ dùng cá nhân|phòng tắm|phòng ngủ|ngôi nhà|nhà ở|thuê nhà|nội thất|dọn dẹp|sửa chữa|giặt là|vật liệu|dụng cụ|chất liệu phổ biến/ },
  { key: 'school', name: 'Trường học & Học tập', re: /trường|lớp|học tập|môn học|thi cử|sinh viên|giáo dục|đọc sách|thư viện|ngoại ngữ|ngôn ngữ|nghiên cứu|học đường|ngoại khóa|tra cứu|đồ dùng học tập/ },
  { key: 'work', name: 'Công việc & Văn phòng', re: /công việc|văn phòng|nghề|công sở|phỏng vấn|làm thêm|nghỉ phép|sự nghiệp|nhân sự|doanh nghiệp|kinh doanh|khởi nghiệp|làm việc|chức vụ|đối tác|hợp tác|nơi làm việc/ },
  { key: 'money', name: 'Tiền bạc & Ngân hàng', re: /tiền|ngân hàng|tài chính|kinh tế|đầu tư|giá cả|thanh toán|tiết kiệm|thị trường/ },
  { key: 'travel', name: 'Du lịch', re: /du lịch|tham quan|sân bay|máy bay|cắm trại|dã ngoại|lữ hành|di sản/ },
  { key: 'transport', name: 'Giao thông & Di chuyển', re: /giao thông|phương tiện|chỉ đường|hỏi đường|di chuyển|phương hướng|vị trí|tàu|sự cố xe|vận tải/ },
  { key: 'hotel', name: 'Khách sạn & Lưu trú', re: /khách sạn|đặt phòng|thuê nhà|tìm phòng|ký túc xá|lưu trú/ },
  { key: 'weather', name: 'Thời tiết & Mùa', re: /thời tiết|mùa|khí hậu|thiên tai/ },
  { key: 'time', name: 'Thời gian & Lịch', re: /thời gian|giờ giấc|ngày, tháng|thứ trong tuần|các buổi|kỳ nghỉ|tương lai & quá khứ|trình tự/ },
  { key: 'fun', name: 'Giải trí & Sở thích', re: /giải trí|sở thích|phim|điện ảnh|âm nhạc|nhạc cụ|nghệ thuật|nhiếp ảnh|truyền hình|cuối tuần|văn học|sân khấu/ },
  { key: 'sport', name: 'Thể thao', re: /thể thao|thể dục|rèn luyện|sức bền/ },
  { key: 'tech', name: 'Công nghệ & Internet', re: /công nghệ|internet|mạng xã hội|điện thoại|thiết bị|trí tuệ nhân tạo|dữ liệu|đời sống số|kinh tế số|xã hội số|truyền thông|tin tức|báo chí|liên lạc|trực tuyến/ },
  { key: 'feelings', name: 'Cảm xúc & Tính cách', re: /cảm xúc|tâm trạng|tính cách|tâm lý|tự tin|lo âu|nội tâm|khí chất|ngạc nhiên|tinh thần|thái độ/ },
  { key: 'animals', name: 'Động vật', re: /động vật|thú cưng|côn trùng|loài chim|gia cầm|vật nuôi|trang trại|thủy sinh|sở thú/ },
  { key: 'nature', name: 'Thiên nhiên & Môi trường', re: /thiên nhiên|môi trường|cảnh quan|loài hoa|cây cối|sinh thái|năng lượng|tài nguyên|phát triển xanh|sống xanh|bền vững|nông nghiệp|khí hậu/ },
  { key: 'festival', name: 'Lễ hội & Phong tục', re: /lễ|tết|phong tục|truyền thống|văn hóa|chúc|tiệc|sinh nhật|dân gian/ },
  { key: 'law', name: 'Hành chính & Pháp luật', re: /hành chính|pháp luật|luật|giấy tờ|cảnh sát|an ninh|quy tắc|công bằng|pháp lý|hiến pháp|quản trị công|bưu điện|bưu chính|an toàn|khẩn cấp|cứu hộ|hỏa hoạn/ },
  { key: 'numbers', name: 'Số đếm & Số lượng', re: /số đếm|số thứ tự|số lượng|lượng từ|đo lường|tỷ lệ|phép tính|hình học|kích thước/ },
  { key: 'basic', name: 'Từ cơ bản & Hư từ', re: /đại từ|từ để hỏi|phó từ|liên từ|giới từ|trợ từ|cấu trúc|phủ định|chỉ định|bổ ngữ|năng nguyện|động từ|tính từ|chào hỏi|thành ngữ|trái nghĩa|so sánh|màu sắc|quốc gia|giao tiếp/ },
]

export const topicName = (key: string) => TOPICS.find((t) => t.key === key)?.name ?? key

/** Một bài trong topics.json. */
export interface Lesson {
  id: number
  hsk: number
  name: string
  topics: string[]
  words: Word[]
}

interface RawLesson {
  id: number
  hsk: number
  vi: string
  words: [string, string, string, string?][]
}

let lessonsCache: Promise<Lesson[]> | null = null

/** Nạp 600 bài chủ đề (một lần), gắn nhóm chủ đề lớn cho từng bài. */
export function loadLessons(): Promise<Lesson[]> {
  lessonsCache ??= fetch('/games/topics.json')
    .then((r) => (r.ok ? (r.json() as Promise<RawLesson[]>) : []))
    .then((raw) =>
      (Array.isArray(raw) ? raw : []).map((l) => {
        const lower = (l.vi ?? '').toLowerCase()
        return {
          id: l.id,
          hsk: l.hsk,
          name: l.vi,
          topics: TOPICS.filter((t) => t.re.test(lower)).map((t) => t.key),
          words: (l.words ?? [])
            .filter((w) => Array.isArray(w) && onlyHanText(w[0] ?? ''))
            .map((w, i) => ({
              id: `t${l.id}-${i}`,
              hanzi: w[0],
              pinyin: w[1] ?? '',
              meaning_vi: w[2] ?? '',
              meaning_en: w[3] ?? '',
              hsk_level: Math.min(6, Math.max(1, l.hsk)) as HSKLevel,
            })),
        }
      }),
    )
    .catch(() => [])
  return lessonsCache
}

/** Chữ Hán → các chủ đề lớn mà chữ/từ đó xuất hiện (để thu hẹp mọi nguồn theo chủ đề). */
export function topicIndex(lessons: Lesson[]): Map<string, Set<string>> {
  const m = new Map<string, Set<string>>()
  for (const l of lessons)
    for (const w of l.words) {
      const k = onlyHanText(w.hanzi)
      let s = m.get(k)
      if (!s) m.set(k, (s = new Set()))
      for (const t of l.topics) s.add(t)
    }
  return m
}

let charsCache: Promise<Record<string, { r?: number[] }>> | null = null
/** Bảng thành phần của chữ (r = số thứ tự bộ thủ trong 214 bộ). */
export function loadCharParts() {
  charsCache ??= import('../../data/generated/chars.json').then((m) => m.default as unknown as Record<string, { r?: number[] }>)
  return charsCache
}

/** Bỏ trùng theo chữ Hán, chỉ giữ từ có chữ Hán và nghĩa tiếng Việt. */
export function dedupe(words: Word[]): Word[] {
  const seen = new Set<string>()
  return words.filter((w) => {
    const k = onlyHanText(w.hanzi)
    if (!k || !w.meaning_vi?.trim() || seen.has(k)) return false
    seen.add(k)
    return true
  })
}
