import { useEffect, useRef, type ReactNode } from 'react'

export function Dialog({ title, close, wide, children }: { title: string; close: () => void; wide?: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      className={wide ? 'wide' : undefined}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onPointerDown={(e) => e.target === e.currentTarget && close()}
    >
      <div className="sheet">
        <h2>{title}</h2>
        {children}
      </div>
    </dialog>
  )
}
