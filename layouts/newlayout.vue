<template>
  <v-app>
    <v-app-bar app color="primary" dark elevate-on-scroll>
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
        <v-btn v-for="item in nav.slice(1, 4)" :key="item.to" text :to="item.to" class="px-3">
          <v-icon left>
            {{ item.icon }}
          </v-icon>
          {{ item.text }}
        </v-btn>
      </template>
      <v-menu offset-y left>
        <template #activator="{ on, attrs }">
          <v-btn text class="px-2 ml-1" title="Konto" v-bind="attrs" v-on="on">
            <UserAvatar :avatar="user.avatar" :login="user.login" :size="30" />
            <span v-if="wide" class="ml-2">{{ user.login }}</span>
          </v-btn>
        </template>
        <v-list dense min-width="220">
          <v-list-item to="/account">
            <v-list-item-icon>
              <v-icon>{{ $icons.mdiAccountCog }}</v-icon>
            </v-list-item-icon>
            <v-list-item-title>Ustawienia konta</v-list-item-title>
          </v-list-item>
          <v-list-item @click="$theme.toggle()">
            <v-list-item-icon>
              <v-icon>{{ $vuetify.theme.dark ? $icons.mdiWeatherSunny : $icons.mdiWeatherNight }}</v-icon>
            </v-list-item-icon>
            <v-list-item-title>{{ $vuetify.theme.dark ? 'Jasny motyw' : 'Ciemny motyw' }}</v-list-item-title>
          </v-list-item>
          <v-divider />
          <v-list-item @click="logOut">
            <v-list-item-icon>
              <v-icon>{{ $icons.mdiLogout }}</v-icon>
            </v-list-item-icon>
            <v-list-item-title>Wyloguj</v-list-item-title>
          </v-list-item>
        </v-list>
      </v-menu>
    </v-app-bar>

    <v-main>
      <v-container class="page">
        <Nuxt />
      </v-container>
      <footer class="app-footer text-caption text--secondary">
        Petwatcher &copy; {{ new Date().getFullYear() }}
      </footer>
    </v-main>

    <v-bottom-navigation v-if="!wide" app grow color="primary">
      <v-btn v-for="item in nav" :key="item.to" :to="item.to">
        <span>{{ item.text }}</span>
        <v-icon>{{ item.icon }}</v-icon>
      </v-btn>
    </v-bottom-navigation>

    <AppNotifier />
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
    },
    nav () {
      return [
        { to: '/main', text: 'Pulpit', icon: this.$icons.mdiHome },
        { to: '/map', text: 'Mapa', icon: this.$icons.mdiMapMarker },
        { to: '/expenses', text: 'Wydatki', icon: this.$icons.mdiCash },
        { to: '/contacts', text: 'Kontakty', icon: this.$icons.mdiPhone },
        { to: '/account', text: 'Konto', icon: this.$icons.mdiAccountCog }
      ]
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
