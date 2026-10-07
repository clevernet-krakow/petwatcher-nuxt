const express = require('express')
const { getCollection } = require('../db')
const { isOwnPet } = require('../ownership')
const { asyncHandler, parseId, pickStrings } = require('../utils')
const router = express.Router()

// Vaccinations, deworming and flea/tick protection. A treatment with nextDate
// gets a reminder event in the calendar (note.treatmentId links them).
const TYPE_LABELS = {
  vaccination: 'Szczepienie',
  deworming: 'Odrobaczanie',
  parasites: 'Ochrona przed kleszczami i pchłami'
}
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

const loadTreatmentsCollection = () => getCollection('treatments')

// Returns { treatment } or { status, error }
async function parseTreatment (input, userId) {
  const t = pickStrings(input, ['petid', 'type', 'name', 'date', 'nextDate', 'notes'])
  if (!TYPE_LABELS[t.type] || !t.name || !DATE_PATTERN.test(t.date || '')) {
    return { status: 400, error: 'Type, name and date (YYYY-MM-DD) are required' }
  }
  if (t.nextDate) {
    if (!DATE_PATTERN.test(t.nextDate) || t.nextDate <= t.date) {
      return { status: 400, error: 'Next date must be after the treatment date' }
    }
  } else {
    delete t.nextDate
  }
  if (!await isOwnPet(t.petid, userId)) {
    return { status: 404, error: 'Pet not found' }
  }
  return { treatment: { ...t, userid: userId } }
}

// "Szczepienie: Wścieklizna – kolejna dawka"; "Odrobaczanie – kolejna dawka" when the name repeats the type
const reminderText = (t) => {
  const label = TYPE_LABELS[t.type]
  const what = t.name.toLowerCase() === label.toLowerCase() ? label : `${label}: ${t.name}`
  return `${what} – kolejna dawka`
}

// Only the latest dose of a given treatment (same pet, type and name) has a calendar
// reminder - earlier doses are fulfilled. Recomputed after every change in the group,
// so adding an older dose, editing or deleting the newest one all end up consistent.
async function syncGroupReminders ({ petid, type, name }) {
  const [treatments, events] = await Promise.all([loadTreatmentsCollection(), getCollection('events')])
  const group = await treatments
    .find({ 'treatment.petid': petid, 'treatment.type': type, 'treatment.name': name })
    .sort({ 'treatment.date': -1, _id: -1 })
    .toArray()
  const [latest, ...earlier] = group
  if (earlier.length) {
    await events.deleteMany({ 'note.treatmentId': { $in: earlier.map(t => String(t._id)) } })
  }
  if (!latest) {
    return
  }
  const t = latest.treatment
  const filter = { 'note.treatmentId': String(latest._id) }
  if (!t.nextDate) {
    await events.deleteMany(filter)
    return
  }
  await events.updateOne(filter, {
    $set: {
      note: {
        date: t.nextDate,
        event: reminderText(t),
        petid: t.petid,
        userid: t.userid,
        treatmentId: String(latest._id)
      }
    }
  }, { upsert: true })
}

// get treatments of the logged-in user (optionally one pet: ?petid=), newest first
router.get('/', asyncHandler(async (req, res) => {
  const filter = { 'treatment.userid': req.userId }
  if (req.query.petid) {
    filter['treatment.petid'] = String(req.query.petid)
  }
  const treatments = await loadTreatmentsCollection()
  res.send(await treatments.find(filter).sort({ 'treatment.date': -1, _id: -1 }).toArray())
}))

// add treatment
router.post('/', asyncHandler(async (req, res) => {
  const { treatment, status, error } = await parseTreatment(req.body.treatment, req.userId)
  if (error) {
    return res.status(status).json({ error })
  }
  const treatments = await loadTreatmentsCollection()
  const result = await treatments.insertOne({ treatment, createdAt: new Date() })
  await syncGroupReminders(treatment)
  res.status(201).json({ _id: result.insertedId })
}))

// edit treatment
router.post('/:id', asyncHandler(async (req, res) => {
  const id = parseId(req, res)
  if (!id) { return }
  const { treatment, status, error } = await parseTreatment(req.body.treatment, req.userId)
  if (error) {
    return res.status(status).json({ error })
  }
  const treatments = await loadTreatmentsCollection()
  const existing = await treatments.findOne({ _id: id, 'treatment.userid': req.userId })
  if (!existing) {
    return res.sendStatus(404)
  }
  await treatments.updateOne({ _id: id }, { $set: { treatment } })
  // name/type/pet may have changed - both the old and the new group need their reminders fixed
  await syncGroupReminders(existing.treatment)
  await syncGroupReminders(treatment)
  res.sendStatus(200)
}))

// delete treatment together with its reminder
router.delete('/:id', asyncHandler(async (req, res) => {
  const id = parseId(req, res)
  if (!id) { return }
  const treatments = await loadTreatmentsCollection()
  const existing = await treatments.findOne({ _id: id, 'treatment.userid': req.userId })
  if (!existing) {
    return res.sendStatus(404)
  }
  await treatments.deleteOne({ _id: id })
  const events = await getCollection('events')
  await events.deleteMany({ 'note.treatmentId': String(id) })
  // deleting the newest dose brings back the reminder of the previous one
  await syncGroupReminders(existing.treatment)
  res.sendStatus(200)
}))

module.exports = router
