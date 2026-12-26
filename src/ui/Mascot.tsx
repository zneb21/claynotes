import type { CSSProperties } from 'react'

const files = import.meta.glob<string>('./poses/*.webp', { eager: true, query: '?url', import: 'default' })
const bits = import.meta.glob<string>('./bits/*.webp', { eager: true, query: '?url', import: 'default' })
export type Pose = 'cheer' | 'oops' | 'read' | 'sleep' | 'peek' | 'wave' | 'float'

export const poseUrl = (name: string) => files[`./poses/${name}.webp`]

/** The otter. It is decoration: the words beside it always say the same thing. */
export function Mascot({ pose, className = '' }: { pose: Pose; className?: string }) {
  return <img className={`mascot ${pose} ${className}`} src={poseUrl(pose)} alt="" />
}

const golden = new Set(['fire', 'trophy', 'medal', 'star'])

/** A clay icon. The picture is plain white and the theme tints it, so every icon in the app matches. Rewards are gold. */
export const Piece = ({ name }: { name: string }) => <span className={`bit ${golden.has(name) ? 'gold' : ''}`} aria-hidden="true" style={{ '--bit': `url("${bits[`./bits/${name}.webp`]}")` } as CSSProperties} />

/** Clay crumbs that fall once. Hidden when the device asks for less motion. */
export const Confetti = ({ n = 18 }: { n?: number }) => (
  <span className="confetti" aria-hidden="true">
    {Array.from({ length: n }, (_, i) => (
      <i key={i} style={{ '--x': `${(i * 61) % 100}%`, '--d': `${(i * 37) % 420}ms`, '--r': `${(i * 83) % 360}deg`, '--s': 0.7 + ((i * 29) % 60) / 100 } as CSSProperties} />
    ))}
  </span>
)
