// keep in sync with CATEGORIES in api/routes/expenses.js
export const EXPENSE_CATEGORIES = [
  { value: 'food', text: 'Karma i przysmaki', color: '#66BB6A' },
  { value: 'vet', text: 'Weterynarz', color: '#42A5F5' },
  { value: 'medicine', text: 'Leki', color: '#26C6DA' },
  { value: 'accessories', text: 'Akcesoria i zabawki', color: '#FFA726' },
  { value: 'grooming', text: 'Pielęgnacja / groomer', color: '#AB47BC' },
  { value: 'insurance', text: 'Ubezpieczenie', color: '#8D6E63' },
  { value: 'other', text: 'Inne', color: '#9E9E9E' }
]

export const expenseCategory = value =>
  EXPENSE_CATEGORIES.find(c => c.value === value) || EXPENSE_CATEGORIES[EXPENSE_CATEGORIES.length - 1]

const plnFormat = new Intl.NumberFormat('pl-PL', { style: 'currency', currency: 'PLN' })
export const formatPLN = amount => plnFormat.format(amount || 0)

const MONTHS = ['styczeń', 'luty', 'marzec', 'kwiecień', 'maj', 'czerwiec', 'lipiec', 'sierpień', 'wrzesień', 'październik', 'listopad', 'grudzień']
const MONTHS_SHORT = ['sty', 'lut', 'mar', 'kwi', 'maj', 'cze', 'lip', 'sie', 'wrz', 'paź', 'lis', 'gru']

// '2026-10' -> 'październik 2026' / 'paź'
export function monthLabel (month, short = false) {
  const [y, m] = month.split('-').map(Number)
  return short ? MONTHS_SHORT[m - 1] : `${MONTHS[m - 1]} ${y}`
}

// 'YYYY-MM' shifted by whole months
export function shiftMonth (month, delta) {
  const [y, m] = month.split('-').map(Number)
  const d = new Date(y, m - 1 + delta, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

export function currentMonth () {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}
