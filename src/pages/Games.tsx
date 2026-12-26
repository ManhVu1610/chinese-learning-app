import clsx from 'clsx'
import { ChevronRight } from 'lucide-react'
import { lazy } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, Navigate, useParams } from 'react-router-dom'
import { artMap } from '../games/art'
import '../games/games.css'
import Page from '../components/layout/Page'
import { games, type GameKey } from '../games/registry'

/** Hình đại diện watercolor của từng trò; trò chưa có hình thì dùng biểu tượng trong registry. */
const covers = artMap(import.meta.glob('../games/art/shared/cover-*.webp', { eager: true, import: 'default' }))

const screens: Record<GameKey, React.LazyExoticComponent<React.ComponentType>> = {
  'word-search': lazy(() => import('../games/FindChar')),
  shooter: lazy(() => import('../games/Shooter')),
  match: lazy(() => import('../games/Match')),
  bugs: lazy(() => import('../games/Bugs')),
  solitaire: lazy(() => import('../games/Solitaire')),
  quiz: lazy(() => import('../games/Quiz')),
  tones: lazy(() => import('../games/Tones')),
  idioms: lazy(() => import('../games/Idioms')),
  'hanzi-write': lazy(() => import('../games/HanziWrite')),
}

/** /games: danh sách trò chơi; /games/:game: màn chơi của một trò. */
export default function Games() {
  const { t } = useTranslation()
  const { game } = useParams()
  if (game) {
    const Screen = screens[game as GameKey]
    return Screen ? <Screen key={game} /> : <Navigate to="/games" replace />
  }
  return (
    <Page feature="games">
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {games.map((g, i) => {
          const Icon = g.icon
          return (
            <li key={g.key} className="g-fade-up" style={{ animationDelay: `${i * 70}ms` }}>
              <Link
                to={`/games/${g.key}`}
                className="group box flex h-full items-start gap-3 p-4 transition-transform hover:-translate-y-0.5"
              >
                {covers[`cover-${g.key}`] ? (
                  <img
                    src={covers[`cover-${g.key}`]}
                    alt=""
                    width={80}
                    height={80}
                    className="h-20 w-20 shrink-0 transition-transform group-hover:scale-105 group-hover:-rotate-2"
                  />
                ) : (
                  <span className={clsx('sticker shrink-0 p-2.5', g.color)}>
                    <Icon size={22} />
                  </span>
                )}
                <span className="min-w-0 flex-1">
                  <span className="block text-lg font-extrabold">{t(`game.${g.key}.name`)}</span>
                  <span className="mt-0.5 block text-xs font-bold text-ink-soft">{t(`game.${g.key}.theme`)}</span>
                  <span className="mt-1 block text-sm text-ink-soft">{t(`game.${g.key}.intro`)}</span>
                </span>
                <ChevronRight size={18} className="mt-1 shrink-0 text-ink-muted transition-transform group-hover:translate-x-0.5" />
              </Link>
            </li>
          )
        })}
      </ul>
    </Page>
  )
}
