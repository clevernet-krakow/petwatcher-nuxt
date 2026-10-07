const express = require('express')
const { getCollection } = require('../db')
const { isOwnPet } = require('../ownership')
const { asyncHandler, parseId, pickStrings } = require('../utils')
const router = express.Router()

const NOTE_TYPES = ['medical', 'food care', 'rest']

const loadNotesCollection = () => getCollection('notes')

// get notes of one pet (?petid=)
router.get('/', asyncHandler(async (req, res) => {
  const petid = String(req.query.petid || '')
  if (!await isOwnPet(petid, req.userId)) {
    return res.sendStatus(404)
  }
  const notes = await loadNotesCollection()
  res.send(await notes.find({ 'note.petid': petid }).sort({ _id: -1 }).toArray())
}))

// add note
router.post('/', asyncHandler(async (req, res) => {
  const note = pickStrings(req.body.note, ['content', 'type', 'petid'])
  if (!note.content || !note.petid || !NOTE_TYPES.includes(note.type)) {
    return res.status(400).json({ error: 'Note content, type and petid are required' })
  }
  if (!await isOwnPet(note.petid, req.userId)) {
    return res.sendStatus(404)
  }
  const notes = await loadNotesCollection()
  const result = await notes.insertOne({
    note: { ...note, createdAt: new Date() }
  })
  res.status(201).json({ _id: result.insertedId })
}))

// edit note (content and category; the pet stays the same)
router.post('/:id', asyncHandler(async (req, res) => {
  const id = parseId(req, res)
  if (!id) { return }
  const changes = pickStrings(req.body.note, ['content', 'type'])
  if (!changes.content || !NOTE_TYPES.includes(changes.type)) {
    return res.status(400).json({ error: 'Note content and type are required' })
  }
  const notes = await loadNotesCollection()
  const note = await notes.findOne({ _id: id })
  if (!note || !await isOwnPet(note.note.petid, req.userId)) {
    return res.sendStatus(404)
  }
  await notes.updateOne({ _id: id }, {
    $set: { 'note.content': changes.content, 'note.type': changes.type, 'note.updatedAt': new Date() }
  })
  res.sendStatus(200)
}))

// delete note
router.delete('/:id', asyncHandler(async (req, res) => {
  const id = parseId(req, res)
  if (!id) { return }
  const notes = await loadNotesCollection()
  const note = await notes.findOne({ _id: id })
  if (!note || !await isOwnPet(note.note.petid, req.userId)) {
    return res.sendStatus(404)
  }
  await notes.deleteOne({ _id: id })
  res.sendStatus(200)
}))

module.exports = router
