const bcrypt = require('bcryptjs')

const BCRYPT_ROUNDS = 10
const LOGIN_PATTERN = /^[a-zA-Z0-9_.-]{3,30}$/
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const MIN_PASSWORD_LENGTH = 6

const isBcryptHash = value => typeof value === 'string' && /^\$2[aby]\$\d{2}\$/.test(value)

const hashPassword = password => bcrypt.hash(password, BCRYPT_ROUNDS)

// Only fields that are safe to send to the browser
const publicUser = user => ({ _id: user._id, login: user.login, email: user.email || '' })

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
  validateEmail,
  validateNewPassword,
  verifyPassword
}
