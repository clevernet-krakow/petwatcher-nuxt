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
