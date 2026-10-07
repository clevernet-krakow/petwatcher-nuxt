const express = require('express')
const bcrypt = require('bcryptjs')
const { ObjectId } = require('mongodb')
const { getCollection } = require('../db')
const { setAuthCookie, clearAuthCookie, requireAuth } = require('../auth')
const { asyncHandler, pickStrings } = require('../utils')
const router = express.Router()

const BCRYPT_ROUNDS = 10
const LOGIN_PATTERN = /^[a-zA-Z0-9_.-]{3,30}$/
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const MIN_PASSWORD_LENGTH = 6

const loadUsersCollection = () => getCollection('users')

const isBcryptHash = value => typeof value === 'string' && /^\$2[aby]\$\d{2}\$/.test(value)

// Only fields that are safe to send to the browser
const publicUser = user => ({ _id: user._id, login: user.login, email: user.email || '' })

// register - creates the account and logs the user in
router.post('/register', asyncHandler(async (req, res) => {
  const { login, email, password } = pickStrings(req.body, ['login', 'email', 'password'])
  if (!LOGIN_PATTERN.test(login || '')) {
    return res.status(400).json({ error: 'Login musi mieć 3–30 znaków (litery, cyfry, _ . -)' })
  }
  if (email && !EMAIL_PATTERN.test(email)) {
    return res.status(400).json({ error: 'Nieprawidłowy adres e-mail' })
  }
  if (!password || password.length < MIN_PASSWORD_LENGTH) {
    return res.status(400).json({ error: `Hasło musi mieć co najmniej ${MIN_PASSWORD_LENGTH} znaków` })
  }

  const users = await loadUsersCollection()
  // checked explicitly too - the unique index may be missing if old data has duplicate logins
  if (await users.findOne({ login }, { projection: { _id: 1 } })) {
    return res.status(409).json({ error: 'Ten login jest już zajęty' })
  }
  const user = {
    login,
    email: email || '',
    password: await bcrypt.hash(password, BCRYPT_ROUNDS),
    createdAt: new Date()
  }
  try {
    const result = await users.insertOne(user)
    user._id = result.insertedId
  } catch (e) {
    if (e.code === 11000) { // duplicate key - login taken
      return res.status(409).json({ error: 'Ten login jest już zajęty' })
    }
    throw e
  }

  setAuthCookie(res, user)
  res.status(201).json(publicUser(user))
}))

// login
router.post('/login', asyncHandler(async (req, res) => {
  const { login, password } = pickStrings(req.body, ['login', 'password'])
  if (!login || !password) {
    return res.status(400).json({ error: 'Podaj login i hasło' })
  }

  const users = await loadUsersCollection()
  const user = await users.findOne({ login })
  let valid = false
  if (user && isBcryptHash(user.password)) {
    valid = await bcrypt.compare(password, user.password)
  } else if (user && typeof user.password === 'string') {
    // legacy account with a plain-text password - verify once, then store the hash
    valid = user.password === password
    if (valid) {
      await users.updateOne({ _id: user._id }, { $set: { password: await bcrypt.hash(password, BCRYPT_ROUNDS) } })
    }
  }
  if (!valid) {
    // same message for unknown login and wrong password
    return res.status(401).json({ error: 'Nieprawidłowy login lub hasło' })
  }

  setAuthCookie(res, user)
  res.json(publicUser(user))
}))

// logout
router.post('/logout', (req, res) => {
  clearAuthCookie(res)
  res.sendStatus(204)
})

// current user
router.get('/me', requireAuth, asyncHandler(async (req, res) => {
  const users = await loadUsersCollection()
  const user = await users.findOne({ _id: new ObjectId(req.userId) })
  if (!user) {
    clearAuthCookie(res)
    return res.status(401).json({ error: 'Not logged in' })
  }
  res.json(publicUser(user))
}))

module.exports = router
