const crypto = require('crypto')
const bcrypt = require('bcryptjs')

const BCRYPT_ROUNDS = 10
const RESET_TOKEN_TTL_MS = 60 * 60 * 1000 // 1h
const LOGIN_PATTERN = /^[a-zA-Z0-9_.-]{3,30}$/
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const MIN_PASSWORD_LENGTH = 6

const isBcryptHash = value => typeof value === 'string' && /^\$2[aby]\$\d{2}\$/.test(value)

const hashPassword = password => bcrypt.hash(password, BCRYPT_ROUNDS)

// Avatar options shared with the browser (app/utils/avatarOptions.json)
const AVATAR = require('../app/utils/avatarOptions.json')
const ICON_KEYS = AVATAR.icons.map(i => i.value)
const DEFAULT_AVATAR = { style: 'icon', value: 'paw', color: AVATAR.colors[0] }

// valid values and backgrounds per style
const AVATAR_RULES = {
  icon: { values: ICON_KEYS, colors: AVATAR.colors },
  outline: { values: ICON_KEYS, colors: AVATAR.colors },
  gradient: { values: ICON_KEYS, colors: Object.keys(AVATAR.gradients) },
  emoji: { values: AVATAR.emoji, colors: AVATAR.colors },
  pixel: { values: Object.keys(AVATAR.sprites), colors: AVATAR.colors },
  initials: { values: [''], colors: AVATAR.colors }
}

// null when the input isn't one of the offered avatars
function parseAvatar (input) {
  const a = input || {}
  const rules = AVATAR_RULES[a.style]
  const value = a.value === undefined ? '' : a.value
  return rules && rules.values.includes(value) && rules.colors.includes(a.color)
    ? { style: a.style, value, color: a.color }
    : null
}

// avatars saved before styles existed were { icon, color }
const storedAvatar = (avatar) => {
  if (!avatar) {
    return DEFAULT_AVATAR
  }
  return avatar.style ? avatar : { style: 'icon', value: avatar.icon, color: avatar.color }
}

// Only fields that are safe to send to the browser
const publicUser = user => ({ _id: user._id, login: user.login, email: user.email || '', avatar: storedAvatar(user.avatar) })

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

const hashToken = token => crypto.createHash('sha256').update(token).digest('hex')

// Raw token goes in the email link; only its hash + expiry are stored on the user.
function createResetToken () {
  const token = crypto.randomBytes(32).toString('hex')
  return { token, tokenHash: hashToken(token), expires: new Date(Date.now() + RESET_TOKEN_TTL_MS) }
}

// user: the document loaded by the stored token hash (or null/expired -> invalid)
const isResetTokenValid = user =>
  !!user && !!user.resetTokenExpires && user.resetTokenExpires.getTime() > Date.now()

module.exports = {
  LOGIN_PATTERN,
  hashPassword,
  publicUser,
  parseAvatar,
  validateEmail,
  validateNewPassword,
  verifyPassword,
  hashToken,
  createResetToken,
  isResetTokenValid
}
