const { ObjectId } = require('mongodb')
const { getCollection } = require('./db')

// Weight history of a pet (weights collection). pet.weight in the profile always
// shows the latest measurement, and changing it in the profile adds a measurement.

const todayIso = () => {
  const d = new Date()
  const pad = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

async function latestMeasurement (petid) {
  const weights = await getCollection('weights')
  return weights.findOne({ 'weight.petid': petid }, { sort: { 'weight.date': -1, _id: -1 } })
}

// Copies the latest measurement to pet.weight (no measurements left -> profile untouched)
async function syncPetWeight (petid) {
  const latest = await latestMeasurement(petid)
  if (latest) {
    const pets = await getCollection('pets')
    await pets.updateOne({ _id: new ObjectId(petid) }, { $set: { 'pet.weight': latest.weight.kg } })
  }
}

// Called when the profile form saves a weight: records it as today's measurement
// unless it equals the latest one
async function recordProfileWeight (petid, userId, kg) {
  if (kg === undefined) {
    return
  }
  const latest = await latestMeasurement(petid)
  if (latest && latest.weight.kg === kg) {
    return
  }
  const weights = await getCollection('weights')
  const date = todayIso()
  await weights.updateOne(
    { 'weight.petid': petid, 'weight.date': date },
    { $set: { weight: { petid, date, kg, userid: userId } } },
    { upsert: true }
  )
  await syncPetWeight(petid)
}

// Pets that had a weight in the profile before the history existed: the first
// measurement added keeps that value as a starting point (dated when the pet was added)
async function backfillProfileWeight (pet, userId, beforeDate) {
  const weights = await getCollection('weights')
  if (!pet.pet.weight || await weights.findOne({ 'weight.petid': String(pet._id) })) {
    return
  }
  const created = pet.createdAt instanceof Date ? pet.createdAt : null
  if (!created) {
    return
  }
  const pad = n => String(n).padStart(2, '0')
  const date = `${created.getFullYear()}-${pad(created.getMonth() + 1)}-${pad(created.getDate())}`
  if (date < beforeDate) {
    await weights.insertOne({ weight: { petid: String(pet._id), date, kg: pet.pet.weight, userid: userId } })
  }
}

module.exports = { syncPetWeight, recordProfileWeight, backfillProfileWeight, todayIso }
