// Thin wrapper over the /api endpoints - injected as this.$api by plugins/api.js
export default $fetch => ({
  auth: {
    login: (login, password) => $fetch('/api/auth/login', { method: 'POST', body: { login, password } }),
    register: user => $fetch('/api/auth/register', { method: 'POST', body: user }),
    logout: () => $fetch('/api/auth/logout', { method: 'POST' }),
    me: () => $fetch('/api/auth/me'),
    forgotPassword: login => $fetch('/api/auth/forgot-password', { method: 'POST', body: { login } }),
    resetPassword: (token, password) => $fetch('/api/auth/reset-password', { method: 'POST', body: { token, password } })
  },
  treatments: {
    list: petid => $fetch('/api/treatments', { query: { petid } }),
    create: treatment => $fetch('/api/treatments', { method: 'POST', body: { treatment } }),
    update: (id, treatment) => $fetch(`/api/treatments/${id}`, { method: 'POST', body: { treatment } }),
    remove: id => $fetch(`/api/treatments/${id}`, { method: 'DELETE' })
  },
  weights: {
    list: petid => $fetch('/api/weights', { query: { petid } }),
    create: weight => $fetch('/api/weights', { method: 'POST', body: { weight } }),
    update: (id, weight) => $fetch(`/api/weights/${id}`, { method: 'POST', body: { weight } }),
    remove: id => $fetch(`/api/weights/${id}`, { method: 'DELETE' })
  },
  medications: {
    list: petid => $fetch('/api/medications', { query: { petid } }),
    today: (date, petid) => $fetch('/api/medications/today', { query: { date, petid } }),
    create: medication => $fetch('/api/medications', { method: 'POST', body: { medication } }),
    update: (id, medication) => $fetch(`/api/medications/${id}`, { method: 'POST', body: { medication } }),
    remove: id => $fetch(`/api/medications/${id}`, { method: 'DELETE' }),
    markGiven: (id, date, time) => $fetch(`/api/medications/${id}/doses`, { method: 'POST', body: { date, time } }),
    unmarkGiven: (id, date, time) => $fetch(`/api/medications/${id}/doses`, { method: 'DELETE', query: { date, time } })
  },
  contacts: {
    list: petid => $fetch('/api/contacts', { query: { petid } }),
    create: contact => $fetch('/api/contacts', { method: 'POST', body: { contact } }),
    update: (id, contact) => $fetch(`/api/contacts/${id}`, { method: 'POST', body: { contact } }),
    remove: id => $fetch(`/api/contacts/${id}`, { method: 'DELETE' })
  },
  expenses: {
    list: (month, petid) => $fetch('/api/expenses', { query: { month, petid } }),
    summary: (to, months, petid) => $fetch('/api/expenses/summary', { query: { to, months, petid } }),
    totals: petid => $fetch('/api/expenses/totals', { query: { petid } }),
    create: expense => $fetch('/api/expenses', { method: 'POST', body: { expense } }),
    update: (id, expense) => $fetch(`/api/expenses/${id}`, { method: 'POST', body: { expense } }),
    remove: id => $fetch(`/api/expenses/${id}`, { method: 'DELETE' })
  },
  photos: {
    list: petid => $fetch('/api/photos', { query: { petid } }),
    upload: photo => $fetch('/api/photos', { method: 'POST', body: { photo } }),
    update: (id, photo) => $fetch(`/api/photos/${id}`, { method: 'POST', body: { photo } }),
    setProfile: id => $fetch(`/api/photos/${id}/set-profile`, { method: 'POST' }),
    remove: id => $fetch(`/api/photos/${id}`, { method: 'DELETE' })
  },
  tracking: {
    all: () => $fetch('/api/tracking'),
    get: petid => $fetch(`/api/tracking/${petid}`),
    history: (petid, hours) => $fetch(`/api/tracking/${petid}/history`, { query: { hours } })
  },
  account: {
    updateEmail: email => $fetch('/api/account/email', { method: 'POST', body: { email } }),
    updateAvatar: avatar => $fetch('/api/account/avatar', { method: 'POST', body: { avatar } }),
    changePassword: (currentPassword, newPassword) => $fetch('/api/account/password', { method: 'POST', body: { currentPassword, newPassword } }),
    remove: password => $fetch('/api/account', { method: 'DELETE', body: { password } })
  },
  pets: {
    list: () => $fetch('/api/pets'),
    get: id => $fetch(`/api/pets/${id}`),
    // image: data URL = new photo, null = remove, undefined = keep
    create: (pet, image) => $fetch('/api/pets', { method: 'POST', body: { pet, image } }),
    update: (id, pet, image) => $fetch(`/api/pets/${id}`, { method: 'POST', body: { pet, image } }),
    remove: id => $fetch(`/api/pets/${id}`, { method: 'DELETE' }),
    // rescue-card status: 'normal' (default) or 'missing' - unlocks medical details on the public card
    setStatus: (id, status) => $fetch(`/api/pets/${id}/status`, { method: 'POST', body: { status } })
  },
  // public rescue card (pet.shareToken) - no login required, used by the /pet/:shareToken page
  rescueCard: {
    get: shareToken => $fetch(`/api/public/pets/${shareToken}`)
  },
  notes: {
    list: petid => $fetch('/api/notes', { query: { petid } }),
    create: note => $fetch('/api/notes', { method: 'POST', body: { note } }),
    update: (id, note) => $fetch(`/api/notes/${id}`, { method: 'POST', body: { note } }),
    remove: id => $fetch(`/api/notes/${id}`, { method: 'DELETE' })
  },
  events: {
    list: petid => $fetch('/api/events', { query: { petid } }),
    create: event => $fetch('/api/events', { method: 'POST', body: { event } }),
    update: (id, event) => $fetch(`/api/events/${id}`, { method: 'POST', body: { event } }),
    remove: id => $fetch(`/api/events/${id}`, { method: 'DELETE' })
  },
  contact: {
    send: message => $fetch('/api/contact', { method: 'POST', body: { message } })
  }
})
