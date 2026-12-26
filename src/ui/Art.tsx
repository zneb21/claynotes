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

/** The address of a subject's picture, for drawing it somewhere other than the screen. */
export const artUrl = ({ picture, photo }: Pick<Category, 'picture' | 'photo'>, theme: Theme) => photo ?? pieceUrl(picture) ?? (theme === 'otter' ? pond : clay)[isScene(picture) ? picture : 'papers']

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

const scenes = { 'otter-hero': [876, 860], 'otter-pair': [1176, 584], 'otter-desk': [844, 756] } as const

/** The otter in its pond, or in Handmade: at its desk while there are cards to review, and with a friend otherwise. */
export function HeroArt({ busy = false }: { busy?: boolean }) {
  const name = useTheme() === 'otter' ? 'otter-hero' : busy ? 'otter-desk' : 'otter-pair'
  const [width, height] = scenes[name]
  return <img className={`art ${name}`} src={poseUrl(name)} alt="" width={width} height={height} />
}
