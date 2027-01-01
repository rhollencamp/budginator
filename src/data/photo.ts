/**
 * Shrinking a photo before it is uploaded.
 *
 * A phone's camera produces several megabytes, and a receipt needs to be
 * legible rather than beautiful. Redrawing it also turns whatever the phone
 * took into a JPEG the right way up, and leaves behind the metadata it was
 * taken with — including where.
 */

/** Long enough that the small print on a long receipt still reads. */
const MAX_EDGE_PX = 2400
const JPEG_QUALITY = 0.75

/** Scales a size down to fit, keeping its shape. Never scales up. */
export function fitWithin(
  width: number,
  height: number,
  maxEdge: number,
): { width: number; height: number } {
  const scale = Math.min(1, maxEdge / Math.max(width, height))

  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  }
}

export async function shrinkPhoto(file: Blob): Promise<Blob> {
  const url = URL.createObjectURL(file)

  try {
    // An <img> rather than `createImageBitmap`: it applies the camera's
    // rotation flag by default in every browser.
    const image = new Image()
    image.src = url
    await image.decode()

    const { width, height } = fitWithin(
      image.naturalWidth,
      image.naturalHeight,
      MAX_EDGE_PX,
    )
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height

    const context = canvas.getContext('2d')
    if (!context) throw new Error('no canvas')
    // JPEG has no transparency, and a see-through screenshot would turn black.
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, width, height)
    context.drawImage(image, 0, 0, width, height)

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY),
    )
    if (!blob) throw new Error('no image')
    return blob
  } catch {
    throw new Error('Could not read that photo. Try taking it again.')
  } finally {
    URL.revokeObjectURL(url)
  }
}
