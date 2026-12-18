const express = require('express')
const { getCollection } = require('../db')
const { readImage } = require('../images')
const { asyncHandler } = require('../utils')
const { medicationStatus, toIsoDate } = require('../medications-shared')
const router = express.Router()

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{10,40}$/

async function findByToken (token) {
  if (!TOKEN_PATTERN.test(token)) {
    return null
  }
  const pets = await getCollection('pets')
  return pets.findOne({ 'pet.shareToken': token }, { projection: { pet: 1, image: 1 } })
}

// Public rescue-card page: no login, reachable by anyone who scans the pet's QR/NFC tag.
// Only ever returns a hand-picked subset of one pet's data - never the raw document.

// Simple per-IP rate limit (fixed window) - this is a public, unauthenticated endpoint
const WINDOW_MS = 60 * 1000
const MAX_PER_WINDOW = 30
const hits = new Map() // ip -> { count, resetAt }

function rateLimited (req) {
  const ip = req.ip || 'unknown'
  const now = Date.now()
  const entry = hits.get(ip)
  if (!entry || now > entry.resetAt) {
    hits.set(ip, { count: 1, resetAt: now + WINDOW_MS })
    return false
  }
  entry.count++
  return entry.count > MAX_PER_WINDOW
}

// occasionally drop expired entries so the map doesn't grow forever
setInterval(() => {
  const now = Date.now()
  for (const [ip, entry] of hits) {
    if (now > entry.resetAt) { hits.delete(ip) }
  }
}, WINDOW_MS).unref()

router.get('/pets/:token', asyncHandler(async (req, res) => {
  if (rateLimited(req)) {
    return res.status(429).json({ error: 'Too many requests' })
  }

  const token = String(req.params.token || '')
  const doc = await findByToken(token)
  if (!doc) {
    return res.sendStatus(404)
  }

  const p = doc.pet
  const missing = p.status === 'missing'
  const hasImage = (doc.image && doc.image.data) || p.petimage

  const card = {
    petname: p.petname,
    petkind: p.petkind || '',
    petbreed: p.petbreed || '',
    birthdate: p.birthdate || '',
    sex: p.sex || '',
    weight: p.weight || null,
    status: missing ? 'missing' : 'normal',
    contactPhone: p.contactPhone || '',
    imageUrl: hasImage ? `/api/public/pets/${token}/image` : null
  }

  if (missing) {
    card.allergies = p.allergies || ''
    card.chip = p.chip || ''

    const [medications, contacts] = await Promise.all([getCollection('medications'), getCollection('contacts')])
    const petid = String(doc._id)
    const today = toIsoDate()
    const currentMeds = (await medications.find({ 'medication.userid': p.userid, 'medication.petid': petid }).toArray())
      .filter(m => medicationStatus(m.medication, today) !== 'finished')
    card.medications = currentMeds.map(m => ({
      name: m.medication.name,
      dose: m.medication.dose || '',
      notes: m.medication.notes || ''
    }))

    const vet = await contacts.findOne({
      'contact.userid': p.userid,
      'contact.type': 'vet',
      $or: [{ 'contact.petids': petid }, { 'contact.allPets': true }]
    })
    card.vet = vet ? { name: vet.contact.name, phone: vet.contact.phone || '', address: vet.contact.address || '' } : null
  }

  res.send(card)
}))

router.get('/pets/:token/image', asyncHandler(async (req, res) => {
  if (rateLimited(req)) {
    return res.status(429).json({ error: 'Too many requests' })
  }

  const doc = await findByToken(String(req.params.token || ''))
  const image = doc && readImage(doc)
  if (!image) {
    return res.sendStatus(404)
  }
  // not versioned (unlike the owner's /api/pets/:id/image) - a changed photo should show up soon
  res.set('Cache-Control', 'public, max-age=3600')
  res.type(image.contentType).send(image.data)
}))

module.exports = router
