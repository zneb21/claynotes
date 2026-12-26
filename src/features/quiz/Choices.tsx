import { useEffect, useLayoutEffect, useRef } from 'react'
import { Icon } from '../../ui/Icon'

/** Answers sit 2 by 2 when every one is short enough to read at a glance there, or else in one column. */
function fit(box: HTMLElement) {
  box.classList.remove('two')
  if (box.offsetWidth < 560) return
  box.classList.add('two')
  const lines = (e: HTMLElement) => Math.round(e.offsetHeight / parseFloat(getComputedStyle(e).lineHeight))
  if ([...box.querySelectorAll<HTMLElement>('.choice>span')].some((e) => (e.textContent?.length ?? 0) > 36 || lines(e) > 2)) box.classList.remove('two')
}

type Props = { choices: string[]; picked: string; pick: (choice: string) => void; answer?: string }

/** With `answer`, the choices are marked right and wrong and can no longer change. */
export function Choices({ choices, picked, pick, answer }: Props) {
  const box = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = box.current!
    fit(el)
    let width = el.offsetWidth
    const watch = new ResizeObserver(() => {
      if (el.offsetWidth === width) return
      width = el.offsetWidth
      fit(el)
    })
    watch.observe(el)
    return () => watch.disconnect()
  }, [choices])
  // A to D on a keyboard pick an answer.
  useEffect(() => {
    if (answer !== undefined) return
    const key = (e: KeyboardEvent) => {
      const choice = choices['abcd'.indexOf(e.key.toLowerCase())]
      if (choice === undefined || e.key.length !== 1 || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return
      pick(choice)
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [choices, answer, pick])
  return (
    <div className="choices" ref={box} data-checked={answer !== undefined || undefined}>
      {choices.map((c, i) => {
        const mark = answer === undefined ? '' : c === answer ? 'yes' : c === picked ? 'no' : ''
        return (
          <button key={c} type="button" className={`choice ${mark}`} disabled={answer !== undefined} aria-pressed={answer === undefined ? c === picked : undefined} onClick={() => pick(c)}>
            <i>{mark ? <Icon name={mark === 'yes' ? 'check' : 'close'} /> : 'ABCD'[i]}</i>
            <span>{c}</span>
            {mark && <small className="sr">{mark === 'yes' ? 'Correct answer' : 'Your answer'}</small>}
          </button>
        )
      })}
    </div>
  )
}
