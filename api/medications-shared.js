// Mirrors the (ES-module, frontend-only) logic in utils/medications.js and utils/date.js,
// kept here too since backend route files are CommonJS and can't import those directly.

function toIsoDate (date = new Date()) {
  const pad = n => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

// planned (starts later) / active / finished (end date passed)
function medicationStatus (m, today) {
  if (m.startDate > today) {
    return 'planned'
  }
  return m.endDate && m.endDate < today ? 'finished' : 'active'
}

module.exports = { toIsoDate, medicationStatus }
