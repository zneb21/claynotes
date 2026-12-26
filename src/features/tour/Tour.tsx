import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from '../../ui/Icon'
import { Confetti, Mascot } from '../../ui/Mascot'
import { HELLO, stepAt, steps, type Step } from './steps'
import { finishTour, isLast, leaveTour, nextStep, returnTo, tour } from './control'

type Box = { x: number; y: number; w: number; h: number }
/** Where the light falls, and what the otter should say about it. */
type Seen = { box: Box | null; state: 'ok' | 'away' | 'missing'; host: Element | null }

const PAD = 8
const GAP = 16
const EDGE = 12

function find(selector: string): Box | null {
  const boxes = [...document.querySelectorAll<HTMLElement>(selector)].map((e) => e.getBoundingClientRect()).filter((r) => r.width && r.height)
  if (!boxes.length) return null
  const [x, y] = [Math.min(...boxes.map((r) => r.left)), Math.min(...boxes.map((r) => r.top))]
  return { x: x - PAD, y: y - PAD, w: Math.max(...boxes.map((r) => r.right)) - x + PAD * 2, h: Math.max(...boxes.map((r) => r.bottom)) - y + PAD * 2 }
}

const same = (a: Seen, b: Seen) =>
  a.state === b.state && a.host === b.host && (a.box === b.box || (!!a.box && !!b.box && (['x', 'y', 'w', 'h'] as const).every((k) => Math.abs(a.box![k] - b.box![k]) < 0.5)))

/** Follows the real screen: finds what a step points at, and moves on when it was used. */
function useSeen(step: Step | undefined, at: number) {
  const [seen, setSeen] = useState<Seen>({ box: null, state: 'ok', host: null })
  useEffect(() => {
    let frame = 0
    let scrolled = false
    let ok = performance.now()
    let last: Seen | undefined
    const look = () => {
      frame = requestAnimationFrame(look)
      const host = document.querySelector('dialog[open]') ?? document.querySelector('.app')
      if (step?.until?.()) return void nextStep(at)
      const home = !step || step.on.test(location.hash)
      const box = home && step?.at ? find(step.at) : null
      const fine = home && (!step?.at || !!box)
      const now = performance.now()
      if (fine) ok = now
      // A new screen gets a moment to open before the otter says something is wrong.
      const state = fine || now - ok < (home ? 3000 : 700) ? 'ok' : home ? 'missing' : 'away'
      const next: Seen = { box, state, host }
      if (box && !scrolled) {
        scrolled = true
        const target = document.querySelector(step!.at!)!
        if (!target.closest('nav')) target.scrollIntoView({ block: box.h > innerHeight * 0.6 ? 'start' : 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
      }
      if (last && same(last, next)) return
      last = next
      setSeen(next)
    }
    look()
    return () => cancelAnimationFrame(frame)
  }, [step, at])
  return seen
}

/** Beside the light if there is room, or else where it hides the least. */
function place(box: Box | null, w: number, h: number) {
  const [sw, sh] = [innerWidth, innerHeight]
  const inside = (v: number, size: number, max: number) => Math.min(Math.max(EDGE, v), Math.max(EDGE, max - size - EDGE))
  if (!box) return { left: (sw - w) / 2, top: Math.max(EDGE, (sh - h) / 2) }
  const [midX, midY] = [inside(box.x + box.w / 2 - w / 2, w, sw), inside(box.y + box.h / 2 - h / 2, h, sh)]
  const spots = [
    { left: midX, top: box.y + box.h + GAP },
    { left: box.x + box.w + GAP, top: midY },
    { left: box.x - w - GAP, top: midY },
    { left: midX, top: box.y - h - GAP },
  ]
  // Things in the side menu read best with the otter next to them.
  if (box.w < 130 && box.x < 40 && sw > 600) spots.unshift(spots[1]!)
  const fits = spots.find((s) => s.left >= EDGE && s.top >= EDGE && s.left + w <= sw - EDGE && s.top + h <= sh - EDGE)
  if (fits) return fits
  return box.y + box.h / 2 > sh / 2 ? { left: midX, top: EDGE } : { left: midX, top: sh - h - EDGE }
}

export function Tour() {
  const now = tour.use()
  return now && <Guided at={now.at} />
}

function Guided({ at }: { at: number }) {
  const now = tour.use()!
  const step = stepAt(at)
  const { box, state, host } = useSeen(step, at)
  const layer = useRef<HTMLDivElement>(null)
  const card = useRef<HTMLDivElement>(null)
  const [nudge, setNudge] = useState(0)
  const [size, setSize] = useState({ w: 380, h: 200 })
  const [, resized] = useState(0)

  // The top layer keeps the otter above dialogs.
  useLayoutEffect(() => {
    const el = layer.current
    if (el && !el.matches(':popover-open')) el.showPopover?.()
  }, [host])
  useEffect(() => {
    const el = card.current
    if (!el) return
    const watch = new ResizeObserver(() => setSize({ w: el.offsetWidth, h: el.offsetHeight }))
    watch.observe(el)
    return () => watch.disconnect()
  }, [host])
  useEffect(() => {
    const redraw = () => resized((n) => n + 1)
    addEventListener('resize', redraw)
    return () => removeEventListener('resize', redraw)
  }, [])

  if (!host) return null
  const bye = isLast(now)
  const quiet = !!step?.quiet && state === 'ok'
  const lit = state === 'ok' ? box : null
  const spot = place(lit, size.w, size.h)
  const say = bye
    ? { title: now.subject ? 'You know the way now' : 'See you soon', text: now.added.length > 0 ? 'Add your own files next. Shall I take the sample away, with its quiz score?' : 'Add your own files next, and study a little each day.', pose: 'cheer' as const }
    : state === 'away'
      ? { title: 'You found another page', text: 'That is fine. I can bring you back to where we were.', pose: 'float' as const }
      : state === 'missing'
        ? { title: 'Nothing to show here', text: 'This part is empty right now, so we can go on.', pose: 'oops' as const }
        : step!

  return createPortal(
    <div className="tour" ref={layer} popover="manual" data-quiet={quiet || undefined}>
      {!quiet && !lit && <div className="tour-dim" />}
      {!quiet && lit && (
        <>
          {/* Four panes round the light, so only the thing being shown can be tapped. */}
          {[
            { left: 0, top: 0, right: 0, height: Math.max(0, lit.y) },
            { left: 0, top: lit.y + lit.h, right: 0, bottom: 0 },
            { left: 0, top: lit.y, width: Math.max(0, lit.x), height: lit.h },
            { left: lit.x + lit.w, top: lit.y, right: 0, height: lit.h },
          ].map((style, i) => (
            <div key={i} className="tour-wall" style={style} onClick={() => setNudge((n) => n + 1)} />
          ))}
          {step?.next && <div className="tour-wall" style={{ left: lit.x, top: lit.y, width: lit.w, height: lit.h, display: step.at === '.themes' ? 'none' : undefined }} />}
          <div className="tour-light" data-tap={step?.until ? '' : undefined} style={{ left: lit.x, top: lit.y, width: lit.w, height: lit.h }} />
        </>
      )}
      {bye && now.subject && <Confetti />}
      <div ref={card} className="tour-card" role="dialog" aria-label="Guided tour" style={quiet ? undefined : spot}>
        <div key={`${at}${state}${nudge}`} className="tour-in" data-nudge={nudge > 0 || undefined}>
          <Mascot pose={say.pose} />
          <div className="tour-say" role="status">
            <h2>{say.title}</h2>
            <p>{say.text}</p>
          </div>
          {!bye && at !== HELLO && (
            <button className="round tour-end" aria-label="End the tour" onClick={leaveTour}>
              <Icon name="close" />
            </button>
          )}
          <div className="tour-foot">
            {!bye && at >= 0 && (
              <span className="tour-bar" role="img" aria-label={`Step ${at + 1} of ${steps.length}`}>
                <i style={{ width: `${((at + 1) / steps.length) * 100}%` }} />
              </span>
            )}
            {bye ? (
              now.added.length > 0 ? (
                <>
                  <button className="go alt" onClick={() => void finishTour(false)}>
                    Keep it
                  </button>
                  <button className="go" onClick={() => void finishTour(true)}>
                    Remove the sample
                  </button>
                </>
              ) : (
                <button className="go" onClick={() => void finishTour(false)}>
                  Start studying
                </button>
              )
            ) : state === 'away' ? (
              <button className="go" onClick={returnTo}>
                Take me back
              </button>
            ) : state === 'missing' ? (
              <button className="go" onClick={() => void nextStep(at, true)}>
                Go on
              </button>
            ) : step!.next ? (
              <>
                {at === HELLO && (
                  <button className="tour-skip" onClick={leaveTour}>
                    Skip for now
                  </button>
                )}
                <button className="go" onClick={() => void nextStep(at)}>
                  {step!.next}
                </button>
              </>
            ) : (
              <button className="tour-skip" onClick={() => void nextStep(at, true)}>
                Skip
              </button>
            )}
          </div>
        </div>
      </div>
    </div>,
    host,
  )
}
