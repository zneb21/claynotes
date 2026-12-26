import { useLiveQuery } from 'dexie-react-hooks'
import { db, type Cover } from '../../data/db'

export const boxOf = (c: Cover) => ({ left: `${c.x * 100}%`, top: `${c.y * 100}%`, width: `${c.w * 100}%`, height: `${c.h * 100}%` })

/** The picture behind a card. Every label stays covered, except the asked one once the card is turned. */
export function CardPicture({ id, asked, open }: { id: string; asked: number; open: boolean }) {
  const picture = useLiveQuery(() => db.pictures.get(id), [id])
  if (!picture) return <p className="hint">{picture === undefined ? '' : 'The picture is missing.'}</p>
  return (
    <span className="covered">
      <img src={picture.data} alt={open ? 'The picture with the asked label showing' : `The picture with its labels covered. Label ${asked + 1} is asked.`} />
      {picture.covers.map((c, i) => (i === asked && open ? <i key={i} className="shown" style={boxOf(c)} /> : <i key={i} className={i === asked ? 'asked-here' : ''} style={boxOf(c)}>{i === asked ? '?' : ''}</i>))}
    </span>
  )
}
