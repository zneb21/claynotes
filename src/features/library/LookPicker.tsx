import { useState } from 'react'
import { shrinkPhoto } from '../../app/photo'
import type { Category } from '../../data/db'
import { SubjectArt } from '../../ui/Art'
import { useSurface } from '../../ui/color'
import { Icon } from '../../ui/Icon'
import { isReady, readyColors, textOn, toHex } from '../../ui/palette'
import { findPictures, pictureGroups, pictures, type Group } from '../../ui/pictures'

export type Look = Pick<Category, 'color' | 'picture' | 'photo'>
type Props = { look: Look; change: (look: Look) => void }

/** Shows the subject the way it will look in the library. */
export function LookPreview({ look, name }: { look: Look; name: string }) {
  const surface = useSurface(look.color)
  return (
    <div className={`preview banner ${surface.className}`} style={surface.style} aria-hidden="true">
      <b>{name.trim() || 'Your subject'}</b>
      <SubjectArt subject={look} />
    </div>
  )
}

export function ColorPicker({ look, change }: Props) {
  const own = !isReady(look.color)
  return (
    <fieldset>
      <legend>Colour</legend>
      <div className="colors">
        {readyColors.map((c) => (
          <label key={c.value} style={{ background: toHex(c.value), color: textOn(toHex(c.value)) }} title={c.label}>
            <input type="radio" name="color" aria-label={c.label} checked={look.color === c.value} onChange={() => change({ ...look, color: c.value })} />
            {look.color === c.value && <Icon name="check" />}
          </label>
        ))}
      </div>
      <label className="any-color" data-on={own || undefined}>
        <span>
          <b>Any colour</b>
          {own ? `Using ${look.color}` : 'Mix your own'}
        </span>
        <input type="color" aria-label="Any colour" value={toHex(look.color)} onChange={(e) => change({ ...look, color: e.target.value })} />
      </label>
    </fieldset>
  )
}

export function PicturePicker({ look, change }: Props) {
  const [group, setGroup] = useState<Group>(() => pictureGroups.find((g) => pictures[g].some((p) => p.name === look.picture)) ?? 'Science')
  const [query, setQuery] = useState('')
  const [error, setError] = useState('')
  const shown = query.trim() ? findPictures(query) : pictures[group]

  async function upload(file?: File) {
    if (!file) return
    setError('')
    try {
      change({ ...look, photo: await shrinkPhoto(file) })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'This picture could not be opened.')
    }
  }

  return (
    <fieldset>
      <legend>Picture</legend>
      <div className="own-photo">
        <label className="go alt">
          {look.photo ? 'Change your picture' : 'Upload a picture'}
          <input
            type="file"
            accept="image/*"
            aria-label="Upload a picture"
            onChange={(e) => {
              void upload(e.target.files?.[0])
              e.target.value = ''
            }}
          />
        </label>
        {look.photo && (
          <button type="button" className="txt" onClick={() => change({ ...look, photo: undefined })}>
            Remove it
          </button>
        )}
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <label className="search small">
        <Icon name="search" />
        <input type="search" value={query} placeholder="Find an icon, like music or lab" aria-label="Find an icon" autoComplete="off" onChange={(e) => setQuery(e.target.value)} />
      </label>
      {!query.trim() && (
        <div className="kinds" role="group" aria-label="Icon groups">
          {pictureGroups.map((g) => (
            <button key={g} type="button" aria-pressed={g === group} onClick={() => setGroup(g)}>
              {g}
            </button>
          ))}
        </div>
      )}
      <div className="pieces">
        {shown.map((p) => {
          const on = !look.photo && look.picture === p.name
          return (
            <label key={p.name} title={p.label}>
              <input type="radio" name="picture" aria-label={p.label} checked={on} onChange={() => {
                  change({ ...look, picture: p.name, photo: undefined })
                  setGroup(pictureGroups.find((g) => pictures[g].includes(p)) ?? group)
                }} />
              <SubjectArt subject={{ picture: p.name }} />
            </label>
          )
        })}
      </div>
      {!shown.length && <p className="hint">No icon matches. Try another word, or upload your own picture.</p>}
    </fieldset>
  )
}
