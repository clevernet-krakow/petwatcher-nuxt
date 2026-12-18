<template>
  <v-row justify="center">
    <v-col cols="12" sm="8" md="5">
      <div class="text-center mb-6">
        <img class="logo" alt="Petwatcher logo" src="~/assets/logo.jpg">
        <h1 class="text-h4 mt-4">
          Witaj w Petwatcher
        </h1>
      </div>
      <v-card>
        <v-card-text>
          <v-form v-model="form" @submit.prevent="onSubmit">
            <v-text-field
              v-model="login"
              :readonly="loading"
              :rules="[required]"
              label="Login"
              autocomplete="username"
            />
            <v-text-field
              v-model="password"
              :readonly="loading"
              :rules="[required]"
              :type="showPassword ? 'text' : 'password'"
              :append-icon="showPassword ? $icons.mdiEyeOff : $icons.mdiEye"
              label="Hasło"
              autocomplete="current-password"
              @click:append="showPassword = !showPassword"
            />
            <v-alert v-if="error" type="error" dense>
              {{ error }}
            </v-alert>
            <v-btn
              :disabled="!form"
              :loading="loading"
              color="success"
              type="submit"
              large
              block
            >
              Zaloguj
            </v-btn>
          </v-form>
        </v-card-text>
      </v-card>
      <p class="text-center mt-4">
        <NuxtLink to="/forgot-password">
          Zapomniałeś hasła?
        </NuxtLink>
      </p>
      <p class="text-center mt-2">
        Nie masz konta?
        <NuxtLink to="/register">
          Zarejestruj się
        </NuxtLink>
      </p>
    </v-col>
  </v-row>
</template>

<script>
import { setSession } from '~/utils/session'

export default {
  name: 'IndexPage',
  middleware: 'guest',
  data () {
    return {
      form: false,
      login: '',
      password: '',
      showPassword: false,
      loading: false,
      error: ''
    }
  },
  head: {
    title: 'Logowanie'
  },
  methods: {
    async onSubmit () {
      if (!this.form) { return }
      this.loading = true
      this.error = ''
      try {
        const user = await this.$api.auth.login(this.login, this.password)
        setSession(user)
        this.$router.push({ name: 'main' })
      } catch (e) {
        this.error = (e.response && e.response.data && e.response.data.error) || 'Nie udało się połączyć z serwerem'
      } finally {
        this.loading = false
      }
    },
    required (v) {
      return !!v || 'Pole wymagane'
    }
  }
}
</script>

<style lang="scss" scoped>
.logo {
  max-width: 100%;
  max-height: 240px;
  border-radius: 16px;
}
</style>
