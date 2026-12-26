import type { Picture } from '../data/db'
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

const drawn = { coins, computer, papers, plant }
const clay = { coins: clayCoins, computer: clayComputer, papers: clayPapers, plant: clayPlant }

/** Artwork is decoration: the text beside it always says the same thing. */
const Drawn = ({ svg }: { svg: string }) => <span className="drawn" aria-hidden="true" dangerouslySetInnerHTML={{ __html: svg }} />

export function SubjectArt({ picture }: { picture: Picture }) {
  return (
    <span className={`pic ${picture}`}>
      {useTheme() === 'clay' ? <img src={clay[picture]} alt="" width="720" height="460" /> : <Drawn svg={drawn[picture]} />}
    </span>
  )
}

/** The block on the handmade stack shows `count`, so it never disagrees with the heading. */
export function HeroArt({ count }: { count: number }) {
  if (useTheme() === 'clay') return <img className="art" src={hero} alt="" width="820" height="980" />
  return <Drawn svg={scene.replace('{count}', count ? String(count) : '+')} />
}

export function CheerArt() {
  if (useTheme() === 'clay') return <img className="art" src={results} alt="" width="680" height="900" />
  return <Drawn svg={cheer} />
}

export function FaceArt({ happy }: { happy: boolean }) {
  if (useTheme() !== 'clay') return null
  return (
    <span className="face">
      <img src={happy ? faceYes : faceNo} alt="" />
    </span>
  )
}
