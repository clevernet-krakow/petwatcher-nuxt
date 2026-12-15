import createApi from '~/services/petwatcher'
import { clearSession } from '~/utils/session'

export default defineNuxtPlugin((nuxtApp) => {
  const api = $fetch.create({
    // Expired or missing login cookie -> back to the login page
    // (except for the auth endpoints themselves, which report errors in their forms)
    onResponseError ({ response, request }) {
      const status = response.status
      const url = String(request)
      if (status === 401 && !url.includes('/api/auth/')) {
        clearSession()
        nuxtApp.runWithContext(() => navigateTo('/'))
      }
    }
  })

  nuxtApp.provide('api', createApi(api))
})
