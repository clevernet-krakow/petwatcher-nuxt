// @ts-check
import withNuxt from './.nuxt/eslint.config.mjs'

export default withNuxt({
  rules: {
    // Established project style: many catch blocks intentionally ignore the error
    // (e.g. "still log out locally - the cookie expires on its own") without using it.
    'no-unused-vars': ['error', { caughtErrors: 'none' }],
    '@typescript-eslint/no-unused-vars': ['error', { caughtErrors: 'none' }],
    // Vue events are emitted dynamically in several places (e.g. $emit via a computed list
    // of actions) - requiring a static `emits` option for every one is more churn than value here.
    'vue/require-explicit-emits': 'off'
  }
})
