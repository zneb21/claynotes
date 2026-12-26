import { useEffect } from 'react'
import { store } from './store'

type Message = { text: string; undo?: () => unknown }
const message = store<Message | null>(null)

export const toast = (text: string, undo?: () => unknown) => message.set({ text, ...(undo && { undo }) })

export function Toast() {
  const now = message.use()
  useEffect(() => {
    if (!now) return
    const timer = setTimeout(() => message.set(null), now.undo ? 8000 : 4000)
    return () => clearTimeout(timer)
  }, [now])
  return (
    <div className="toasts" role="status">
      {now && (
        <div className="toast">
          {now.text}
          {now.undo && (
            <button
              onClick={() => {
                now.undo?.()
                message.set(null)
              }}
            >
              Undo
            </button>
          )}
        </div>
      )}
    </div>
  )
}
