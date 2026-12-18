import { useEffect, useState } from 'react'
import { loadAll, loadLevel, type DictVersion } from '../data/dictionary'
import type { HSKLevel, Word } from '../types'

/**
 * Từ vựng: bộ HSK 2.0 (cấp 1–6, mặc định) hoặc HSK 3.0 (cấp 1–9).
 * Truyền `level` để chỉ tải một cấp (nhẹ hơn nhiều); bỏ trống hoặc 'all' = cả bộ.
 * `loading` = true cho tới khi tải xong.
 */
export function useDictionary(version: DictVersion = '2.0', level: HSKLevel | 'all' = 'all') {
  const [words, setWords] = useState<Word[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let alive = true
    setLoading(true)
    ;(level === 'all' ? loadAll(version) : loadLevel(version, level))
      .then((list) => {
        if (!alive) return
        setWords(list)
        setLoading(false)
      })
      .catch((e) => {
        console.error(e)
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [version, level])

  return { words, loading }
}
