const express = require('express')
const { ObjectId } = require('mongodb')
const { getCollection } = require('../db')
const { decodeDataUrl } = require('../images')
const { isOwnPet } = require('../ownership')
const { asyncHandler, parseId, pickStrings } = require('../utils')
const router = express.Router()

// Pet photo gallery. Each photo keeps a full-size image (~1600 px) and a thumbnail
// (~400 px), both resized in the browser; lists never include the binary data.
// { photo: { petid, userid, caption, takenAt, contentType, data, thumb }, createdAt }

const MAX_FULL_BYTES = 1.5 * 1024 * 1024
const MAX_THUMB_BYTES = 200 * 1024
const MAX_CAPTION = 300
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/
const CACHE_FOREVER = 'private, max-age=31536000, immutable' // image bytes never change for a photo id

const loadPhotos = () => getCollection('photos')

function parseMeta (input) {
  const meta = pickStrings(input, ['caption', 'takenAt'])
  if ((meta.caption || '').length > MAX_CAPTION) {
    return { error: 'Caption is too long' }
  }
  if (meta.takenAt && !DATE_PATTERN.test(meta.takenAt)) {
    return { error: 'Invalid date' }
  }
  return { meta: { caption: meta.caption || '', takenAt: meta.takenAt || '' } }
}

const toClient = doc => ({
  _id: doc._id,
  petid: doc.photo.petid,
  caption: doc.photo.caption,
  takenAt: doc.photo.takenAt,
  createdAt: doc.createdAt,
  url: `/api/photos/${doc._id}/image`,
  thumbUrl: `/api/photos/${doc._id}/thumb`
})

// photos of one pet (?petid=), newest first (by the date taken, then by upload)
router.get('/', asyncHandler(async (req, res) => {
  const petid = String(req.query.petid || '')
  if (!await isOwnPet(petid, req.userId)) {
    return res.sendStatus(404)
  }
  const photos = await loadPhotos()
  const docs = await photos
    .find({ 'photo.petid': petid }, { projection: { 'photo.data': 0, 'photo.thumb': 0 } })
    .sort({ 'photo.takenAt': -1, createdAt: -1 })
    .toArray()
  res.send(docs.map(toClient))
}))

// image bytes (full size or thumbnail)
for (const [path, field] of [['image', 'data'], ['thumb', 'thumb']]) {
  router.get(`/:id/${path}`, asyncHandler(async (req, res) => {
    const id = parseId(req, res)
    if (!id) { return }
    const photos = await loadPhotos()
    const doc = await photos.findOne(
      { _id: id, 'photo.userid': req.userId },
      { projection: { [`photo.${field}`]: 1, 'photo.contentType': 1 } }
    )
    if (!doc) {
      return res.sendStatus(404)
    }
    const bytes = doc.photo[field]
    res.set('Cache-Control', CACHE_FOREVER)
    res.type(doc.photo.contentType).send(Buffer.from(bytes.buffer || bytes))
  }))
}

// upload one photo: { photo: { petid, image, thumb, caption, takenAt } } (image/thumb = data URLs)
router.post('/', asyncHandler(async (req, res) => {
  const input = req.body.photo || {}
  const { meta, error } = parseMeta(input)
  if (error) {
    return res.status(400).json({ error })
  }
  const full = decodeDataUrl(input.image)
  const thumb = decodeDataUrl(input.thumb)
  if (!full || !thumb || full.data.length > MAX_FULL_BYTES || thumb.data.length > MAX_THUMB_BYTES) {
    return res.status(400).json({ error: 'Invalid image' })
  }
  const petid = String(input.petid || '')
  if (!await isOwnPet(petid, req.userId)) {
    return res.sendStatus(404)
  }
  const photos = await loadPhotos()
  const doc = {
    photo: { petid, userid: req.userId, ...meta, contentType: full.contentType, data: full.data, thumb: thumb.data },
    createdAt: new Date()
  }
  const result = await photos.insertOne(doc)
  res.status(201).json(toClient({ ...doc, _id: result.insertedId }))
}))

// edit caption / date taken
router.post('/:id', asyncHandler(async (req, res) => {
  const id = parseId(req, res)
  if (!id) { return }
  const { meta, error } = parseMeta(req.body.photo)
  if (error) {
    return res.status(400).json({ error })
  }
  const photos = await loadPhotos()
  const result = await photos.updateOne(
    { _id: id, 'photo.userid': req.userId },
    { $set: { 'photo.caption': meta.caption, 'photo.takenAt': meta.takenAt } }
  )
  res.sendStatus(result.matchedCount ? 200 : 404)
}))

// use as the pet's main (profile) photo
router.post('/:id/set-profile', asyncHandler(async (req, res) => {
  const id = parseId(req, res)
  if (!id) { return }
  const photos = await loadPhotos()
  const doc = await photos.findOne({ _id: id, 'photo.userid': req.userId })
  if (!doc) {
    return res.sendStatus(404)
  }
  const pets = await getCollection('pets')
  await pets.updateOne(
    { _id: new ObjectId(doc.photo.petid), 'pet.userid': req.userId },
    {
      $set: { image: { data: doc.photo.data, contentType: doc.photo.contentType, version: Date.now() } },
      $unset: { 'pet.petimage': '' } // legacy base64 photo, if any
    }
  )
  res.sendStatus(200)
}))

// delete
router.delete('/:id', asyncHandler(async (req, res) => {
  const id = parseId(req, res)
  if (!id) { return }
  const photos = await loadPhotos()
  const result = await photos.deleteOne({ _id: id, 'photo.userid': req.userId })
  res.sendStatus(result.deletedCount ? 200 : 404)
}))

module.exports = router
