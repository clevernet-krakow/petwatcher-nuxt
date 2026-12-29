import 'vuetify/styles'
import { createVuetify } from 'vuetify'
import { aliases, mdi } from 'vuetify/iconsets/mdi-svg'
import { pl } from 'vuetify/locale'

// light by default; the user can switch to dark (plugins/ui.js remembers the choice)
const vuetify = createVuetify({
  locale: {
    locale: 'pl',
    messages: { pl }
  },
  date: {
    // the date picker's own `locale="pl"` prop (EventsCalendar.vue) is resolved through this map
    locale: { pl: 'pl-PL' }
  },
  theme: {
    defaultTheme: 'light',
    themes: {
      light: {
        colors: {
          primary: '#00897B',
          secondary: '#FF7043',
          accent: '#5C6BC0',
          info: '#039BE5',
          success: '#43A047',
          warning: '#FB8C00',
          error: '#E53935'
        }
      },
      dark: {
        colors: {
          primary: '#4DB6AC',
          secondary: '#FF8A65',
          accent: '#9FA8DA',
          info: '#4FC3F7',
          success: '#66BB6A',
          warning: '#FFA726',
          error: '#EF5350'
        }
      }
    }
  },
  icons: {
    defaultSet: 'mdi',
    aliases,
    sets: { mdi }
  }
  // Nunito as the default font everywhere is set in assets/app.css (Vuetify 2's defaultAssets.font
  // had no Vuetify-3 equivalent worth adding just for this)
})

// Exported directly (not read back via $vuetify/globalProperties, whose availability
// to other plugins depends on Nuxt's plugin-ordering timing) so plugins/ui.js and
// Options API components can reach vuetify.theme / vuetify.display right away.
export { vuetify }

export default defineNuxtPlugin((nuxtApp) => {
  nuxtApp.vueApp.use(vuetify)
})
