import type { Category } from '../data/db'
import { pieceUrl } from './pictures'
import { useTheme } from '../app/theme'
import cheer from './handmade/cheer.svg?raw'
import coins from './handmade/coins.svg?raw'
import computer from './handmade/computer.svg?raw'
import papers from './handmade/papers.svg?raw'
import plant from './handmade/plant.svg?raw'
import scene from './handmade/scene.svg?raw'
import clayCoins from './art/coins.webp'
import clayComputer from './art/computer.webp'
import faceNo from './art/face-no.webp'
import faceYes from './art/face-yes.webp'
import hero from './art/hero.webp'
import clayPapers from './art/papers.webp'
import clayPlant from './art/plant.webp'
import results from './art/results.webp'
import otterHero from './otter/otter-hero.webp'
import kelp from './otter/otter-kelp.webp'
import otterNo from './otter/otter-no.webp'
import otterPair from './otter/otter-pair.webp'
import otterYes from './otter/otter-yes.webp'

const drawn = { coins, computer, papers, plant }
const clay = { coins: clayCoins, computer: clayComputer, papers: clayPapers, plant: clayPlant }
const pond = { ...clay, plant: kelp }

/** Artwork is decoration: the text beside it always says the same thing. */
const Drawn = ({ svg }: { svg: string }) => <span className="drawn" aria-hidden="true" dangerouslySetInnerHTML={{ __html: svg }} />

const isDrawn = (name: string): name is keyof typeof drawn => Object.hasOwn(drawn, name)

/** Your own picture, one of the small clay pieces, or one of the four scenes each theme draws its own way. */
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
  const name = isDrawn(picture) ? picture : 'papers'
  return (
    <span className={`pic ${name}`}>
      {theme === 'handmade' ? <Drawn svg={drawn[name]} /> : <img src={(theme === 'otter' ? pond : clay)[name]} alt="" width="720" height="460" />}
    </span>
  )
}

/** The block on the handmade stack shows `count`, so it never disagrees with the heading. */
export function HeroArt({ count }: { count: number }) {
  const theme = useTheme()
  if (theme === 'clay') return <img className="art" src={hero} alt="" width="820" height="980" />
  if (theme === 'otter') return <img className="art" src={otterHero} alt="" width="964" height="956" />
  return <Drawn svg={scene.replace('{count}', count ? String(count) : '+')} />
}

export function CheerArt() {
  const theme = useTheme()
  if (theme === 'clay') return <img className="art" src={results} alt="" width="680" height="900" />
  if (theme === 'otter') return <img className="art" src={otterPair} alt="" width="996" height="790" />
  return <Drawn svg={cheer} />
}

export function FaceArt({ happy }: { happy: boolean }) {
  const theme = useTheme()
  if (theme === 'handmade') return null
  const [yes, no] = theme === 'otter' ? [otterYes, otterNo] : [faceYes, faceNo]
  return (
    <span className="face">
      <img src={happy ? yes : no} alt="" />
    </span>
  )
}
