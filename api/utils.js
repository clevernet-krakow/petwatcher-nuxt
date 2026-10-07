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

module.exports = { asyncHandler, parseId, pickStrings }
