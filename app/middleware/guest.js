import { getSession } from '~/utils/session'

// Login page - logged-in users go straight to the dashboard
export default defineNuxtRouteMiddleware(() => {
  if (getSession()) {
    return navigateTo('/main')
  }
})
