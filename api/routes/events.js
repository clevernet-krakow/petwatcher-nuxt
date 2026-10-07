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

// add event (petid is optional - events without it are general)
router.post('/', asyncHandler(async (req, res) => {
  const event = pickStrings(req.body.event, ['date', 'event', 'petid'])
  if (!event.event || !/^\d{4}-\d{2}-\d{2}$/.test(event.date)) {
    return res.status(400).json({ error: 'Event text and date (YYYY-MM-DD) are required' })
  }
  if (event.petid) {
    if (!await isOwnPet(event.petid, req.userId)) {
      return res.status(404).json({ error: 'Pet not found' })
    }
  } else {
    delete event.petid
  }
  const events = await loadEventsCollection()
  const result = await events.insertOne({
    note: { ...event, userid: req.userId }
  })
  res.status(201).json({ _id: result.insertedId })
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
