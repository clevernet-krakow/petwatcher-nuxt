<template>
  <v-app>
    <v-app-bar color="primary" theme="dark" elevation="2" class="px-3">
      <NuxtLink to="/main" class="app-title d-flex align-center">
        <v-avatar color="white" size="34" class="mr-2">
          <v-icon color="primary" size="22">
            {{ $icons.mdiPaw }}
          </v-icon>
        </v-avatar>
        <span class="text-h6 font-weight-bold">Petwatcher</span>
      </NuxtLink>
      <v-spacer />
      <!-- on phones these live in the bottom navigation -->
      <template v-if="wide">
        <v-btn v-for="item in nav.slice(1, -1)" :key="item.to" variant="text" :to="item.to" :prepend-icon="item.icon" class="px-3">
          {{ item.text }}
        </v-btn>
      </template>
      <v-menu>
        <template #activator="{ props }">
          <v-btn variant="text" class="px-2 ml-1" title="Konto" v-bind="props">
            <UserAvatar :avatar="user.avatar" :login="user.login" :size="30" />
            <span v-if="wide" class="ml-2">{{ user.login }}</span>
          </v-btn>
        </template>
        <v-list density="compact" min-width="220">
          <v-list-item to="/account" :prepend-icon="$icons.mdiAccountCog" title="Ustawienia konta" />
          <v-list-item
            :prepend-icon="isDark ? $icons.mdiWeatherSunny : $icons.mdiWeatherNight"
            :title="isDark ? 'Jasny motyw' : 'Ciemny motyw'"
            @click="$theme.toggle()"
          />
          <v-divider />
          <v-list-item :prepend-icon="$icons.mdiLogout" title="Wyloguj" @click="logOut" />
        </v-list>
      </v-menu>
    </v-app-bar>

    <v-main>
      <v-container class="page">
        <slot />
      </v-container>
      <footer class="app-footer text-caption text-medium-emphasis">
        Petwatcher &copy; {{ new Date().getFullYear() }}
      </footer>
    </v-main>

    <v-bottom-navigation v-if="!wide" grow color="primary">
      <v-btn v-for="item in bottomNav" :key="item.to" :to="item.to">
        <span>{{ item.text }}</span>
        <v-icon>{{ item.icon }}</v-icon>
      </v-btn>
    </v-bottom-navigation>

    <AppNotifier />
  </v-app>
</template>

<script>
import { clearSession, sessionState, setSession } from '~/utils/session'
import { vuetify } from '~/plugins/vuetify.js'

export default {
  name: 'AppLayout',
  computed: {
    user () {
      return sessionState.user || {}
    },
    isDark () {
      return vuetify.theme.global.name.value === 'dark'
    },
    wide () {
      return vuetify.display.smAndUp.value
    },
    nav () {
      return [
        { to: '/main', text: 'Pulpit', icon: this.$icons.mdiHome },
        { to: '/map', text: 'Mapa', icon: this.$icons.mdiMapMarker },
        { to: '/contact', text: 'Napisz', icon: this.$icons.mdiEmail },
        { to: '/expenses', text: 'Wydatki', icon: this.$icons.mdiCash },
        { to: '/contacts', text: 'Kontakty', icon: this.$icons.mdiPhone },
        { to: '/account', text: 'Konto', icon: this.$icons.mdiAccountCog }
      ]
    },
    // on phones, "Konto" is left out - it's already reachable through the avatar menu above,
    // which is visible at every width, so the bottom bar doesn't need a 6th, redundant button
    bottomNav () {
      return this.nav.filter(item => item.to !== '/account')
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

.page {
  max-width: 1280px;
}

.app-footer {
  text-align: center;
  padding: 16px 0 24px;
}
</style>
