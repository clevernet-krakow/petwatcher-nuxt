import { getSession } from '~/utils/session'

// Login page - logged-in users go straight to the dashboard
export default function ({ redirect }) {
  if (getSession()) {
    return redirect('/main')
  }
}
