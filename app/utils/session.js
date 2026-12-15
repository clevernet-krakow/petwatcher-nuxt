import { reactive } from 'vue'

// Basic info about the logged-in user, used only by the UI (menu, avatar, route guards).
// The real session is the httpOnly cookie checked by the API - this can't grant access to anything.
const USER_ID_KEY = 'loggeduserId'
const LOGIN_KEY = 'loggedUserLogin'
const AVATAR_KEY = 'loggedUserAvatar'

function read () {
  try {
    const userId = localStorage.getItem(USER_ID_KEY)
    if (!userId) {
      return null
    }
    let avatar = null
    try {
      avatar = JSON.parse(localStorage.getItem(AVATAR_KEY) || 'null')
    } catch (e) {
      avatar = null
    }
    return { userId, login: localStorage.getItem(LOGIN_KEY) || '', avatar }
  } catch (e) {
    return null
  }
}

// reactive copy, so e.g. the app bar shows a new avatar right after it's picked
export const sessionState = reactive({ user: read() })

export function getSession () {
  return read()
}

export function setSession (user) {
  localStorage.setItem(USER_ID_KEY, user._id)
  localStorage.setItem(LOGIN_KEY, user.login)
  localStorage.setItem(AVATAR_KEY, JSON.stringify(user.avatar || null))
  sessionState.user = read()
}

export function clearSession () {
  localStorage.removeItem(USER_ID_KEY)
  localStorage.removeItem(LOGIN_KEY)
  localStorage.removeItem(AVATAR_KEY)
  sessionState.user = null
}
