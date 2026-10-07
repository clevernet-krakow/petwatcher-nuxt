import { getSession } from '~/utils/session'

// Pages that require a logged-in user
export default function ({ redirect }) {
  if (!getSession()) {
    return redirect('/')
  }
}
