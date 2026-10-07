const express = require('express')
const { getCollection } = require('../db')
const { isOwnPet } = require('../ownership')
const { asyncHandler, parseId, pickStrings } = require('../utils')
const router = express.Router()

const loadEventsCollection = () => getCollection('events')

// get events of the logged-in user (optionally only one pet: ?petid=)
router.get('/', asyncHandler(async (req, res) => {
  const filter = { 'note.userid': req.userId }
  if (req.query.petid) {
    filter['note.petid'] = String(req.query.petid)
  }
  const events = await loadEventsCollection()
  res.send(await events.find(filter).sort({ 'note.date': 1 }).toArray())
}))

// Validates event data; petid is optional - events without it are general.
// Returns { event } or { status, error }
async function parseEvent (input, userId) {
  const event = pickStrings(input, ['date', 'event', 'petid'])
  if (!event.event || !/^\d{4}-\d{2}-\d{2}$/.test(event.date)) {
    return { status: 400, error: 'Event text and date (YYYY-MM-DD) are required' }
  }
  if (event.petid) {
    if (!await isOwnPet(event.petid, userId)) {
      return { status: 404, error: 'Pet not found' }
    }
  } else {
    delete event.petid
  }
  return { event }
}

// add event
router.post('/', asyncHandler(async (req, res) => {
  const { event, status, error } = await parseEvent(req.body.event, req.userId)
  if (error) {
    return res.status(status).json({ error })
  }
  const events = await loadEventsCollection()
  const result = await events.insertOne({
    note: { ...event, userid: req.userId }
  })
  res.status(201).json({ _id: result.insertedId })
}))

// edit event
router.post('/:id', asyncHandler(async (req, res) => {
  const id = parseId(req, res)
  if (!id) { return }
  const { event, status, error } = await parseEvent(req.body.event, req.userId)
  if (error) {
    return res.status(status).json({ error })
  }
  const events = await loadEventsCollection()
  // field-by-field update keeps note.treatmentId of treatment reminders
  const update = { $set: { 'note.date': event.date, 'note.event': event.event } }
  if (event.petid) {
    update.$set['note.petid'] = event.petid
  } else {
    update.$unset = { 'note.petid': '' }
  }
  const result = await events.updateOne({ _id: id, 'note.userid': req.userId }, update)
  res.sendStatus(result.matchedCount ? 200 : 404)
}))

// delete event
router.delete('/:id', asyncHandler(async (req, res) => {
  const id = parseId(req, res)
  if (!id) { return }
  const events = await loadEventsCollection()
  const result = await events.deleteOne({ _id: id, 'note.userid': req.userId })
  res.sendStatus(result.deletedCount ? 200 : 404)
}))

module.exports = router
