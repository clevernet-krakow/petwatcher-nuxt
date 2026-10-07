// Basic info about the logged-in user, used only by the UI (menu, route guards).
// The real session is the httpOnly cookie checked by the API - this can't grant access to anything.
const USER_ID_KEY = 'loggeduserId'
const LOGIN_KEY = 'loggedUserLogin'

export function getSession () {
  try {
    const userId = localStorage.getItem(USER_ID_KEY)
    return userId ? { userId, login: localStorage.getItem(LOGIN_KEY) || '' } : null
  } catch (e) {
    return null
  }
}

export function setSession (user) {
  localStorage.setItem(USER_ID_KEY, user._id)
  localStorage.setItem(LOGIN_KEY, user.login)
}

export function clearSession () {
  localStorage.removeItem(USER_ID_KEY)
  localStorage.removeItem(LOGIN_KEY)
}
