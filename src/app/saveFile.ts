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
