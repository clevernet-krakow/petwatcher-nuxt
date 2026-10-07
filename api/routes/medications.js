const express = require('express')
const { getCollection } = require('../db')
const { isOwnPet } = require('../ownership')
const { asyncHandler, parseId, pickStrings } = require('../utils')
const router = express.Router()

// Medications with a dosing schedule; given doses are logged in medicationDoses
// ({ dose: { medicationId, petid, userid, date, time, givenAt } }, one per date+time).
//
// schedule.type: 'daily'    - every day at schedule.times
//                'interval' - every schedule.everyDays days (counting from startDate) at schedule.times
//                'asNeeded' - no fixed doses (doraźnie)

const SCHEDULE_TYPES = ['daily', 'interval', 'asNeeded']
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/
const MAX_TIMES = 6

const loadMedications = () => getCollection('medications')
const loadDoses = () => getCollection('medicationDoses')

const toDay = iso => Date.UTC(...iso.split('-').map((v, i) => Number(v) - (i === 1 ? 1 : 0))) / 86400000

// Returns { medication } or { status, error }
async function parseMedication (input, userId) {
  const source = input || {}
  const m = pickStrings(source, ['petid', 'name', 'dose', 'startDate', 'endDate', 'notes'])
  if (!m.name || !DATE_PATTERN.test(m.startDate || '')) {
    return { status: 400, error: 'Name and start date are required' }
  }
  if (m.endDate) {
    if (!DATE_PATTERN.test(m.endDate) || m.endDate < m.startDate) {
      return { status: 400, error: 'End date must not be before the start date' }
    }
  } else {
    delete m.endDate
  }

  const schedule = source.schedule || {}
  if (!SCHEDULE_TYPES.includes(schedule.type)) {
    return { status: 400, error: 'Invalid schedule type' }
  }
  m.schedule = { type: schedule.type }
  if (schedule.type !== 'asNeeded') {
    const times = Array.isArray(schedule.times) ? [...new Set(schedule.times.map(String))].sort() : []
    if (!times.length || times.length > MAX_TIMES || !times.every(t => TIME_PATTERN.test(t))) {
      return { status: 400, error: `Give 1-${MAX_TIMES} dose times (HH:MM)` }
    }
    m.schedule.times = times
  }
  if (schedule.type === 'interval') {
    const everyDays = Number(schedule.everyDays)
    if (!Number.isInteger(everyDays) || everyDays < 2 || everyDays > 90) {
      return { status: 400, error: 'Interval must be 2-90 days' }
    }
    m.schedule.everyDays = everyDays
  }

  if (!await isOwnPet(m.petid, userId)) {
    return { status: 404, error: 'Pet not found' }
  }
  return { medication: { ...m, userid: userId } }
}

// Is a dose of this medication planned on the given day?
function isScheduledOn (m, date) {
  if (m.schedule.type === 'asNeeded' || date < m.startDate || (m.endDate && date > m.endDate)) {
    return false
  }
  if (m.schedule.type === 'interval') {
    return (toDay(date) - toDay(m.startDate)) % m.schedule.everyDays === 0
  }
  return true
}

// list (optionally one pet: ?petid=)
router.get('/', asyncHandler(async (req, res) => {
  const filter = { 'medication.userid': req.userId }
  if (req.query.petid) {
    filter['medication.petid'] = String(req.query.petid)
  }
  const medications = await loadMedications()
  res.send(await medications.find(filter).sort({ 'medication.startDate': -1, _id: -1 }).toArray())
}))

// doses planned on a day (?date=YYYY-MM-DD - the browser's local "today"; optional ?petid=)
router.get('/today', asyncHandler(async (req, res) => {
  const date = String(req.query.date || '')
  if (!DATE_PATTERN.test(date)) {
    return res.status(400).json({ error: 'Date (YYYY-MM-DD) is required' })
  }
  const filter = { 'medication.userid': req.userId, 'medication.startDate': { $lte: date } }
  if (req.query.petid) {
    filter['medication.petid'] = String(req.query.petid)
  }
  const [medications, doses] = await Promise.all([loadMedications(), loadDoses()])
  const planned = (await medications.find(filter).toArray()).filter(m => isScheduledOn(m.medication, date))
  const given = await doses.find({ 'dose.userid': req.userId, 'dose.date': date }).toArray()
  const givenAt = new Map(given.map(d => [`${d.dose.medicationId}|${d.dose.time}`, d.dose.givenAt]))

  const items = []
  for (const m of planned) {
    for (const time of m.medication.schedule.times) {
      const key = `${m._id}|${time}`
      items.push({
        medicationId: m._id,
        petid: m.medication.petid,
        name: m.medication.name,
        dose: m.medication.dose || '',
        time,
        given: givenAt.has(key),
        givenAt: givenAt.get(key) || null,
        // lets the browser skip "late" for doses planned before the medication was added
        medicationCreatedAt: m.createdAt || null
      })
    }
  }
  items.sort((a, b) => a.time.localeCompare(b.time) || a.name.localeCompare(b.name))
  res.send(items)
}))

// add
router.post('/', asyncHandler(async (req, res) => {
  const { medication, status, error } = await parseMedication(req.body.medication, req.userId)
  if (error) {
    return res.status(status).json({ error })
  }
  const medications = await loadMedications()
  const result = await medications.insertOne({ medication, createdAt: new Date() })
  res.status(201).json({ _id: result.insertedId })
}))

// edit
router.post('/:id', asyncHandler(async (req, res) => {
  const id = parseId(req, res)
  if (!id) { return }
  const { medication, status, error } = await parseMedication(req.body.medication, req.userId)
  if (error) {
    return res.status(status).json({ error })
  }
  const medications = await loadMedications()
  const result = await medications.updateOne({ _id: id, 'medication.userid': req.userId }, { $set: { medication } })
  res.sendStatus(result.matchedCount ? 200 : 404)
}))

// delete together with its dose log
router.delete('/:id', asyncHandler(async (req, res) => {
  const id = parseId(req, res)
  if (!id) { return }
  const medications = await loadMedications()
  const result = await medications.deleteOne({ _id: id, 'medication.userid': req.userId })
  if (result.deletedCount) {
    const doses = await loadDoses()
    await doses.deleteMany({ 'dose.medicationId': String(id) })
  }
  res.sendStatus(result.deletedCount ? 200 : 404)
}))

// Finds the user's medication and checks that { date, time } is one of its planned doses
async function findPlannedDose (req, res, source) {
  const id = parseId(req, res)
  if (!id) { return null }
  const date = String(source.date || '')
  const time = String(source.time || '')
  const medications = await loadMedications()
  const m = await medications.findOne({ _id: id, 'medication.userid': req.userId })
  if (!m) {
    res.sendStatus(404)
    return null
  }
  if (!DATE_PATTERN.test(date) || !isScheduledOn(m.medication, date) || !m.medication.schedule.times.includes(time)) {
    res.status(400).json({ error: 'No dose planned at this date and time' })
    return null
  }
  return { m, date, time }
}

// mark a dose as given
router.post('/:id/doses', asyncHandler(async (req, res) => {
  const found = await findPlannedDose(req, res, req.body || {})
  if (!found) { return }
  const { m, date, time } = found
  const doses = await loadDoses()
  const givenAt = new Date()
  await doses.updateOne(
    { 'dose.medicationId': String(m._id), 'dose.date': date, 'dose.time': time },
    { $setOnInsert: { dose: { medicationId: String(m._id), petid: m.medication.petid, userid: req.userId, date, time, givenAt } } },
    { upsert: true }
  )
  res.status(201).json({ givenAt })
}))

// unmark a dose (?date=&time=)
router.delete('/:id/doses', asyncHandler(async (req, res) => {
  const found = await findPlannedDose(req, res, req.query)
  if (!found) { return }
  const { m, date, time } = found
  const doses = await loadDoses()
  await doses.deleteOne({ 'dose.medicationId': String(m._id), 'dose.date': date, 'dose.time': time })
  res.sendStatus(200)
}))

module.exports = router
