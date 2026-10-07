const express = require('express')
const { ObjectId } = require('mongodb')
const { getCollection } = require('../db')
const { syncPetWeight, backfillProfileWeight, todayIso } = require('../weights')
const { asyncHandler, parseId } = require('../utils')
const router = express.Router()

const MAX_WEIGHT_KG = 500
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

const loadWeightsCollection = () => getCollection('weights')

async function findOwnPet (petid, userId) {
  if (!ObjectId.isValid(petid || '')) {
    return null
  }
  const pets = await getCollection('pets')
  return pets.findOne({ _id: new ObjectId(petid), 'pet.userid': userId }, { projection: { pet: 1, createdAt: 1 } })
}

// Returns { measurement } or { status, error }
function parseMeasurement (input) {
  const source = input || {}
  const date = String(source.date || '')
  const kg = Number(source.kg)
  if (!DATE_PATTERN.test(date) || date > todayIso()) {
    return { status: 400, error: 'Invalid date' }
  }
  if (source.kg === '' || source.kg === null || !isFinite(kg) || kg <= 0 || kg > MAX_WEIGHT_KG) {
    return { status: 400, error: 'Invalid weight' }
  }
  return { measurement: { date, kg: Math.round(kg * 100) / 100 } }
}

// weight history of one pet (?petid=), oldest first
router.get('/', asyncHandler(async (req, res) => {
  const pet = await findOwnPet(String(req.query.petid || ''), req.userId)
  if (!pet) {
    return res.sendStatus(404)
  }
  const weights = await loadWeightsCollection()
  res.send(await weights.find({ 'weight.petid': String(pet._id) }).sort({ 'weight.date': 1, _id: 1 }).toArray())
}))

// add measurement (one per day - the same date replaces the earlier value)
router.post('/', asyncHandler(async (req, res) => {
  const { measurement, status, error } = parseMeasurement(req.body.weight)
  if (error) {
    return res.status(status).json({ error })
  }
  const pet = await findOwnPet(req.body.weight.petid, req.userId)
  if (!pet) {
    return res.sendStatus(404)
  }
  const petid = String(pet._id)
  await backfillProfileWeight(pet, req.userId, measurement.date)
  const weights = await loadWeightsCollection()
  await weights.updateOne(
    { 'weight.petid': petid, 'weight.date': measurement.date },
    { $set: { weight: { ...measurement, petid, userid: req.userId } } },
    { upsert: true }
  )
  await syncPetWeight(petid)
  res.sendStatus(201)
}))

// edit measurement
router.post('/:id', asyncHandler(async (req, res) => {
  const id = parseId(req, res)
  if (!id) { return }
  const { measurement, status, error } = parseMeasurement(req.body.weight)
  if (error) {
    return res.status(status).json({ error })
  }
  const weights = await loadWeightsCollection()
  const existing = await weights.findOne({ _id: id, 'weight.userid': req.userId })
  if (!existing) {
    return res.sendStatus(404)
  }
  const petid = existing.weight.petid
  // moving to a date that already has a measurement replaces that one
  await weights.deleteMany({ _id: { $ne: id }, 'weight.petid': petid, 'weight.date': measurement.date })
  await weights.updateOne({ _id: id }, { $set: { 'weight.date': measurement.date, 'weight.kg': measurement.kg } })
  await syncPetWeight(petid)
  res.sendStatus(200)
}))

// delete measurement
router.delete('/:id', asyncHandler(async (req, res) => {
  const id = parseId(req, res)
  if (!id) { return }
  const weights = await loadWeightsCollection()
  const existing = await weights.findOne({ _id: id, 'weight.userid': req.userId })
  if (!existing) {
    return res.sendStatus(404)
  }
  await weights.deleteOne({ _id: id })
  await syncPetWeight(existing.weight.petid)
  res.sendStatus(200)
}))

module.exports = router
