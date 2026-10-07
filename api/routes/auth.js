const express = require('express')
const { ObjectId } = require('mongodb')
const { getCollection } = require('../db')
const { setAuthCookie, clearAuthCookie, requireAuth } = require('../auth')
const { LOGIN_PATTERN, hashPassword, publicUser, validateEmail, validateNewPassword, verifyPassword } = require('../users')
const { asyncHandler, pickStrings } = require('../utils')
const router = express.Router()

const loadUsersCollection = () => getCollection('users')

// register - creates the account and logs the user in
router.post('/register', asyncHandler(async (req, res) => {
  const { login, email, password } = pickStrings(req.body, ['login', 'email', 'password'])
  if (!LOGIN_PATTERN.test(login || '')) {
    return res.status(400).json({ error: 'Login musi mieć 3–30 znaków (litery, cyfry, _ . -)' })
  }
  const error = validateEmail(email) || validateNewPassword(password)
  if (error) {
    return res.status(400).json({ error })
  }

  const users = await loadUsersCollection()
  // checked explicitly too - the unique index may be missing if old data has duplicate logins
  if (await users.findOne({ login }, { projection: { _id: 1 } })) {
    return res.status(409).json({ error: 'Ten login jest już zajęty' })
  }
  const user = {
    login,
    email: email || '',
    password: await hashPassword(password),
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
  if (!await verifyPassword(user, password, users)) {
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
  res.json(publicUser(user))
}))

module.exports = router
