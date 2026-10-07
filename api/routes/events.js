const express = require('express')
const { getCollection } = require('../db')
const { asyncHandler, parseId, pickStrings } = require('../utils')
const router = express.Router()

const loadEventsCollection = () => getCollection('events')

// get events of the logged-in user
router.get('/', asyncHandler(async (req, res) => {
  const events = await loadEventsCollection()
  res.send(await events.find({ 'note.userid': req.userId }).sort({ 'note.date': 1 }).toArray())
}))

// add event
router.post('/', asyncHandler(async (req, res) => {
  const event = pickStrings(req.body.event, ['date', 'event'])
  if (!event.event || !/^\d{4}-\d{2}-\d{2}$/.test(event.date)) {
    return res.status(400).json({ error: 'Event text and date (YYYY-MM-DD) are required' })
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
