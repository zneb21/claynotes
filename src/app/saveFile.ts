const touch = () => matchMedia('(pointer: coarse)').matches

/** On an iPad the share sheet can put a file in Files, AirDrop or Drive. Elsewhere it downloads. */
export async function saveFile(blob: Blob, name: string) {
  const file = new File([blob], name, { type: blob.type })
  if (touch() && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return true
    } catch (e) {
      if (e instanceof Error && e.name === 'AbortError') return false
    }
  }
  const url = URL.createObjectURL(blob)
  const link = Object.assign(document.createElement('a'), { href: url, download: name })
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
  return true
}

/** True where the share sheet takes files. On an iPad that sheet also has Print. */
export const canShareFiles = () => touch() && !!navigator.canShare?.({ files: [new File([''], 'a.pdf', { type: 'application/pdf' })] })

let frame: HTMLIFrameElement | undefined
/** Opens the print window of a computer. */
export async function printFile(blob: Blob) {
  frame?.remove()
  const url = URL.createObjectURL(blob)
  frame = Object.assign(document.createElement('iframe'), { src: url, title: 'Printing', className: 'printing' })
  const loaded = new Promise((done) => frame!.addEventListener('load', done, { once: true }))
  document.body.append(frame)
  await loaded
  frame.contentWindow!.focus()
  frame.contentWindow!.print()
  setTimeout(() => URL.revokeObjectURL(url), 600_000)
  return true
}
