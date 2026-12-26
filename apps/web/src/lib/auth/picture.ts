/** The longest picture an account may hold, as text: about 30 KB. */
const MAX_LENGTH = 40_000
const SIZE = 160

/**
 * Whether this is a picture the person chose in Settings. Those are stored as
 * small data URLs. Photos that come along with Google or GitHub sign-in are web
 * addresses; nobody picked them for Kofa, so they aren't shown.
 */
export function isOwnPicture(image: unknown): image is string {
  return (
    typeof image === 'string' &&
    image.length <= MAX_LENGTH &&
    /^data:image\/(?:webp|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(image)
  )
}

/** Crops a chosen file to a small square. Fails when it isn't a picture. */
export async function pictureFrom(file: Blob): Promise<string> {
  const source = await createImageBitmap(file)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = SIZE
  const side = Math.min(source.width, source.height)
  const context = canvas.getContext('2d')!
  // JPEG has no transparency, so see-through parts get the page's paper colour.
  context.fillStyle = '#f6f5f1'
  context.fillRect(0, 0, SIZE, SIZE)
  context.imageSmoothingQuality = 'high'
  const [left, top] = [(source.width - side) / 2, (source.height - side) / 2]
  context.drawImage(source, left, top, side, side, 0, 0, SIZE, SIZE)
  source.close()
  // Browsers that can't write WebP answer with a PNG, which may be too large.
  const webp = canvas.toDataURL('image/webp', 0.85)
  const picture = webp.startsWith('data:image/webp')
    ? webp
    : canvas.toDataURL('image/jpeg', 0.85)
  if (!isOwnPicture(picture)) throw new Error('Picture too large')
  return picture
}
