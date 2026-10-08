const bcrypt = require('bcryptjs')

const BCRYPT_ROUNDS = 10
const LOGIN_PATTERN = /^[a-zA-Z0-9_.-]{3,30}$/
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const MIN_PASSWORD_LENGTH = 6

const isBcryptHash = value => typeof value === 'string' && /^\$2[aby]\$\d{2}\$/.test(value)

const hashPassword = password => bcrypt.hash(password, BCRYPT_ROUNDS)

// keep in sync with utils/avatars.js
const AVATAR_ICONS = ['paw', 'dog', 'cat', 'rabbit', 'rodent', 'horse', 'bird', 'owl', 'duck', 'penguin', 'fish', 'dolphin',
  'turtle', 'snake', 'panda', 'koala', 'elephant', 'pig', 'cow', 'bee', 'butterfly', 'ladybug']
const AVATAR_COLORS = ['#1976D2', '#00897B', '#43A047', '#F9A825', '#EF6C00', '#E53935', '#D81B60', '#8E24AA', '#5E35B1', '#6D4C41', '#546E7A']
const DEFAULT_AVATAR = { icon: 'paw', color: AVATAR_COLORS[0] }

// null when the input isn't one of the offered avatars
function parseAvatar (input) {
  const avatar = input || {}
  return AVATAR_ICONS.includes(avatar.icon) && AVATAR_COLORS.includes(avatar.color)
    ? { icon: avatar.icon, color: avatar.color }
    : null
}

// Only fields that are safe to send to the browser
const publicUser = user => ({ _id: user._id, login: user.login, email: user.email || '', avatar: user.avatar || DEFAULT_AVATAR })

const validateEmail = email => !email || EMAIL_PATTERN.test(email) ? null : 'Nieprawidłowy adres e-mail'

const validateNewPassword = password => password && password.length >= MIN_PASSWORD_LENGTH
  ? null
  : `Hasło musi mieć co najmniej ${MIN_PASSWORD_LENGTH} znaków`

// Checks the password of a user document. Legacy accounts with a plain-text
// password are verified once and then get the hash stored (users = collection).
async function verifyPassword (user, password, users) {
  if (!user || !password || typeof user.password !== 'string') {
    return false
  }
  if (isBcryptHash(user.password)) {
    return bcrypt.compare(password, user.password)
  }
  if (user.password !== password) {
    return false
  }
  await users.updateOne({ _id: user._id }, { $set: { password: await hashPassword(password) } })
  return true
}

module.exports = {
  LOGIN_PATTERN,
  hashPassword,
  publicUser,
  parseAvatar,
  validateEmail,
  validateNewPassword,
  verifyPassword
}
