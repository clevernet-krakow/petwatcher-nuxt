<template>
  <div>
    <v-btn text class="mb-4 px-0" to="/main">
      <v-icon left>
        {{ $icons.mdiArrowLeft }}
      </v-icon>
      Wróć do listy
    </v-btn>

    <v-card max-width="500">
      <v-card-title>Twoje konto</v-card-title>
      <v-progress-linear v-if="loading" indeterminate />
      <v-alert v-else-if="error" type="error" dense class="ma-4">
        {{ error }}
      </v-alert>
      <v-list v-else>
        <v-list-item>
          <v-list-item-icon><v-icon>{{ $icons.mdiAccount }}</v-icon></v-list-item-icon>
          <v-list-item-content>
            <v-list-item-subtitle>Login</v-list-item-subtitle>
            <v-list-item-title>{{ user.login }}</v-list-item-title>
          </v-list-item-content>
        </v-list-item>
        <v-list-item>
          <v-list-item-icon><v-icon>{{ $icons.mdiEmail }}</v-icon></v-list-item-icon>
          <v-list-item-content>
            <v-list-item-subtitle>E-mail</v-list-item-subtitle>
            <v-list-item-title>{{ user.email || '—' }}</v-list-item-title>
          </v-list-item-content>
        </v-list-item>
      </v-list>
    </v-card>
  </div>
</template>

<script>
export default {
  name: 'AccountPage',
  layout: 'newlayout',
  middleware: 'auth',
  data () {
    return {
      user: {},
      loading: true,
      error: ''
    }
  },
  head: {
    title: 'Konto'
  },
  async created () {
    try {
      this.user = await this.$api.auth.me()
    } catch (e) {
      this.error = 'Nie udało się pobrać danych konta'
    } finally {
      this.loading = false
    }
  }
}
</script>
