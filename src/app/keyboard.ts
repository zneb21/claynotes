/**
 * Fits the screen above the on-screen keyboard.
 *
 * An iPad does not make the page smaller for its keyboard. It pushes the whole page up instead, sidebar included.
 * Here the quiz and the dialogs shrink to the space that is left, and the page is put back where it was.
 */
const root = document.documentElement
/** A keyboard is taller than this. The small bar shown with a real keyboard is not. */
const TALL = 150

export function startKeyboard() {
  const seen = window.visualViewport
  if (!seen) return
  let before = scrollY

  const fit = () => {
    const field = document.activeElement
    const typing = field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement
    const open = typing && root.clientHeight - seen.height * seen.scale > TALL
    if (!open) {
      delete root.dataset.keyboard
      return
    }
    const opening = !('keyboard' in root.dataset)
    root.style.setProperty('--seen', `${Math.round(seen.height)}px`)
    root.dataset.keyboard = ''
    // Someone who zoomed in moves around the page on purpose.
    if (seen.scale > 1.01 || !field.closest('.quiz, dialog')) return
    if (opening) field.scrollIntoView({ block: 'nearest' })
    if (seen.offsetTop > 1 || Math.abs(scrollY - before) > 1) scrollTo(0, before)
  }

  addEventListener('focusin', (e) => {
    if (!('keyboard' in root.dataset)) before = e.target instanceof Element && e.target.closest('.quiz') ? 0 : scrollY
  })
  addEventListener('focusout', () => setTimeout(fit))
  seen.addEventListener('resize', fit)
  seen.addEventListener('scroll', fit)
}
