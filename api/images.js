// Pet photos are stored as binary data in pets.image ({ data, contentType, version })
// and served by GET /api/pets/:id/image, so pet lists stay small.
// Old records keep the photo as a base64 data URL in pet.petimage - still readable.

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
const MAX_IMAGE_BYTES = 1024 * 1024 // client resizes photos to ~50-150 KB, this is just a safety limit

function decodeDataUrl (value) {
  const match = /^data:([a-z/+-]+);base64,(.+)$/.exec(value || '')
  if (!match || !ALLOWED_TYPES.includes(match[1])) {
    return null
  }
  return { contentType: match[1], data: Buffer.from(match[2], 'base64') }
}

// Parses the "image" field of a create/update request:
// undefined -> keep current photo, null/'' -> remove it, data URL -> new photo
function parseImageInput (value) {
  if (value === undefined) {
    return { keep: true }
  }
  if (value === null || value === '') {
    return { remove: true }
  }
  const decoded = typeof value === 'string' ? decodeDataUrl(value) : null
  if (!decoded) {
    return { error: 'Invalid pet image' }
  }
  if (decoded.data.length > MAX_IMAGE_BYTES) {
    return { error: 'Pet image is too large' }
  }
  return { image: { ...decoded, version: Date.now() } }
}

// Photo from a pet document (new binary format or legacy data URL)
function readImage (doc) {
  if (doc.image && doc.image.data) {
    // the driver returns BSON Binary - .buffer is the Node Buffer
    const data = doc.image.data.buffer || doc.image.data
    return { contentType: doc.image.contentType, data: Buffer.from(data) }
  }
  return doc.pet && doc.pet.petimage ? decodeDataUrl(doc.pet.petimage) : null
}

module.exports = { parseImageInput, readImage, decodeDataUrl }
