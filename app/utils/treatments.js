import { daysUntil } from '~/utils/date'

// keep in sync with TYPE_LABELS in api/routes/treatments.js
export const TREATMENT_TYPES = [
  { value: 'vaccination', text: 'Szczepienie', defaultMonths: 12 },
  { value: 'deworming', text: 'Odrobaczanie', defaultMonths: 3 },
  { value: 'parasites', text: 'Ochrona przed kleszczami i pchłami', defaultMonths: 1 }
]

const DOG_VACCINES = ['Wścieklizna', 'DHPPi (nosówka, parwowiroza, hepatitis, parainfluenza)', 'Leptospiroza', 'Kaszel kenelowy', 'Borelioza']
const CAT_VACCINES = ['Wścieklizna', 'RCP (katar koci, panleukopenia)', 'FeLV (białaczka)']

// Name suggestions for the form - depend on the type and on the pet's kind
export function treatmentNameSuggestions (type, petKind = '') {
  if (type === 'vaccination') {
    const kind = petKind.toLowerCase()
    if (kind.includes('pies') || kind.includes('suka')) {
      return DOG_VACCINES
    }
    if (kind.includes('kot')) {
      return CAT_VACCINES
    }
    return [...new Set([...DOG_VACCINES, ...CAT_VACCINES])]
  }
  if (type === 'deworming') {
    return ['Odrobaczanie']
  }
  return ['Krople spot-on', 'Tabletka', 'Obroża']
}

export const treatmentTypeLabel = type => (TREATMENT_TYPES.find(t => t.value === type) || {}).text || type

export const DUE_SOON_DAYS = 30

const groupKey = t => `${t.treatment.petid}|${t.treatment.type}|${t.treatment.name}`

// Adds `status` to every treatment:
// overdue / soon (next dose within 30 days) / ok / none (no next date) - for the latest dose,
// done - for earlier doses of the same treatment (a newer one exists)
export function withStatus (treatments, today = new Date()) {
  const latest = new Map()
  for (const t of treatments) {
    const current = latest.get(groupKey(t))
    if (!current || t.treatment.date > current.treatment.date ||
        (t.treatment.date === current.treatment.date && t._id > current._id)) {
      latest.set(groupKey(t), t)
    }
  }
  return treatments.map((t) => {
    let status = 'done'
    if (latest.get(groupKey(t)) === t) {
      if (!t.treatment.nextDate) {
        status = 'none'
      } else {
        const days = daysUntil(t.treatment.nextDate, today)
        status = days < 0 ? 'overdue' : days <= DUE_SOON_DAYS ? 'soon' : 'ok'
      }
    }
    return { ...t, status }
  })
}

export const TREATMENT_STATUS_CHIPS = {
  overdue: { text: 'Zaległe', color: 'error' },
  soon: { text: 'Wkrótce', color: 'warning' },
  ok: { text: 'Aktualne', color: 'success' }
}
