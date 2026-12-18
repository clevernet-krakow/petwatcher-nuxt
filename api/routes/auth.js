const express = require('express')
const { ObjectId } = require('mongodb')
const { getCollection } = require('../db')
const { setAuthCookie, clearAuthCookie, requireAuth } = require('../auth')
const {
  LOGIN_PATTERN, hashPassword, publicUser, validateEmail, validateNewPassword, verifyPassword,
  hashToken, createResetToken, isResetTokenValid
} = require('../users')
const { asyncHandler, pickStrings } = require('../utils')
const { sendMail } = require('../mailer')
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

  if (user.email) {
    try {
      await sendMail({
        to: user.email,
        subject: 'Witaj w Petwatcher!',
        html: `<p>Cześć ${user.login},</p><p>Twoje konto w Petwatcher zostało utworzone. Miłego korzystania!</p>`,
        text: `Cześć ${user.login}, Twoje konto w Petwatcher zostało utworzone.`
      })
    } catch (e) {
      // eslint-disable-next-line no-console
      console.error('register: nie udało się wysłać maila powitalnego', e)
    }
  }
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

// forgot password - always replies the same way, whether or not the account exists,
// so an attacker can't use this to check which logins/emails are registered
router.post('/forgot-password', asyncHandler(async (req, res) => {
  const { login } = pickStrings(req.body, ['login'])
  const genericReply = () => res.json({ message: 'Jeśli konto istnieje, wysłaliśmy maila z linkiem do zresetowania hasła' })

  if (!login) {
    return res.status(400).json({ error: 'Podaj login lub e-mail' })
  }
  const users = await loadUsersCollection()
  const user = await users.findOne({ $or: [{ login }, { email: login }] })
  if (!user || !user.email) {
    return genericReply()
  }

  const { token, tokenHash, expires } = createResetToken()
  await users.updateOne({ _id: user._id }, { $set: { resetTokenHash: tokenHash, resetTokenExpires: expires } })

  const appUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`
  const link = `${appUrl}/reset-password?token=${token}`
  try {
    await sendMail({
      to: user.email,
      subject: 'Petwatcher - reset hasła',
      html: `<p>Cześć ${user.login},</p><p>Kliknij w link, aby ustawić nowe hasło (ważny 1 godzinę):</p><p><a href="${link}">${link}</a></p><p>Jeśli to nie Ty, zignoruj tę wiadomość.</p>`,
      text: `Reset hasła: ${link} (link ważny 1 godzinę)`
    })
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error('forgot-password: nie udało się wysłać maila', e)
  }
  genericReply()
}))

// reset password - consumes the token from the email link
router.post('/reset-password', asyncHandler(async (req, res) => {
  const { token, password } = pickStrings(req.body, ['token', 'password'])
  if (!token) {
    return res.status(400).json({ error: 'Brak tokenu' })
  }
  const error = validateNewPassword(password)
  if (error) {
    return res.status(400).json({ error })
  }

  const users = await loadUsersCollection()
  const user = await users.findOne({ resetTokenHash: hashToken(token) })
  if (!isResetTokenValid(user)) {
    return res.status(400).json({ error: 'Link jest nieprawidłowy lub wygasł' })
  }

  const now = new Date()
  await users.updateOne(
    { _id: user._id },
    {
      $set: { password: await hashPassword(password), passwordChangedAt: now },
      $unset: { resetTokenHash: '', resetTokenExpires: '' }
    }
  )
  res.json({ message: 'Hasło zostało zmienione' })
}))

// current user
router.get('/me', requireAuth, asyncHandler(async (req, res) => {
  const users = await loadUsersCollection()
  const user = await users.findOne({ _id: new ObjectId(req.userId) })
  res.json(publicUser(user))
}))

module.exports = router
