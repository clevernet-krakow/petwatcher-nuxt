// Thin wrapper over the /api endpoints - injected as this.$api by plugins/api.js
export default $axios => ({
  auth: {
    login: (login, password) => $axios.$post('/api/auth/login', { login, password }),
    register: user => $axios.$post('/api/auth/register', user),
    logout: () => $axios.$post('/api/auth/logout'),
    me: () => $axios.$get('/api/auth/me'),
    forgotPassword: login => $axios.$post('/api/auth/forgot-password', { login }),
    resetPassword: (token, password) => $axios.$post('/api/auth/reset-password', { token, password })
  },
  treatments: {
    list: petid => $axios.$get('/api/treatments', { params: { petid } }),
    create: treatment => $axios.$post('/api/treatments', { treatment }),
    update: (id, treatment) => $axios.$post(`/api/treatments/${id}`, { treatment }),
    remove: id => $axios.$delete(`/api/treatments/${id}`)
  },
  weights: {
    list: petid => $axios.$get('/api/weights', { params: { petid } }),
    create: weight => $axios.$post('/api/weights', { weight }),
    update: (id, weight) => $axios.$post(`/api/weights/${id}`, { weight }),
    remove: id => $axios.$delete(`/api/weights/${id}`)
  },
  medications: {
    list: petid => $axios.$get('/api/medications', { params: { petid } }),
    today: (date, petid) => $axios.$get('/api/medications/today', { params: { date, petid } }),
    create: medication => $axios.$post('/api/medications', { medication }),
    update: (id, medication) => $axios.$post(`/api/medications/${id}`, { medication }),
    remove: id => $axios.$delete(`/api/medications/${id}`),
    markGiven: (id, date, time) => $axios.$post(`/api/medications/${id}/doses`, { date, time }),
    unmarkGiven: (id, date, time) => $axios.$delete(`/api/medications/${id}/doses`, { params: { date, time } })
  },
  contacts: {
    list: petid => $axios.$get('/api/contacts', { params: { petid } }),
    create: contact => $axios.$post('/api/contacts', { contact }),
    update: (id, contact) => $axios.$post(`/api/contacts/${id}`, { contact }),
    remove: id => $axios.$delete(`/api/contacts/${id}`)
  },
  expenses: {
    list: (month, petid) => $axios.$get('/api/expenses', { params: { month, petid } }),
    summary: (to, months, petid) => $axios.$get('/api/expenses/summary', { params: { to, months, petid } }),
    totals: petid => $axios.$get('/api/expenses/totals', { params: { petid } }),
    create: expense => $axios.$post('/api/expenses', { expense }),
    update: (id, expense) => $axios.$post(`/api/expenses/${id}`, { expense }),
    remove: id => $axios.$delete(`/api/expenses/${id}`)
  },
  photos: {
    list: petid => $axios.$get('/api/photos', { params: { petid } }),
    upload: photo => $axios.$post('/api/photos', { photo }),
    update: (id, photo) => $axios.$post(`/api/photos/${id}`, { photo }),
    setProfile: id => $axios.$post(`/api/photos/${id}/set-profile`),
    remove: id => $axios.$delete(`/api/photos/${id}`)
  },
  tracking: {
    all: () => $axios.$get('/api/tracking'),
    get: petid => $axios.$get(`/api/tracking/${petid}`),
    history: (petid, hours) => $axios.$get(`/api/tracking/${petid}/history`, { params: { hours } })
  },
  account: {
    updateEmail: email => $axios.$post('/api/account/email', { email }),
    updateAvatar: avatar => $axios.$post('/api/account/avatar', { avatar }),
    changePassword: (currentPassword, newPassword) => $axios.$post('/api/account/password', { currentPassword, newPassword }),
    remove: password => $axios.$delete('/api/account', { data: { password } })
  },
  pets: {
    list: () => $axios.$get('/api/pets'),
    get: id => $axios.$get(`/api/pets/${id}`),
    // image: data URL = new photo, null = remove, undefined = keep
    create: (pet, image) => $axios.$post('/api/pets', { pet, image }),
    update: (id, pet, image) => $axios.$post(`/api/pets/${id}`, { pet, image }),
    remove: id => $axios.$delete(`/api/pets/${id}`),
    // rescue-card status: 'normal' (default) or 'missing' - unlocks medical details on the public card
    setStatus: (id, status) => $axios.$post(`/api/pets/${id}/status`, { status })
  },
  // public rescue card (pet.shareToken) - no login required, used by the /pet/:shareToken page
  rescueCard: {
    get: shareToken => $axios.$get(`/api/public/pets/${shareToken}`)
  },
  notes: {
    list: petid => $axios.$get('/api/notes', { params: { petid } }),
    create: note => $axios.$post('/api/notes', { note }),
    update: (id, note) => $axios.$post(`/api/notes/${id}`, { note }),
    remove: id => $axios.$delete(`/api/notes/${id}`)
  },
  events: {
    list: petid => $axios.$get('/api/events', { params: { petid } }),
    create: event => $axios.$post('/api/events', { event }),
    update: (id, event) => $axios.$post(`/api/events/${id}`, { event }),
    remove: id => $axios.$delete(`/api/events/${id}`)
  }
})
