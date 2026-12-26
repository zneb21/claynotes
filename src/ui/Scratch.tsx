import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { Icon } from './Icon'

type Dot = { x: number; y: number; p: number }
type Line = { rub: boolean; dots: Dot[] }

/** The paper outlives each question, and is thrown away when the app closes. */
let lines: Line[] = []
let penSeen = false

function draw(canvas: HTMLCanvasElement) {
  const k = Math.min(devicePixelRatio || 1, 2)
  const pen = canvas.getContext('2d')!
  pen.setTransform(k, 0, 0, k, 0, 0)
  pen.clearRect(0, 0, canvas.width, canvas.height)
  pen.lineCap = pen.lineJoin = 'round'
  pen.strokeStyle = pen.fillStyle = getComputedStyle(canvas).color
  for (const { rub, dots } of lines) {
    pen.globalCompositeOperation = rub ? 'destination-out' : 'source-over'
    dots.forEach((d, i) => {
      const last = dots[i - 1] ?? d
      pen.lineWidth = rub ? 30 : 1.6 + d.p * 4
      pen.beginPath()
      pen.moveTo(last.x, last.y)
      pen.lineTo(d.x + (last === d ? 0.01 : 0), d.y)
      pen.stroke()
    })
  }
  pen.globalCompositeOperation = 'source-over'
}

function Paper({ close }: { close: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const now = useRef<Line>(undefined)
  const [rub, setRub] = useState(false)
  const [count, setCount] = useState(lines.length)

  useEffect(() => {
    const el = canvas.current!
    const watch = new ResizeObserver(() => {
      const k = Math.min(devicePixelRatio || 1, 2)
      el.width = Math.round(el.clientWidth * k)
      el.height = Math.round(el.clientHeight * k)
      draw(el)
    })
    watch.observe(el)
    return () => watch.disconnect()
  }, [])

  const add = (e: PointerEvent) => {
    const r = canvas.current!.getBoundingClientRect()
    const events = e.nativeEvent.getCoalescedEvents?.() ?? []
    for (const x of events.length ? events : [e.nativeEvent]) now.current!.dots.push({ x: x.clientX - r.left, y: x.clientY - r.top, p: x.pointerType === 'pen' ? x.pressure : 0.4 })
    draw(canvas.current!)
  }
  const change = (next: Line[]) => {
    lines = next
    setCount(next.length)
    draw(canvas.current!)
  }
  return (
    <section className="scratch" aria-label="Scratch paper">
      <div className="scratch-tools">
        <b>Scratch paper</b>
        <div className="seg" role="group" aria-label="Tool">
          <button aria-pressed={!rub} onClick={() => setRub(false)}>
            Pencil
          </button>
          <button aria-pressed={rub} onClick={() => setRub(true)}>
            Eraser
          </button>
        </div>
        <button className="txt" disabled={!count} onClick={() => change(lines.slice(0, -1))}>
          Undo
        </button>
        <button className="txt" disabled={!count} onClick={() => change([])}>
          Clear
        </button>
        <button className="round" aria-label="Close scratch paper" onClick={close}>
          <Icon name="close" />
        </button>
      </div>
      <canvas
        ref={canvas}
        role="img"
        aria-label="Write or draw here. It is not saved."
        onPointerDown={(e) => {
          // Once a Pencil is used, a resting hand no longer draws.
          if (e.pointerType === 'pen') penSeen = true
          if (e.button || now.current || (penSeen && e.pointerType === 'touch')) return
          e.currentTarget.setPointerCapture(e.pointerId)
          now.current = { rub, dots: [] }
          lines = [...lines, now.current]
          add(e)
        }}
        onPointerMove={(e) => now.current && e.currentTarget.hasPointerCapture(e.pointerId) && add(e)}
        onPointerUp={() => {
          now.current = undefined
          setCount(lines.length)
        }}
        onPointerCancel={() => {
          now.current = undefined
          setCount(lines.length)
        }}
      />
    </section>
  )
}

/** A button that opens paper to work things out on, with a Pencil, finger or mouse. */
export function Scratch() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button className="round" aria-label="Scratch paper" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Icon name="scribble" />
      </button>
      {open && <Paper close={() => setOpen(false)} />}
    </>
  )
}
