// keep in sync with CONTACT_TYPES in api/routes/contacts.js
export const CONTACT_TYPES = [
  { value: 'vet', text: 'Weterynarz', plural: 'Weterynarze', icon: 'mdiStethoscope' },
  { value: 'groomer', text: 'Groomer', plural: 'Groomerzy', icon: 'mdiContentCut' },
  { value: 'hotel', text: 'Hotel dla zwierząt', plural: 'Hotele dla zwierząt', icon: 'mdiHomeVariant' },
  { value: 'sitter', text: 'Opiekun / petsitter', plural: 'Opiekunowie', icon: 'mdiAccountHeart' },
  { value: 'other', text: 'Inny', plural: 'Inne', icon: 'mdiCardAccountDetails' }
]

export const contactType = value => CONTACT_TYPES.find(t => t.value === value) || CONTACT_TYPES[CONTACT_TYPES.length - 1]

// "+48 600 100 200" -> "+48600100200" for tel: links
export const telHref = phone => `tel:${phone.replace(/[^+0-9]/g, '')}`

export const mapsHref = address => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`
