const { ObjectId } = require('mongodb')

// Wraps async route handlers so rejected promises reach the Express error handler
const asyncHandler = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next)

// Validates :id param - responds 400 for malformed ids instead of crashing
function parseId (req, res) {
  if (!ObjectId.isValid(req.params.id)) {
    res.status(400).json({ error: 'Invalid id' })
    return null
  }
  return new ObjectId(req.params.id)
}

// Copies only the whitelisted string fields from client input (drops anything unexpected)
function pickStrings (source, keys) {
  const result = {}
  if (!source || typeof source !== 'object') {
    return result
  }
  for (const key of keys) {
    if (typeof source[key] === 'string') {
      result[key] = source[key].trim()
    }
  }
  return result
}

const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }

// Escapes text before it's inserted into an HTML e-mail/page as plain content -
// prevents tags, attributes or scripts hidden in user input from being interpreted.
const escapeHtml = str => String(str).replace(/[&<>"']/g, c => HTML_ESCAPES[c])

// Strips characters with no legitimate use in a short user-submitted message
// (null bytes, other C0/C1 control codes) while keeping normal newlines/tabs.
const stripControlChars = str => str.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '') // eslint-disable-line no-control-regex

module.exports = { asyncHandler, parseId, pickStrings, escapeHtml, stripControlChars }
