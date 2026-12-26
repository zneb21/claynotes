import { useEffect } from 'react'
import { Mascot } from '../../ui/Mascot'
import { loaded } from './control'
import { Name } from './Name'

const SHOWN = 1200

/** Covers the app for a moment while Today is read behind it. */
export function Loading() {
  useEffect(() => {
    const timer = setTimeout(loaded, SHOWN)
    return () => clearTimeout(timer)
  }, [])
  return (
    <div className="loading" role="status" aria-label="Opening Claynotes">
      <Mascot pose="float" />
      <Name as="p" />
      <span className="loading-beads" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
    </div>
  )
}
