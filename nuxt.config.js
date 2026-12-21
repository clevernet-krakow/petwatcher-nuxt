import vuetify, { transformAssetUrls } from 'vite-plugin-vuetify'

export default defineNuxtConfig({
  compatibilityDate: '2026-12-15',

  // Client-only rendering - the real session is the httpOnly cookie checked by the API,
  // this app is entirely "behind login" so there is nothing public worth server-rendering
  ssr: false,

  devServer: {
    port: 3001
  },

  // Nitro's production bundler (rollup) mis-wraps some CJS packages the Express app in
  // api/ requires (e.g. express itself becomes non-callable) - keep them external so
  // Node's own require loads them unbundled, same as it does in dev.
  nitro: {
    externals: {
      external: ['express', 'cookie-parser', 'bcryptjs', 'jsonwebtoken', 'mongodb']
    }
  },

  app: {
    head: {
      titleTemplate: '%s - Petwatcher',
      title: 'Petwatcher',
      htmlAttrs: {
        lang: 'pl'
      },
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { name: 'format-detection', content: 'telephone=no' }
      ],
      link: [
        { rel: 'icon', type: 'image/x-icon', href: '/favicon.ico' },
        // Nunito font - the old @nuxtjs/vuetify module's defaultAssets.font used to inject this
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Nunito:wght@400;700&display=swap' }
      ]
    }
  },

  css: [
    '~/assets/app.css',
    'vuetify/styles'
  ],

  plugins: [
    '~/plugins/vuetify.js',
    '~/plugins/api.js',
    '~/plugins/icons.js',
    '~/plugins/ui.js'
  ],

  modules: [
    '@nuxt/eslint'
  ],

  build: {
    transpile: ['vuetify']
  },

  vite: {
    vue: {
      template: { transformAssetUrls }
    },
    plugins: [
      vuetify({ autoImport: true })
    ]
  }
})
