import { useEffect, useState } from 'react'
import { Icon } from '../ui/Icon'
import { store } from './store'

type Timer = { kind: 'focus' | 'break'; endsAt: number }
const KEY = 'claynotes-timer'
const MINUTES = { focus: 25, break: 5 }

const saved = () => {
  try {
    const t = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Timer | null
    // One that ended long ago has nothing left to say.
    return t && t.endsAt > Date.now() - 600_000 ? t : null
  } catch {
    return null
  }
}
const timer = store<Timer | null>(saved())
export const useTimer = timer.use

let sound: AudioContext | undefined

export function startTimer(kind: Timer['kind']) {
  // Sound is only allowed if it is prepared while you are tapping something.
  sound ??= new AudioContext()
  void sound.resume()
  const next = { kind, endsAt: Date.now() + MINUTES[kind] * 60_000 }
  timer.set(next)
  localStorage.setItem(KEY, JSON.stringify(next))
}
export function stopTimer() {
  timer.set(null)
  localStorage.removeItem(KEY)
}

/** Two soft notes. */
function chime() {
  if (!sound) return
  for (const [i, pitch] of [523, 659].entries()) {
    const at = sound.currentTime + i * 0.28
    const [tone, volume] = [sound.createOscillator(), sound.createGain()]
    tone.frequency.value = pitch
    volume.gain.setValueAtTime(0, at)
    volume.gain.linearRampToValueAtTime(0.18, at + 0.03)
    volume.gain.exponentialRampToValueAtTime(0.001, at + 1.1)
    tone.connect(volume).connect(sound.destination)
    tone.start(at)
    tone.stop(at + 1.2)
  }
}

export function TimerPill() {
  const now = timer.use()
  return now && <Pill key={now.endsAt} timer={now} />
}

function Pill({ timer: { kind, endsAt } }: { timer: Timer }) {
  const [left, setLeft] = useState(() => Math.ceil((endsAt - Date.now()) / 1000))
  useEffect(() => {
    if (endsAt <= Date.now()) return
    const t = setInterval(() => {
      const next = Math.ceil((endsAt - Date.now()) / 1000)
      setLeft(next)
      if (next > 0) return
      clearInterval(t)
      chime()
    }, 1000)
    return () => clearInterval(t)
  }, [endsAt])
  const other = kind === 'focus' ? 'break' : 'focus'
  return (
    <div className="pill" role="group" aria-label="Focus timer">
      <Icon name="clock" />
      {left > 0 ? (
        <span role="timer">
          {kind === 'focus' ? 'Focus' : 'Break'} {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}
        </span>
      ) : (
        <>
          <span role="status">{kind === 'focus' ? 'Time for a break' : 'Break is over'}</span>
          <button onClick={() => startTimer(other)}>{MINUTES[other]} min</button>
        </>
      )}
      <button aria-label="Stop the timer" onClick={stopTimer}>
        <Icon name="close" />
      </button>
    </div>
  )
}
