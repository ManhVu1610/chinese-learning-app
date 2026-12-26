/** Kết quả bài kiểm tra xếp lớp, lưu ở localStorage 'placement_v1'. */
const KEY = 'placement_v1'

export interface PlacementResult {
  /** Cấp HSK (1–9) nên bắt đầu */
  level: number
  /** Số câu đúng / tổng theo từng cấp đã làm */
  scores: { level: number; correct: number; total: number }[]
  at: number
}

export function loadPlacement(): PlacementResult | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    return v && typeof v.level === 'number' && v.level >= 1 && v.level <= 9 ? (v as PlacementResult) : null
  } catch {
    return null
  }
}

export function savePlacement(r: PlacementResult) {
  try {
    localStorage.setItem(KEY, JSON.stringify(r))
  } catch {
    /* bỏ qua */
  }
}

/**
 * Cấp nên bắt đầu: cấp đầu tiên chưa đạt (đúng < pass câu). Đạt hết thì cấp cao nhất đã làm.
 * Hàm thuần để dễ kiểm tra.
 */
export function recommendLevel(scores: { level: number; correct: number }[], pass: number, maxLevel = 9): number {
  for (const s of scores) if (s.correct < pass) return s.level
  const last = scores[scores.length - 1]
  return last ? Math.min(maxLevel, last.level) : 1
}
