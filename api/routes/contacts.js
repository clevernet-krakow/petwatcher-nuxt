const express = require('express')
const { ObjectId } = require('mongodb')
const { getCollection } = require('../db')
const { asyncHandler, parseId, pickStrings } = require('../utils')
const router = express.Router()

// Vet, groomer, pet hotel... linked to any number of the user's pets (petids),
// or to all of them (allPets - set when saved without picking any pet). When a pet
// is deleted it's pulled from petids; allPets stays false, so a contact whose last
// pet is gone doesn't suddenly show up for the other pets.
const CONTACT_TYPES = ['vet', 'groomer', 'hotel', 'sitter', 'other']
const PHONE_PATTERN = /^[+0-9 ()-]{3,30}$/
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const MAX_LENGTH = 500

const loadContacts = () => getCollection('contacts')

// Returns { contact } or { status, error }
async function parseContact (input, userId) {
  const source = input || {}
  const c = pickStrings(source, ['type', 'name', 'phone', 'email', 'address', 'notes'])
  if (!CONTACT_TYPES.includes(c.type) || !c.name) {
    return { status: 400, error: 'Type and name are required' }
  }
  if (Object.values(c).some(v => v.length > MAX_LENGTH)) {
    return { status: 400, error: 'Text is too long' }
  }
  if (c.phone && !PHONE_PATTERN.test(c.phone)) {
    return { status: 400, error: 'Invalid phone number' }
  }
  if (c.email && !EMAIL_PATTERN.test(c.email)) {
    return { status: 400, error: 'Invalid e-mail' }
  }

  const petids = Array.isArray(source.petids) ? [...new Set(source.petids.map(String))] : []
  if (petids.length) {
    if (!petids.every(id => ObjectId.isValid(id))) {
      return { status: 404, error: 'Pet not found' }
    }
    const pets = await getCollection('pets')
    const own = await pets.countDocuments({ _id: { $in: petids.map(id => new ObjectId(id)) }, 'pet.userid': userId })
    if (own !== petids.length) {
      return { status: 404, error: 'Pet not found' }
    }
  }
  return { contact: { ...c, petids, allPets: petids.length === 0, userid: userId } }
}

// list (?petid= - contacts of that pet plus the ones for all pets)
router.get('/', asyncHandler(async (req, res) => {
  const filter = { 'contact.userid': req.userId }
  if (req.query.petid) {
    filter.$or = [{ 'contact.petids': String(req.query.petid) }, { 'contact.allPets': true }]
  }
  const contacts = await loadContacts()
  res.send(await contacts.find(filter).sort({ 'contact.type': 1, 'contact.name': 1 }).toArray())
}))

// add
router.post('/', asyncHandler(async (req, res) => {
  const { contact, status, error } = await parseContact(req.body.contact, req.userId)
  if (error) {
    return res.status(status).json({ error })
  }
  const contacts = await loadContacts()
  const result = await contacts.insertOne({ contact, createdAt: new Date() })
  res.status(201).json({ _id: result.insertedId })
}))

// edit
router.post('/:id', asyncHandler(async (req, res) => {
  const id = parseId(req, res)
  if (!id) { return }
  const { contact, status, error } = await parseContact(req.body.contact, req.userId)
  if (error) {
    return res.status(status).json({ error })
  }
  const contacts = await loadContacts()
  const result = await contacts.updateOne({ _id: id, 'contact.userid': req.userId }, { $set: { contact } })
  res.sendStatus(result.matchedCount ? 200 : 404)
}))

// delete
router.delete('/:id', asyncHandler(async (req, res) => {
  const id = parseId(req, res)
  if (!id) { return }
  const contacts = await loadContacts()
  const result = await contacts.deleteOne({ _id: id, 'contact.userid': req.userId })
  res.sendStatus(result.deletedCount ? 200 : 404)
}))

module.exports = router
