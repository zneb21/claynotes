import type { CSSProperties } from 'react'
import { Mascot } from '../../ui/Mascot'
import { toHex } from '../../ui/palette'

/** A small drawing of each design in a subject's colour. */
export function Thumb({ design, color }: { design: 'otter' | 'simple'; color: string }) {
  return (
    <span className={`thumb ${design}`} aria-hidden="true" style={{ '--c': toHex(color) } as CSSProperties}>
      <span>{design === 'otter' && <Mascot pose="read" />}</span>
      {[0, 1].map((side) => (
        <span key={side} className="thumb-side">
          {[0, 1, 2].map((n) => (
            <span key={n}>
              <b />
              <i />
              <i />
              <i />
            </span>
          ))}
        </span>
      ))}
    </span>
  )
}
