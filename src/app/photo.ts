const SIDE = 360

/** Shrinks a picture you choose so it can be kept with its subject. Cut-out pictures keep their see-through parts, unless it is laid on white with `flat`. */
export async function shrinkPhoto(file: Blob, side = SIDE, flat = false): Promise<string> {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    const [w, h] = [img.naturalWidth || side, img.naturalHeight || side]
    const k = Math.min(1, side / Math.max(w, h))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(w * k))
    canvas.height = Math.max(1, Math.round(h * k))
    const pen = canvas.getContext('2d', { willReadFrequently: true })!
    if (flat) {
      pen.fillStyle = '#fff'
      pen.fillRect(0, 0, canvas.width, canvas.height)
    }
    pen.drawImage(img, 0, 0, canvas.width, canvas.height)
    const { data } = pen.getImageData(0, 0, canvas.width, canvas.height)
    const cutOut = data.some((v, i) => i % 4 === 3 && v < 200)
    return cutOut ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.85)
  } catch (e) {
    throw new Error('This picture could not be opened. Try a JPG or PNG.', { cause: e })
  } finally {
    URL.revokeObjectURL(url)
  }
}
