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

// Polish plural form: 1 rok, 2-4 lata, 5+ lat (12-14 always the "many" form)
function plural (n, one, few, many) {
  if (n === 1) {
    return one
  }
  const lastDigit = n % 10
  const lastTwo = n % 100
  return lastDigit >= 2 && lastDigit <= 4 && (lastTwo < 12 || lastTwo > 14) ? few : many
}

// Age from a YYYY-MM-DD birth date, e.g. "3 lata 2 mies.", "5 mies.", "2 tyg."
export function formatAge (birthdate, now = new Date()) {
  if (!birthdate) {
    return ''
  }
  const [year, month, day] = birthdate.split('-').map(Number)
  let months = (now.getFullYear() - year) * 12 + (now.getMonth() + 1 - month)
  if (now.getDate() < day) {
    months -= 1
  }
  if (months < 0) {
    return ''
  }
  if (months === 0) {
    const weeks = Math.floor((now - new Date(year, month - 1, day)) / (7 * 24 * 60 * 60 * 1000))
    return weeks > 0 ? `${weeks} tyg.` : 'kilka dni'
  }
  const years = Math.floor(months / 12)
  const restMonths = months % 12
  const parts = []
  if (years) {
    parts.push(`${years} ${plural(years, 'rok', 'lata', 'lat')}`)
  }
  if (restMonths) {
    parts.push(`${restMonths} mies.`)
  }
  return parts.join(' ')
}

// Whole days from today to a YYYY-MM-DD date (negative = in the past)
export function daysUntil (isoDate, today = new Date()) {
  const [year, month, day] = isoDate.split('-').map(Number)
  const target = Date.UTC(year, month - 1, day)
  const start = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())
  return Math.round((target - start) / (24 * 60 * 60 * 1000))
}

// "dziś", "jutro", "za 5 dni", "wczoraj", "3 dni temu"
export function formatRelativeDay (isoDate, today = new Date()) {
  const days = daysUntil(isoDate, today)
  if (days === 0) { return 'dziś' }
  if (days === 1) { return 'jutro' }
  if (days === -1) { return 'wczoraj' }
  return days > 0 ? `za ${days} dni` : `${-days} dni temu`
}

// YYYY-MM-DD shifted by whole months (end of month is clamped: 31.01 + 1 month = 28/29.02)
export function addMonths (isoDate, months) {
  const [year, month, day] = isoDate.split('-').map(Number)
  const target = new Date(year, month - 1 + months, 1)
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate()
  target.setDate(Math.min(day, lastDay))
  return toIsoDate(target)
}

// YYYY-MM-DD shifted by whole days
export function addDays (isoDate, days) {
  const [year, month, day] = isoDate.split('-').map(Number)
  return toIsoDate(new Date(year, month - 1, day + days))
}

// "przed chwilą", "5 min temu", "3 godz. temu", "2 dni temu"
export function timeAgo (isoTime, now = new Date()) {
  if (!isoTime) {
    return ''
  }
  const seconds = Math.max(0, Math.round((now - new Date(isoTime)) / 1000))
  if (seconds < 30) { return 'przed chwilą' }
  if (seconds < 60) { return `${seconds} s temu` }
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) { return `${minutes} min temu` }
  const hours = Math.round(minutes / 60)
  if (hours < 24) { return `${hours} godz. temu` }
  return `${Math.round(hours / 24)} dni temu`
}
