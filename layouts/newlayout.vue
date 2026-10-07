<template>
  <v-app dark>
    <v-app-bar app dense>
      <v-toolbar-title>
        <NuxtLink to="/main" class="app-title">
          Petwatcher
        </NuxtLink>
      </v-toolbar-title>
      <v-spacer />
      <v-btn text to="/account">
        <v-icon left>
          {{ $icons.mdiAccount }}
        </v-icon>
        {{ login }}
      </v-btn>
      <v-btn text @click="logOut">
        Wyloguj
      </v-btn>
    </v-app-bar>
    <v-main>
      <v-container>
        <Nuxt />
      </v-container>
    </v-main>
    <v-footer app>
      Petwatcher <span>&copy; {{ new Date().getFullYear() }}</span>
    </v-footer>
  </v-app>
</template>

<script>
import { clearSession, getSession } from '~/utils/session'

export default {
  name: 'AppLayout',
  data () {
    return {
      login: (getSession() || {}).login
    }
  },
  methods: {
    async logOut () {
      try {
        await this.$api.auth.logout()
      } catch (e) {
        // still log out locally - the cookie expires on its own
      }
      clearSession()
      this.$router.push({ name: 'index' })
    }
  }
}
</script>

<style lang="scss" scoped>
.app-title {
  color: inherit;
  text-decoration: none;
}
</style>
