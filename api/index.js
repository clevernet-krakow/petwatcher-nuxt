const express = require('express')
const cookieParser = require('cookie-parser')
const { requireAuth } = require('./auth')
const { getClient } = require('./db')

const app = express()

// Middleware
app.use(express.json({ limit: '4mb' })) // photos are sent as data URLs (gallery: full size + thumbnail)
app.use(cookieParser())

// for the hosting's health check: the app is up and the database answers
app.get('/health', async (req, res) => {
  try {
    const client = await getClient()
    await client.db(process.env.MONGODB_DB || 'petWatcher').command({ ping: 1 })
    res.json({ ok: true })
  } catch (e) {
    console.error('health check:', e.message) // eslint-disable-line no-console
    res.status(503).json({ ok: false })
  }
})

const auth = require('./routes/auth')
app.use('/auth', auth)

// public rescue card (pet.shareToken) - no login, reachable by anyone who scans the QR/NFC tag
const publicRoutes = require('./routes/public')
app.use('/public', publicRoutes)

// everything below requires a logged-in user
app.use(requireAuth)

const pets = require('./routes/pets')
app.use('/pets', pets)

const notes = require('./routes/notes')
app.use('/notes', notes)

const events = require('./routes/events')
app.use('/events', events)

const treatments = require('./routes/treatments')
app.use('/treatments', treatments)

const weights = require('./routes/weights')
app.use('/weights', weights)

const medications = require('./routes/medications')
app.use('/medications', medications)

const contacts = require('./routes/contacts')
app.use('/contacts', contacts)

const expenses = require('./routes/expenses')
app.use('/expenses', expenses)

const photos = require('./routes/photos')
app.use('/photos', photos)

const tracking = require('./routes/tracking')
app.use('/tracking', tracking)

const account = require('./routes/account')
app.use('/account', account)

const contact = require('./routes/contact')
app.use('/contact', contact)

// Unknown /api/* route - JSON 404 instead of falling through to the Nuxt app page
app.use((req, res) => {
  res.status(404).json({ error: 'Not found' })
})

// Error handler - logs and returns JSON instead of leaving the request hanging
// eslint-disable-next-line @typescript-eslint/no-unused-vars, no-unused-vars
app.use((err, req, res, next) => {
  console.error(err) // eslint-disable-line no-console
  res.status(500).json({ error: 'Internal server error' })
})

module.exports = app
