import { useEffect, useState } from 'react'
import { loadDictionary, loadDictionaryV3 } from '../data/dictionary'
import type { Word } from '../types'

/**
 * Toàn bộ từ vựng: bộ HSK 2.0 (cấp 1–6, mặc định) hoặc HSK 3.0 (cấp 1–9).
 * `loading` = true cho tới khi tải xong.
 */
export function useDictionary(version: '2.0' | '3.0' = '2.0') {
  const [words, setWords] = useState<Word[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let alive = true
    setLoading(true)
    ;(version === '3.0' ? loadDictionaryV3() : loadDictionary()).then((all) => {
      if (!alive) return
      setWords(all)
      setLoading(false)
    })
    return () => {
      alive = false
    }
  }, [version])

  return { words, loading }
}
