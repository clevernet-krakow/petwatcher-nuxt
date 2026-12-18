const crypto = require('crypto')
const express = require('express')
const { getCollection } = require('../db')
const { parseImageInput, readImage, decodeDataUrl } = require('../images')
const { recordProfileWeight, syncPetWeight } = require('../weights')
const traccar = require('../traccar')
const { asyncHandler, parseId, pickStrings } = require('../utils')
const router = express.Router()

// userid is never taken from the client - it's always the logged-in user (req.userId)
const PET_TEXT_FIELDS = ['petname', 'petkind', 'petbreed', 'petinfo', 'chip', 'allergies', 'contactPhone']
const SEXES = ['male', 'female']
const MAX_WEIGHT_KG = 500
const PHONE_PATTERN = /^[+0-9 ()-]{3,30}$/
const STATUSES = ['normal', 'missing']

// Unguessable id for the public rescue-card URL - not the Mongo _id, so it can't be enumerated
const generateShareToken = () => crypto.randomBytes(15).toString('base64url')

// Validates and normalizes pet data from the client; returns { pet } or { error }
function parsePet (input) {
  const source = input || {}
  const pet = pickStrings(source, PET_TEXT_FIELDS)
  if (!pet.petname) {
    return { error: 'Pet name is required' }
  }

  if (source.birthdate) {
    const birthdate = String(source.birthdate)
    const date = new Date(birthdate)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(birthdate) || isNaN(date) || date > new Date()) {
      return { error: 'Invalid birth date' }
    }
    pet.birthdate = birthdate
  }

  if (source.sex) {
    if (!SEXES.includes(source.sex)) {
      return { error: 'Invalid sex' }
    }
    pet.sex = source.sex
  }

  if (source.weight !== undefined && source.weight !== null && source.weight !== '') {
    const weight = Number(source.weight)
    if (!isFinite(weight) || weight <= 0 || weight > MAX_WEIGHT_KG) {
      return { error: 'Invalid weight' }
    }
    pet.weight = Math.round(weight * 100) / 100
  }

  if (source.neutered !== undefined) {
    pet.neutered = source.neutered === true
  }

  // GPS tracker id (IMEI / device id configured in the tracker); empty = no tracker
  const gps = typeof source.gpsDeviceId === 'string' ? source.gpsDeviceId.replace(/\s/g, '') : ''
  if (gps) {
    if (!/^[A-Za-z0-9_-]{3,40}$/.test(gps)) {
      return { error: 'Invalid GPS tracker id' }
    }
    pet.gpsDeviceId = gps
  }

  // shown on the public rescue card - phone to call if the pet is found
  if (pet.contactPhone && !PHONE_PATTERN.test(pet.contactPhone)) {
    return { error: 'Invalid contact phone number' }
  }

  return { pet }
}

const loadPetsCollection = () => getCollection('pets')

// A tracker can be linked to one pet only (also enforced by a unique index)
async function trackerTaken (gpsDeviceId, exceptPetId) {
  if (!gpsDeviceId) {
    return false
  }
  const pets = await loadPetsCollection()
  const filter = { 'pet.gpsDeviceId': gpsDeviceId }
  if (exceptPetId) {
    filter._id = { $ne: exceptPetId }
  }
  return !!(await pets.findOne(filter, { projection: { _id: 1 } }))
}

// A tracker taken off a pet (removed, changed, pet or account deleted) is removed from Traccar
// too, so it doesn't stay there (and in the simulator) forever. Best effort, like registering.
async function unregisterTracker (gpsDeviceId) {
  if (!gpsDeviceId) {
    return
  }
  try {
    await traccar.removeDevice(gpsDeviceId)
  } catch (e) {
    console.error('could not remove GPS tracker:', e.message) // eslint-disable-line no-console
  }
}

// Traccar drops positions from devices it doesn't know - register the tracker right away.
// Best effort: if Traccar is down, the device is registered on the first map view instead.
async function registerTracker (pet) {
  if (!pet.gpsDeviceId) {
    return
  }
  try {
    await traccar.ensureDevice(pet.gpsDeviceId, pet.petname)
  } catch (e) {
    console.error('could not register GPS tracker:', e.message) // eslint-disable-line no-console
  }
}

// Pets without photo data - adds imageUrl (versioned, so the browser can cache it forever)
async function findPets (match) {
  const pets = await loadPetsCollection()
  const docs = await pets.aggregate([
    { $match: match },
    { $sort: { createdAt: 1 } },
    {
      $project: {
        pet: 1,
        createdAt: 1,
        imageVersion: '$image.version',
        hasLegacyImage: { $gt: [{ $strLenBytes: { $ifNull: ['$pet.petimage', ''] } }, 0] }
      }
    },
    { $unset: 'pet.petimage' }
  ]).toArray()

  return docs.map(({ imageVersion, hasLegacyImage, ...doc }) => {
    const version = imageVersion || (hasLegacyImage ? 'legacy' : null)
    return { ...doc, imageUrl: version ? `/api/pets/${doc._id}/image?v=${version}` : null }
  })
}

// get pets of the logged-in user
router.get('/', asyncHandler(async (req, res) => {
  res.send(await findPets({ 'pet.userid': req.userId }))
}))

// get single pet
router.get('/:id', asyncHandler(async (req, res) => {
  const id = parseId(req, res)
  if (!id) { return }
  const [pet] = await findPets({ _id: id, 'pet.userid': req.userId })
  if (!pet) {
    return res.sendStatus(404)
  }
  // backfill for pets created before the rescue-card feature existed
  if (!pet.pet.shareToken) {
    pet.pet.shareToken = generateShareToken()
    pet.pet.status = pet.pet.status || 'normal'
    const pets = await loadPetsCollection()
    await pets.updateOne({ _id: id }, { $set: { 'pet.shareToken': pet.pet.shareToken, 'pet.status': pet.pet.status } })
  }
  res.send(pet)
}))

// get pet photo
router.get('/:id/image', asyncHandler(async (req, res) => {
  const id = parseId(req, res)
  if (!id) { return }
  const pets = await loadPetsCollection()
  const doc = await pets.findOne({ _id: id, 'pet.userid': req.userId }, { projection: { image: 1, 'pet.petimage': 1 } })
  const image = doc && readImage(doc)
  if (!image) {
    return res.sendStatus(404)
  }
  // URL contains the image version, so it never changes for a given photo
  res.set('Cache-Control', 'private, max-age=31536000, immutable')
  res.type(image.contentType).send(image.data)
}))

// add pet
router.post('/', asyncHandler(async (req, res) => {
  const { pet, error } = parsePet(req.body.pet)
  if (error) {
    return res.status(400).json({ error })
  }
  const imageInput = parseImageInput(req.body.image)
  if (imageInput.error) {
    return res.status(400).json({ error: imageInput.error })
  }
  if (await trackerTaken(pet.gpsDeviceId)) {
    return res.status(409).json({ error: 'Ten lokalizator GPS jest już przypisany do innego zwierzaka' })
  }
  const pets = await loadPetsCollection()
  const result = await pets.insertOne({
    pet: { ...pet, userid: req.userId, shareToken: generateShareToken(), status: 'normal' },
    ...(imageInput.image && { image: imageInput.image }),
    createdAt: new Date()
  })
  // the weight from the form starts the weight history
  await recordProfileWeight(String(result.insertedId), req.userId, pet.weight)
  await registerTracker(pet)
  res.status(201).json({ _id: result.insertedId })
}))

// edit pet
router.post('/:id', asyncHandler(async (req, res) => {
  const id = parseId(req, res)
  if (!id) { return }
  const { pet, error } = parsePet(req.body.pet)
  if (error) {
    return res.status(400).json({ error })
  }
  const imageInput = parseImageInput(req.body.image)
  if (imageInput.error) {
    return res.status(400).json({ error: imageInput.error })
  }
  const pets = await loadPetsCollection()
  const existing = await pets.findOne(
    { _id: id, 'pet.userid': req.userId },
    { projection: { image: 1, 'pet.petimage': 1, 'pet.gpsDeviceId': 1, 'pet.shareToken': 1, 'pet.status': 1 } }
  )
  if (!existing) {
    return res.sendStatus(404)
  }
  if (await trackerTaken(pet.gpsDeviceId, id)) {
    return res.status(409).json({ error: 'Ten lokalizator GPS jest już przypisany do innego zwierzaka' })
  }

  // $set of "pet" replaces the whole subdocument - carry over fields the edit form doesn't send
  const update = {
    $set: {
      pet: {
        ...pet,
        userid: req.userId,
        shareToken: existing.pet.shareToken || generateShareToken(),
        status: existing.pet.status || 'normal'
      }
    }
  }
  if (imageInput.image) {
    update.$set.image = imageInput.image
  } else if (imageInput.remove) {
    update.$unset = { image: '' }
  } else if (!existing.image && existing.pet && existing.pet.petimage) {
    const legacy = decodeDataUrl(existing.pet.petimage)
    if (legacy) {
      update.$set.image = { ...legacy, version: Date.now() }
    }
  }
  await pets.updateOne({ _id: id }, update)
  if (pet.weight === undefined) {
    // weight left empty in the form - keep showing the latest measurement
    await syncPetWeight(req.params.id)
  } else {
    await recordProfileWeight(req.params.id, req.userId, pet.weight)
  }
  if (existing.pet.gpsDeviceId && existing.pet.gpsDeviceId !== pet.gpsDeviceId) {
    await unregisterTracker(existing.pet.gpsDeviceId)
  }
  await registerTracker(pet)
  res.sendStatus(200)
}))

// toggle the rescue-card status (normal / missing) - shown on the public page at pet.shareToken
router.post('/:id/status', asyncHandler(async (req, res) => {
  const id = parseId(req, res)
  if (!id) { return }
  const status = String((req.body || {}).status || '')
  if (!STATUSES.includes(status)) {
    return res.status(400).json({ error: 'Invalid status' })
  }
  const pets = await loadPetsCollection()
  const result = await pets.updateOne({ _id: id, 'pet.userid': req.userId }, { $set: { 'pet.status': status } })
  res.sendStatus(result.matchedCount ? 200 : 404)
}))

// delete pet together with its notes, events, treatments, weight history, medications and photos
router.delete('/:id', asyncHandler(async (req, res) => {
  const id = parseId(req, res)
  if (!id) { return }
  const pets = await loadPetsCollection()
  const deleted = await pets.findOne({ _id: id, 'pet.userid': req.userId }, { projection: { 'pet.petname': 1, 'pet.gpsDeviceId': 1 } })
  const result = await pets.deleteOne({ _id: id, 'pet.userid': req.userId })
  if (result.deletedCount) {
    const [notes, events, treatments, weights, medications, doses, contacts, expenses, photos] = await Promise.all(
      ['notes', 'events', 'treatments', 'weights', 'medications', 'medicationDoses', 'contacts', 'expenses', 'photos'].map(getCollection)
    )
    await Promise.all([
      photos.deleteMany({ 'photo.petid': req.params.id }),
      // expenses stay in the totals - they become general, remembering the pet's name
      expenses.updateMany(
        { 'expense.petid': req.params.id },
        { $set: { 'expense.petid': '', 'expense.deletedPetName': deleted.pet.petname } }
      ),
      // contacts stay (a vet is still a vet) - just unlinked from this pet
      contacts.updateMany({ 'contact.petids': req.params.id }, { $pull: { 'contact.petids': req.params.id } }),
      medications.deleteMany({ 'medication.petid': req.params.id }),
      doses.deleteMany({ 'dose.petid': req.params.id }),
      weights.deleteMany({ 'weight.petid': req.params.id }),
      notes.deleteMany({ 'note.petid': req.params.id }),
      events.deleteMany({ 'note.petid': req.params.id }),
      treatments.deleteMany({ 'treatment.petid': req.params.id })
    ])
  }
  if (result.deletedCount) {
    await unregisterTracker(deleted.pet.gpsDeviceId)
  }
  res.sendStatus(result.deletedCount ? 200 : 404)
}))

module.exports = router
