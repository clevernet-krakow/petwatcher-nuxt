const express = require('express')
const { ObjectId } = require('mongodb')
const { getCollection } = require('../db')
const { setAuthCookie, clearAuthCookie } = require('../auth')
const { hashPassword, parseAvatar, publicUser, validateEmail, validateNewPassword, verifyPassword } = require('../users')
const traccar = require('../traccar')
const { asyncHandler, pickStrings } = require('../utils')
const router = express.Router()

const loadUsersCollection = () => getCollection('users')
const findCurrentUser = (req, users) => users.findOne({ _id: new ObjectId(req.userId) })

// change e-mail (empty string removes it)
router.post('/email', asyncHandler(async (req, res) => {
  const { email = '' } = pickStrings(req.body, ['email'])
  const error = validateEmail(email)
  if (error) {
    return res.status(400).json({ error })
  }
  const users = await loadUsersCollection()
  await users.updateOne({ _id: new ObjectId(req.userId) }, { $set: { email } })
  res.json(publicUser(await findCurrentUser(req, users)))
}))

// pick an avatar ({ icon, color } from the offered set)
router.post('/avatar', asyncHandler(async (req, res) => {
  const avatar = parseAvatar(req.body.avatar)
  if (!avatar) {
    return res.status(400).json({ error: 'Invalid avatar' })
  }
  const users = await loadUsersCollection()
  await users.updateOne({ _id: new ObjectId(req.userId) }, { $set: { avatar } })
  res.json(publicUser(await findCurrentUser(req, users)))
}))

// change password - requires the current one; logs out other devices
router.post('/password', asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = pickStrings(req.body, ['currentPassword', 'newPassword'])
  const users = await loadUsersCollection()
  const user = await findCurrentUser(req, users)
  if (!await verifyPassword(user, currentPassword, users)) {
    return res.status(403).json({ error: 'Obecne hasło jest nieprawidłowe' })
  }
  const error = validateNewPassword(newPassword)
  if (error) {
    return res.status(400).json({ error })
  }
  await users.updateOne({ _id: user._id }, {
    $set: { password: await hashPassword(newPassword), passwordChangedAt: new Date() }
  })
  // tokens issued before passwordChangedAt are rejected - give this browser a fresh one
  setAuthCookie(res, user)
  res.sendStatus(204)
}))

// delete account with all pets (and their photos), notes, events, treatments, weight history, medications, contacts, expenses and photos
router.delete('/', asyncHandler(async (req, res) => {
  const { password } = pickStrings(req.body, ['password'])
  const users = await loadUsersCollection()
  const user = await findCurrentUser(req, users)
  if (!await verifyPassword(user, password, users)) {
    return res.status(403).json({ error: 'Nieprawidłowe hasło' })
  }

  const [pets, notes, events, treatments, weights, medications, doses, contacts, expenses, photos] = await Promise.all(
    ['pets', 'notes', 'events', 'treatments', 'weights', 'medications', 'medicationDoses', 'contacts', 'expenses', 'photos'].map(getCollection)
  )
  const userPets = await pets.find({ 'pet.userid': req.userId }, { projection: { _id: 1, 'pet.gpsDeviceId': 1 } }).toArray()
  const petIds = userPets
    .map(p => String(p._id))
  await Promise.all([
    notes.deleteMany({ 'note.petid': { $in: petIds } }),
    events.deleteMany({ 'note.userid': req.userId }),
    treatments.deleteMany({ 'treatment.userid': req.userId }),
    weights.deleteMany({ 'weight.userid': req.userId }),
    medications.deleteMany({ 'medication.userid': req.userId }),
    doses.deleteMany({ 'dose.userid': req.userId }),
    contacts.deleteMany({ 'contact.userid': req.userId }),
    expenses.deleteMany({ 'expense.userid': req.userId }),
    photos.deleteMany({ 'photo.userid': req.userId }),
    pets.deleteMany({ 'pet.userid': req.userId })
  ])
  await users.deleteOne({ _id: user._id })

  // the pets' GPS trackers go from Traccar too (best effort - the account is gone either way)
  for (const p of userPets.filter(p => p.pet && p.pet.gpsDeviceId)) {
    try {
      await traccar.removeDevice(p.pet.gpsDeviceId)
    } catch (e) {
      console.error('could not remove GPS tracker:', e.message) // eslint-disable-line no-console
    }
  }

  clearAuthCookie(res)
  res.sendStatus(204)
}))

module.exports = router
