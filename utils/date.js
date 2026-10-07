// YYYY-MM-DD in local time (toISOString() would shift the day for UTC+ timezones)
export function toIsoDate (date = new Date()) {
  const pad = n => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function formatDate (isoDate) {
  if (!isoDate) {
    return ''
  }
  const [year, month, day] = isoDate.split('-')
  return `${day}.${month}.${year}`
}
