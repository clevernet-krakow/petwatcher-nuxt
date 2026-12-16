export default {
  // Client-only rendering - the session lives in localStorage, so pages can't be rendered on the server
  ssr: false,

  // dev server port (override with --port); in production (e.g. Render) PORT/HOST come from the platform
  server: {
    port: process.env.PORT || 3001,
    host: process.env.HOST || 'localhost'
  },

  // Global page headers: https://go.nuxtjs.dev/config-head
  serverMiddleware: [
    {
      path: '/api',
      handler: '~/api/index.js'
    }
  ],
  head: {
    titleTemplate: '%s - Petwatcher',
    title: 'Petwatcher',
    htmlAttrs: {
      lang: 'pl'
    },
    meta: [
      { charset: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { hid: 'description', name: 'description', content: '' },
      { name: 'format-detection', content: 'telephone=no' }
    ],
    link: [
      { rel: 'icon', type: 'image/x-icon', href: '/favicon.ico' }
    ]
  },

  // Global CSS: https://go.nuxtjs.dev/config-css
  css: [
    '~/assets/app.css'
  ],

  // Plugins to run before rendering page: https://go.nuxtjs.dev/config-plugins
  plugins: [
    '~/plugins/api.js',
    '~/plugins/icons.js',
    '~/plugins/ui.js'
  ],

  // Auto import components: https://go.nuxtjs.dev/config-components
  components: true,

  // Modules for dev and build (recommended): https://go.nuxtjs.dev/config-modules
  buildModules: [
    // https://go.nuxtjs.dev/eslint
    '@nuxtjs/eslint-module',
    // https://go.nuxtjs.dev/vuetify
    '@nuxtjs/vuetify'
  ],

  // Modules: https://go.nuxtjs.dev/config-modules
  modules: [
    // https://go.nuxtjs.dev/axios
    '@nuxtjs/axios'
  ],

  // Axios module configuration: https://go.nuxtjs.dev/config-axios
  axios: {
    // Workaround to avoid enforcing hard-coded localhost:3000: https://github.com/nuxt-community/axios-module/issues/308
    baseURL: '/'
  },

  // Vuetify module configuration: https://go.nuxtjs.dev/config-vuetify
  vuetify: {
    customVariables: ['~/assets/variables.scss'],
    // SVG icons from @mdi/js (plugins/icons.js) instead of the ~450 KB icon webfont from CDN
    defaultAssets: {
      font: { family: 'Nunito' },
      icons: false
    },
    icons: {
      iconfont: 'mdiSvg'
    },
    // light by default; the user can switch to dark (plugins/ui.js remembers the choice)
    theme: {
      dark: false,
      options: { customProperties: true },
      themes: {
        light: {
          primary: '#00897B',
          secondary: '#FF7043',
          accent: '#5C6BC0',
          info: '#039BE5',
          success: '#43A047',
          warning: '#FB8C00',
          error: '#E53935'
        },
        dark: {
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

  // Build Configuration: https://go.nuxtjs.dev/config-build
  build: {
  }
}
