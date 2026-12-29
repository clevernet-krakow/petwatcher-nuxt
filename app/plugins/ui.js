import { reactive } from 'vue'
import { vuetify } from './vuetify.js'

// App-wide UI helpers, injected as this.$notify and this.$confirm (rendered by components/AppNotifier.vue)
//   this.$notify.success('Zapisano')
//   this.$notify.undoable('Usunięto notatkę', { hide, restore, commit })
//     hide() runs at once, commit() (the real delete) only when the snackbar is gone without „Cofnij”;
//     „Cofnij” calls restore() instead - nothing was deleted, so nothing has to be re-created
//   if (await this.$confirm({ title: 'Usunąć?', text: '...', confirmText: 'Usuń', danger: true })) { ... }
export const uiState = reactive({ notice: null, dialog: null })

const THEME_KEY = 'petwatcher-theme'
const UNDO_MS = 6000

export default defineNuxtPlugin((nuxtApp) => {
  const vuetifyTheme = vuetify.theme

  // remembered light / dark choice (default light)
  try {
    vuetifyTheme.global.name.value = localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light'
  } catch (e) {
    // storage unavailable - keep the default
  }

  // the delete waiting for its snackbar to go away
  let pending = null
  const flush = () => {
    if (!pending) {
      return
    }
    const { commit, restore, timer } = pending
    pending = null
    clearTimeout(timer)
    Promise.resolve()
      .then(commit)
      .catch(() => {
        restore()
        show('Nie udało się usunąć', { color: 'error' })
      })
  }
  window.addEventListener('beforeunload', flush)

  function show (text, options = {}) {
    flush() // a new message hides the previous „Cofnij”
    uiState.notice = { text, timeout: 3000, ...options, id: Date.now() }
  }

  nuxtApp.provide('notify', {
    success: text => show(text, { color: 'success' }),
    error: text => show(text, { color: 'error', timeout: 5000 }),
    info: text => show(text),
    undoable (text, { hide = () => {}, restore = () => {}, commit }) {
      hide()
      show(text, {
        timeout: UNDO_MS,
        action: {
          label: 'Cofnij',
          run () {
            if (pending) {
              clearTimeout(pending.timer)
              pending = null
              restore()
            }
          }
        }
      })
      pending = { commit, restore, timer: setTimeout(flush, UNDO_MS) }
    }
  })

  nuxtApp.provide('confirm', ({ title, text = '', confirmText = 'OK', danger = false }) => new Promise((resolve) => {
    uiState.dialog = { title, text, confirmText, danger, resolve }
  }))

  nuxtApp.provide('theme', {
    toggle () {
      const isDark = vuetifyTheme.global.name.value === 'dark'
      vuetifyTheme.global.name.value = isDark ? 'light' : 'dark'
      try {
        localStorage.setItem(THEME_KEY, isDark ? 'light' : 'dark')
      } catch (e) {
        // not remembered - fine
      }
    }
  })
})
