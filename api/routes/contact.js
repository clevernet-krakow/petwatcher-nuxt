const express = require('express')
const { ObjectId } = require('mongodb')
const { getCollection } = require('../db')
const { sendMail } = require('../mailer')
const { render: renderEmail } = require('../email-templates')
const { asyncHandler, pickStrings, escapeHtml, stripControlChars } = require('../utils')
const router = express.Router()

const CONTACT_TO = process.env.CONTACT_EMAIL || 'petwatcher.contact@gmail.com'
const MESSAGE_MAX_LENGTH = 2000

// Simple per-user rate limit (fixed window) - this sends real e-mail, so it shouldn't
// be spammable even though it's behind login.
const WINDOW_MS = 10 * 60 * 1000
const MAX_PER_WINDOW = 5
const hits = new Map() // userId -> { count, resetAt }

function rateLimited (userId) {
  const now = Date.now()
  const entry = hits.get(userId)
  if (!entry || now > entry.resetAt) {
    hits.set(userId, { count: 1, resetAt: now + WINDOW_MS })
    return false
  }
  entry.count++
  return entry.count > MAX_PER_WINDOW
}

router.post('/', asyncHandler(async (req, res) => {
  if (rateLimited(req.userId)) {
    return res.status(429).json({ error: 'Zbyt wiele wiadomości - spróbuj ponownie później' })
  }

  const { message: rawMessage = '' } = pickStrings(req.body, ['message'])
  const trimmed = stripControlChars(rawMessage)
  if (!trimmed) {
    return res.status(400).json({ error: 'Treść wiadomości jest wymagana' })
  }
  if (trimmed.length > MESSAGE_MAX_LENGTH) {
    return res.status(400).json({ error: `Wiadomość może mieć maksymalnie ${MESSAGE_MAX_LENGTH} znaków` })
  }

  const users = await getCollection('users')
  const user = await users.findOne({ _id: new ObjectId(req.userId) })

  // user.login/user.email are safe as-is (login is restricted to LOGIN_PATTERN at
  // registration, e-mail to EMAIL_PATTERN) - only the free-text message needs escaping
  try {
    await sendMail({
      to: CONTACT_TO,
      replyTo: user.email || undefined,
      subject: `Petwatcher - wiadomość od ${user.login}`,
      html: await renderEmail('contact-message', {
        login: user.login,
        email: user.email || '(brak adresu w koncie)',
        message: escapeHtml(trimmed).replace(/\n/g, '<br />')
      }),
      text: `Od: ${user.login} (${user.email || 'brak adresu w koncie'})\n\n${trimmed}`
    })
  } catch (e) {
    console.error('contact: failed to send e-mail', e)
    return res.status(502).json({ error: 'Nie udało się wysłać wiadomości - spróbuj ponownie później' })
  }

  res.json({ ok: true })
}))

module.exports = router
