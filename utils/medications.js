import { formatDate } from '~/utils/date'

// keep in sync with SCHEDULE_TYPES in api/routes/medications.js
export const SCHEDULE_TYPES = [
  { value: 'daily', text: 'Codziennie' },
  { value: 'interval', text: 'Co kilka dni' },
  { value: 'asNeeded', text: 'Doraźnie (w razie potrzeby)' }
]

export const MAX_TIMES = 6
export const LATE_AFTER_MINUTES = 60

// "2× dziennie: 08:00, 20:00", "co 3 dni: 08:00", "doraźnie"
export function scheduleText (schedule) {
  if (schedule.type === 'asNeeded') {
    return 'doraźnie'
  }
  const times = schedule.times.join(', ')
  if (schedule.type === 'interval') {
    return `co ${schedule.everyDays} dni: ${times}`
  }
  return `${schedule.times.length}× dziennie: ${times}`
}

// "od 01.10.2026 do 14.10.2026" / "od 01.10.2026"
export function periodText (m) {
  return m.endDate ? `od ${formatDate(m.startDate)} do ${formatDate(m.endDate)}` : `od ${formatDate(m.startDate)}`
}

// planned (starts later) / active / finished (end date passed)
export function medicationStatus (m, today) {
  if (m.startDate > today) {
    return 'planned'
  }
  return m.endDate && m.endDate < today ? 'finished' : 'active'
}

export const STATUS_CHIPS = {
  active: { text: 'Aktywny', color: 'success' },
  planned: { text: 'Zaplanowany', color: 'info' },
  finished: { text: 'Zakończony', color: 'grey' }
}

// HH:MM of a dose is more than an hour ago (and it's not given)
export function isLate (time, now = new Date()) {
  const [h, m] = time.split(':').map(Number)
  return now.getHours() * 60 + now.getMinutes() > h * 60 + m + LATE_AFTER_MINUTES
}
