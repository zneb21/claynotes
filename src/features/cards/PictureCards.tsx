import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { shrinkPhoto } from '../../app/photo'
import { toast } from '../../app/toast'
import type { Cover } from '../../data/db'
import { addPictureCards } from '../../data/study'
import { Dialog } from '../../ui/Dialog'
import { Icon } from '../../ui/Icon'
import { plural } from '../library/labels'
import { boxOf } from './CardPicture'

type Box = Cover & { label: string }
type Drag = { index: number; from: { x: number; y: number }; box?: Cover }
type Props = { documentId?: string; categoryId: string; close: () => void; picture?: string; name?: string }

const SMALLEST = 0.025
const within = (v: number, max = 1) => Math.min(Math.max(0, v), max)

/** Cover the labels of a diagram, and get one flashcard for each. */
export function PictureCards({ documentId = '', categoryId, close, picture = '', name = '' }: Props) {
  const [data, setData] = useState(picture)
  const [title, setTitle] = useState(name)
  const [boxes, setBoxes] = useState<Box[]>([])
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const stage = useRef<HTMLDivElement>(null)
  const drag = useRef<Drag>(undefined)
  const input = useRef<HTMLInputElement>(null)

  const change = (i: number, next: Partial<Box>) => setBoxes((all) => all.map((b, n) => (n === i ? { ...b, ...next } : b)))
  const point = (e: PointerEvent) => {
    const r = stage.current!.getBoundingClientRect()
    return { x: within((e.clientX - r.left) / r.width), y: within((e.clientY - r.top) / r.height) }
  }
  function down(e: PointerEvent) {
    if (e.button) return
    e.preventDefault()
    stage.current!.setPointerCapture(e.pointerId)
    const from = point(e)
    const hit = (e.target as HTMLElement).closest<HTMLElement>('[data-box]')
    if (hit) {
      const index = Number(hit.dataset.box)
      hit.focus()
      drag.current = { index, from, box: boxes[index]! }
    } else {
      drag.current = { index: boxes.length, from }
      setBoxes([...boxes, { ...from, w: 0, h: 0, label: '' }])
    }
  }
  function move(e: PointerEvent) {
    const d = drag.current
    if (!d) return
    const to = point(e)
    if (d.box) change(d.index, { x: within(d.box.x + to.x - d.from.x, 1 - d.box.w), y: within(d.box.y + to.y - d.from.y, 1 - d.box.h) })
    else change(d.index, { x: Math.min(d.from.x, to.x), y: Math.min(d.from.y, to.y), w: Math.abs(to.x - d.from.x), h: Math.abs(to.y - d.from.y) })
  }
  function up() {
    const d = drag.current
    drag.current = undefined
    // A tap is not a cover.
    if (d && !d.box) setBoxes((all) => all.filter((b, i) => i !== d.index || (b.w >= SMALLEST && b.h >= SMALLEST)))
  }
  function keys(e: KeyboardEvent, i: number) {
    const step = { ArrowLeft: [-0.01, 0], ArrowRight: [0.01, 0], ArrowUp: [0, -0.01], ArrowDown: [0, 0.01] }[e.key]
    const b = boxes[i]!
    if (e.key === 'Delete' || e.key === 'Backspace') setBoxes(boxes.filter((_, n) => n !== i))
    else if (step && e.shiftKey) change(i, { w: Math.min(Math.max(SMALLEST, b.w + step[0]!), 1 - b.x), h: Math.min(Math.max(SMALLEST, b.h + step[1]!), 1 - b.y) })
    else if (step) change(i, { x: within(b.x + step[0]!, 1 - b.w), y: within(b.y + step[1]!, 1 - b.h) })
    else return
    e.preventDefault()
  }

  async function choose(file?: File) {
    if (!file) return
    try {
      setData(await shrinkPhoto(file, 1400, true))
      setTitle((now) => now || file.name.replace(/\.[^.]+$/, ''))
      setBoxes([])
      setError('')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'This picture could not be opened.')
    }
  }
  async function save() {
    setSaving(true)
    try {
      await addPictureCards({ title: title.trim() || 'Picture', documentId, categoryId }, data, boxes.map((b) => ({ ...b, label: b.label.trim() })))
      close()
      toast(`Made ${plural(boxes.length, 'picture card')}`)
    } catch {
      setError('This could not be saved. This device may be out of space.')
      setSaving(false)
    }
  }

  return (
    <Dialog title="Picture cards" close={close} wide>
      {!data ? (
        <button type="button" className="drop" onClick={() => input.current?.click()}>
          <Icon name="file" />
          <b>Choose a picture</b>
          <span>A diagram, map or chart with labels to remember.</span>
        </button>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void save()
          }}
        >
          <p className="lead" id="cover-help">
            Drag over a label to cover it. Each cover becomes one card.
          </p>
          <div className="covered making" ref={stage} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
            <img src={data} alt="Your picture" draggable={false} />
            {boxes.map((b, i) => (
              <button key={i} type="button" data-box={i} style={boxOf(b)} aria-label={`Cover ${i + 1}. Arrow keys move it, Shift and arrows resize it, Delete removes it.`} onKeyDown={(e) => keys(e, i)}>
                {i + 1}
              </button>
            ))}
          </div>
          <div className="row">
            <button type="button" className="txt" onClick={() => setBoxes([...boxes, { x: 0.4, y: 0.44, w: 0.2, h: 0.08, label: '' }])}>
              Add a cover
            </button>
            {!picture && (
              <button type="button" className="txt" onClick={() => input.current?.click()}>
                Change picture
              </button>
            )}
          </div>
          <label className="field">
            Name of the picture
            <input value={title} maxLength={80} autoComplete="off" placeholder="Plant cell" onChange={(e) => setTitle(e.target.value)} />
          </label>
          {boxes.length > 0 && (
            <ol className="labels">
              {boxes.map((b, i) => (
                <li key={i}>
                  <span aria-hidden="true">{i + 1}</span>
                  <input aria-label={`What is under cover ${i + 1}`} placeholder="What is under it?" value={b.label} maxLength={200} autoComplete="off" onChange={(e) => change(i, { label: e.target.value })} />
                  <button type="button" className="round" aria-label={`Remove cover ${i + 1}`} onClick={() => setBoxes(boxes.filter((_, n) => n !== i))}>
                    <Icon name="trash" />
                  </button>
                </li>
              ))}
            </ol>
          )}
          <div className="actions">
            <button type="button" className="go alt" onClick={close}>
              Cancel
            </button>
            <button className="go" disabled={saving || !boxes.length || boxes.some((b) => !b.label.trim())}>
              {boxes.length ? `Make ${plural(boxes.length, 'card')}` : 'Make cards'}
            </button>
          </div>
        </form>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        aria-label="Picture to cover"
        onChange={(e) => {
          void choose(e.target.files?.[0])
          e.target.value = ''
        }}
      />
    </Dialog>
  )
}
