import type { CSSProperties } from 'react'
import { useTheme, type Theme } from '../app/theme'
import { pieceUrl } from './pictures'

const who: Record<Theme, string> = { clay: 'tarsier', handmade: 'dab', otter: 'otter' }
const files = import.meta.glob<string>('./poses/*.webp', { eager: true, query: '?url', import: 'default' })
export type Pose = 'cheer' | 'oops' | 'read' | 'sleep' | 'peek'

/** The theme's character. It is decoration: the words beside it always say the same thing. */
export function Mascot({ pose, className = '' }: { pose: Pose; className?: string }) {
  return <img className={`mascot ${pose} ${className}`} src={files[`./poses/${who[useTheme()]}-${pose}.webp`]} alt="" />
}

export const heroUrl = files['./poses/dab-hero.webp']

/** One of the small clay pieces, used as an icon. */
export const Piece = ({ name }: { name: string }) => <img className="bit" src={pieceUrl(name)} alt="" width="260" height="260" loading="lazy" />

/** Clay crumbs that fall once. Hidden when the device asks for less motion. */
export const Confetti = ({ n = 18 }: { n?: number }) => (
  <span className="confetti" aria-hidden="true">
    {Array.from({ length: n }, (_, i) => (
      <i key={i} style={{ '--x': `${(i * 61) % 100}%`, '--d': `${(i * 37) % 420}ms`, '--r': `${(i * 83) % 360}deg`, '--s': 0.7 + ((i * 29) % 60) / 100 } as CSSProperties} />
    ))}
  </span>
)
