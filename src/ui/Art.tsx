import type { Category } from '../data/db'
import { heroUrl } from './Mascot'
import { pieceUrl } from './pictures'
import { useTheme, type Theme } from '../app/theme'
import clayCoins from './art/coins.webp'
import clayComputer from './art/computer.webp'
import hero from './art/hero.webp'
import clayPapers from './art/papers.webp'
import clayPlant from './art/plant.webp'
import otterHero from './otter/otter-hero.webp'
import kelp from './otter/otter-kelp.webp'

const clay = { coins: clayCoins, computer: clayComputer, papers: clayPapers, plant: clayPlant }
const pond = { ...clay, plant: kelp }

const isScene = (name: string): name is keyof typeof clay => Object.hasOwn(clay, name)

/** Your own picture, one of the small clay pieces, or one of the four larger scenes. Artwork is decoration: the text beside it always says the same thing. */
export function SubjectArt({ subject: { picture, photo } }: { subject: Pick<Category, 'picture' | 'photo'> }) {
  const theme = useTheme()
  if (photo)
    return (
      <span className={`pic ${photo.startsWith('data:image/jpeg') ? 'photo' : 'piece'}`}>
        <img src={photo} alt="" />
      </span>
    )
  const piece = pieceUrl(picture)
  if (piece)
    return (
      <span className="pic piece">
        <img src={piece} alt="" width="260" height="260" />
      </span>
    )
  const name = isScene(picture) ? picture : 'papers'
  return (
    <span className={`pic ${name}`}>
      <img src={(theme === 'otter' ? pond : clay)[name]} alt="" width="720" height="460" />
    </span>
  )
}

const heroes: Record<Theme, [string | undefined, number, number]> = { clay: [hero, 820, 980], handmade: [heroUrl, 1109, 847], otter: [otterHero, 964, 956] }

export function HeroArt() {
  const [src, width, height] = heroes[useTheme()]
  return <img className="art" src={src} alt="" width={width} height={height} />
}
