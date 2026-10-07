const jwt = require('jsonwebtoken')
const { ObjectId } = require('mongodb')
const { getCollection } = require('./db')

const COOKIE_NAME = 'petwatcher_token'
const TOKEN_TTL_SECONDS = 7 * 24 * 60 * 60

function getSecret () {
  const secret = process.env.JWT_SECRET
  if (!secret) {
    throw new Error('JWT_SECRET is not set')
  }
  return secret
}

// Token lives in an httpOnly cookie - not readable from page JavaScript
function setAuthCookie (res, user) {
  const token = jwt.sign({ sub: String(user._id), login: user.login }, getSecret(), { expiresIn: TOKEN_TTL_SECONDS })
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: TOKEN_TTL_SECONDS * 1000,
    path: '/'
  })
}

function clearAuthCookie (res) {
  res.clearCookie(COOKIE_NAME, { path: '/' })
}

// Rejects requests without a valid token; sets req.userId for the route handlers.
// Also rejects tokens of deleted accounts and tokens issued before the last password change.
async function requireAuth (req, res, next) {
  const token = req.cookies && req.cookies[COOKIE_NAME]
  if (!token) {
    return res.status(401).json({ error: 'Not logged in' })
  }
  let payload
  try {
    payload = jwt.verify(token, getSecret())
  } catch (e) {
    clearAuthCookie(res)
    return res.status(401).json({ error: 'Session expired' })
  }
  try {
    const users = await getCollection('users')
    const user = ObjectId.isValid(payload.sub) &&
      await users.findOne({ _id: new ObjectId(payload.sub) }, { projection: { passwordChangedAt: 1 } })
    // iat has 1 s resolution - compare in whole seconds so the token issued right after the change stays valid
    const changedAt = user && user.passwordChangedAt && Math.floor(user.passwordChangedAt.getTime() / 1000)
    if (!user || (changedAt && payload.iat < changedAt)) {
      clearAuthCookie(res)
      return res.status(401).json({ error: 'Session expired' })
    }
    req.userId = payload.sub
    next()
  } catch (err) {
    next(err)
  }
}

module.exports = { setAuthCookie, clearAuthCookie, requireAuth }
