import { getSession } from '~/utils/session'

// Pages that require a logged-in user
export default defineNuxtRouteMiddleware(() => {
  if (!getSession()) {
    return navigateTo('/')
  }
})
