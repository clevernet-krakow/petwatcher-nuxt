<template>
  <v-app dark>
    <v-app-bar app dense>
      <v-toolbar-title>
        <NuxtLink to="/main" class="app-title">
          Petwatcher
        </NuxtLink>
      </v-toolbar-title>
      <v-spacer />
      <!-- on phones only icons, so the bar fits -->
      <v-btn text to="/map" title="Mapa" class="px-2 px-sm-4">
        <v-icon :left="wide">
          {{ $icons.mdiMapMarker }}
        </v-icon>
        <span class="d-none d-sm-inline">Mapa</span>
      </v-btn>
      <v-btn text to="/expenses" title="Wydatki" class="px-2 px-sm-4">
        <v-icon :left="wide">
          {{ $icons.mdiCash }}
        </v-icon>
        <span class="d-none d-sm-inline">Wydatki</span>
      </v-btn>
      <v-btn text to="/contacts" title="Kontakty" class="px-2 px-sm-4">
        <v-icon :left="wide">
          {{ $icons.mdiPhone }}
        </v-icon>
        <span class="d-none d-sm-inline">Kontakty</span>
      </v-btn>
      <v-btn text to="/account" title="Konto" class="px-2 px-sm-3">
        <UserAvatar :avatar="user.avatar" :login="user.login" :size="28" :class="{ 'mr-2': wide }" />
        <span class="d-none d-sm-inline">{{ user.login }}</span>
      </v-btn>
      <v-btn text title="Wyloguj" class="px-2 px-sm-4" @click="logOut">
        <v-icon :left="wide">
          {{ $icons.mdiLogout }}
        </v-icon>
        <span class="d-none d-sm-inline">Wyloguj</span>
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
import { clearSession, sessionState, setSession } from '~/utils/session'

export default {
  name: 'AppLayout',
  computed: {
    user () {
      return sessionState.user || {}
    },
    wide () {
      return this.$vuetify.breakpoint.smAndUp
    }
  },
  // refresh login/avatar from the server (e.g. sessions from before avatars existed)
  async created () {
    try {
      setSession(await this.$api.auth.me())
    } catch (e) {
      // 401 is handled globally (back to the login page)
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

<style>
/* delete actions turn red on hover, so they stand out from edit */
.v-btn--icon[title^="Usuń"]:hover .v-icon {
  color: #ef5350 !important;
}
</style>

<style lang="scss" scoped>
.app-title {
  color: inherit;
  text-decoration: none;
}
</style>
