import createApi from '~/services/petwatcher'
import { clearSession } from '~/utils/session'

export default ({ $axios, redirect }, inject) => {
  // Expired or missing login cookie -> back to the login page
  // (except for the auth endpoints themselves, which report errors in their forms)
  $axios.onError((error) => {
    const status = error.response && error.response.status
    const url = (error.config && error.config.url) || ''
    if (status === 401 && !url.includes('/api/auth/')) {
      clearSession()
      redirect('/')
    }
  })

  inject('api', createApi($axios))
}
