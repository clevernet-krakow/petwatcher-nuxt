// Photos are scaled down in the browser before upload: a phone photo (several MB)
// becomes a small JPEG, which is all the app needs.

export const MAX_FILE_SIZE = 20 * 1024 * 1024

function loadImage (file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Cannot read image'))
    }
    img.src = url
  })
}

function drawJpeg (img, maxDimension, quality) {
  const scale = Math.min(1, maxDimension / Math.max(img.naturalWidth, img.naturalHeight))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(img.naturalWidth * scale)
  canvas.height = Math.round(img.naturalHeight * scale)
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#fff' // transparent PNGs would turn black in JPEG
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', quality)
}

// File -> JPEG data URL with the longer side at most maxDimension px
export async function resizeToJpeg (file, maxDimension = 800, quality = 0.82) {
  return drawJpeg(await loadImage(file), maxDimension, quality)
}

// File -> { full, thumb } JPEG data URLs (one decode for both sizes)
export async function resizeWithThumbnail (file, { full = 1600, thumb = 400 } = {}) {
  const img = await loadImage(file)
  return { full: drawJpeg(img, full, 0.85), thumb: drawJpeg(img, thumb, 0.8) }
}
