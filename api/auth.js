const jwt = require('jsonwebtoken')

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

// Rejects requests without a valid token; sets req.userId for the route handlers
function requireAuth (req, res, next) {
  const token = req.cookies && req.cookies[COOKIE_NAME]
  if (!token) {
    return res.status(401).json({ error: 'Not logged in' })
  }
  try {
    const payload = jwt.verify(token, getSecret())
    req.userId = payload.sub
    next()
  } catch (e) {
    clearAuthCookie(res)
    res.status(401).json({ error: 'Session expired' })
  }
}

module.exports = { setAuthCookie, clearAuthCookie, requireAuth }
