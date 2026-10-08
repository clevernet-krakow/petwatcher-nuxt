const express = require('express')
const { getCollection } = require('../db')
const { isOwnPet } = require('../ownership')
const { asyncHandler, parseId, pickStrings } = require('../utils')
const router = express.Router()

// Pet expenses in PLN. petid is optional ('' = general, e.g. food for all pets).
// keep in sync with utils/expenses.js
const CATEGORIES = ['food', 'vet', 'medicine', 'accessories', 'grooming', 'insurance', 'other']
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/
const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/
const MAX_AMOUNT = 1000000

const loadExpenses = () => getCollection('expenses')
const round2 = n => Math.round(n * 100) / 100

// 'YYYY-MM' shifted by whole months
function addMonths (month, delta) {
  const [y, m] = month.split('-').map(Number)
  const d = new Date(Date.UTC(y, m - 1 + delta, 1))
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
}

// Returns { expense } or { status, error }
async function parseExpense (input, userId) {
  const source = input || {}
  const e = pickStrings(source, ['date', 'category', 'description', 'petid'])
  const amount = Number(source.amount)
  if (!DATE_PATTERN.test(e.date || '') || !CATEGORIES.includes(e.category)) {
    return { status: 400, error: 'Date and category are required' }
  }
  if (source.amount === '' || source.amount === null || !isFinite(amount) || amount <= 0 || amount > MAX_AMOUNT) {
    return { status: 400, error: 'Invalid amount' }
  }
  if ((e.description || '').length > 300) {
    return { status: 400, error: 'Description is too long' }
  }
  if (e.petid) {
    if (!await isOwnPet(e.petid, userId)) {
      return { status: 404, error: 'Pet not found' }
    }
  } else {
    e.petid = ''
  }
  return { expense: { ...e, description: e.description || '', amount: round2(amount), userid: userId } }
}

// expenses of one month (?month=YYYY-MM, optional ?petid=), newest first
router.get('/', asyncHandler(async (req, res) => {
  const month = String(req.query.month || '')
  if (!MONTH_PATTERN.test(month)) {
    return res.status(400).json({ error: 'Month (YYYY-MM) is required' })
  }
  const filter = { 'expense.userid': req.userId, 'expense.date': { $gte: `${month}-01`, $lte: `${month}-31` } }
  if (req.query.petid !== undefined) {
    filter['expense.petid'] = String(req.query.petid)
  }
  const expenses = await loadExpenses()
  res.send(await expenses.find(filter).sort({ 'expense.date': -1, _id: -1 }).toArray())
}))

// monthly totals for the `months` months ending with ?to=YYYY-MM:
// [{ month, total, byCategory: { food: 120.5, ... }, byPet: { '<petid>|': ... } }], oldest first
router.get('/summary', asyncHandler(async (req, res) => {
  const to = String(req.query.to || '')
  const months = Math.min(Math.max(Number(req.query.months) || 12, 1), 36)
  if (!MONTH_PATTERN.test(to)) {
    return res.status(400).json({ error: 'to (YYYY-MM) is required' })
  }
  const from = addMonths(to, -(months - 1))
  const match = { 'expense.userid': req.userId, 'expense.date': { $gte: `${from}-01`, $lte: `${to}-31` } }
  if (req.query.petid !== undefined) {
    match['expense.petid'] = String(req.query.petid)
  }
  const expenses = await loadExpenses()
  const rows = await expenses.aggregate([
    { $match: match },
    {
      $group: {
        _id: { month: { $substrBytes: ['$expense.date', 0, 7] }, category: '$expense.category', petid: '$expense.petid' },
        total: { $sum: '$expense.amount' }
      }
    }
  ]).toArray()

  const result = []
  for (let i = 0; i < months; i++) {
    result.push({ month: addMonths(from, i), total: 0, byCategory: {}, byPet: {} })
  }
  const byMonth = new Map(result.map(r => [r.month, r]))
  for (const row of rows) {
    const entry = byMonth.get(row._id.month)
    if (!entry) { continue }
    entry.total += row.total
    entry.byCategory[row._id.category] = (entry.byCategory[row._id.category] || 0) + row.total
    entry.byPet[row._id.petid] = (entry.byPet[row._id.petid] || 0) + row.total
  }
  for (const entry of result) {
    entry.total = round2(entry.total)
    for (const k of Object.keys(entry.byCategory)) { entry.byCategory[k] = round2(entry.byCategory[k]) }
    for (const k of Object.keys(entry.byPet)) { entry.byPet[k] = round2(entry.byPet[k]) }
  }
  res.send(result)
}))

// all-time totals (optional ?petid=): sum, count, period, per category / pet / year, the largest expense
router.get('/totals', asyncHandler(async (req, res) => {
  const match = { 'expense.userid': req.userId }
  if (req.query.petid !== undefined) {
    match['expense.petid'] = String(req.query.petid)
  }
  const expenses = await loadExpenses()
  const [result] = await expenses.aggregate([
    { $match: match },
    {
      $facet: {
        overall: [{
          $group: {
            _id: null,
            total: { $sum: '$expense.amount' },
            count: { $sum: 1 },
            firstDate: { $min: '$expense.date' },
            lastDate: { $max: '$expense.date' }
          }
        }],
        byCategory: [{ $group: { _id: '$expense.category', total: { $sum: '$expense.amount' }, count: { $sum: 1 } } }],
        byPet: [{
          $group: {
            _id: '$expense.petid',
            total: { $sum: '$expense.amount' },
            count: { $sum: 1 },
            deletedPetName: { $max: '$expense.deletedPetName' }
          }
        }],
        byYear: [{ $group: { _id: { $substrBytes: ['$expense.date', 0, 4] }, total: { $sum: '$expense.amount' } } }, { $sort: { _id: 1 } }],
        largest: [{ $sort: { 'expense.amount': -1, 'expense.date': -1 } }, { $limit: 1 }]
      }
    }
  ]).toArray()

  const overall = result.overall[0] || { total: 0, count: 0, firstDate: null, lastDate: null }
  res.send({
    total: round2(overall.total),
    count: overall.count,
    firstDate: overall.firstDate,
    lastDate: overall.lastDate,
    byCategory: Object.fromEntries(result.byCategory.map(c => [c._id, { total: round2(c.total), count: c.count }])),
    byPet: result.byPet.map(p => ({ petid: p._id, total: round2(p.total), count: p.count, deletedPetName: p.deletedPetName || null })),
    byYear: result.byYear.map(y => ({ year: y._id, total: round2(y.total) })),
    largest: result.largest[0] ? { _id: result.largest[0]._id, ...result.largest[0].expense, userid: undefined } : null
  })
}))

// add
router.post('/', asyncHandler(async (req, res) => {
  const { expense, status, error } = await parseExpense(req.body.expense, req.userId)
  if (error) {
    return res.status(status).json({ error })
  }
  const expenses = await loadExpenses()
  const result = await expenses.insertOne({ expense, createdAt: new Date() })
  res.status(201).json({ _id: result.insertedId })
}))

// edit
router.post('/:id', asyncHandler(async (req, res) => {
  const id = parseId(req, res)
  if (!id) { return }
  const { expense, status, error } = await parseExpense(req.body.expense, req.userId)
  if (error) {
    return res.status(status).json({ error })
  }
  const expenses = await loadExpenses()
  const result = await expenses.updateOne({ _id: id, 'expense.userid': req.userId }, { $set: { expense } })
  res.sendStatus(result.matchedCount ? 200 : 404)
}))

// delete
router.delete('/:id', asyncHandler(async (req, res) => {
  const id = parseId(req, res)
  if (!id) { return }
  const expenses = await loadExpenses()
  const result = await expenses.deleteOne({ _id: id, 'expense.userid': req.userId })
  res.sendStatus(result.deletedCount ? 200 : 404)
}))

module.exports = router
