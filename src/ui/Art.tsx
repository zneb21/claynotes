import type { Category } from '../data/db'
import { poseUrl } from './Mascot'
import { pieceUrl } from './pictures'
import { useTheme, type Theme } from '../app/theme'
import clayCoins from './art/coins.webp'
import clayComputer from './art/computer.webp'
import clayPapers from './art/papers.webp'
import clayPlant from './art/plant.webp'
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

/** The same otter in a scene for each theme: at its desk, with a friend, or in the pond. */
const heroes: Record<Theme, [string, number, number]> = { clay: ['otter-desk', 876, 860], handmade: ['otter-pair', 1176, 584], otter: ['otter-hero', 844, 756] }

export function HeroArt() {
  const [name, width, height] = heroes[useTheme()]
  return <img className="art" src={poseUrl(name)} alt="" width={width} height={height} />
}
