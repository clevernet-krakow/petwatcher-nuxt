<template>
  <v-row justify="center">
    <v-col cols="12" sm="8" md="5">
      <h1 class="text-h4 text-center my-6">
        Załóż konto
      </h1>
      <v-card>
        <v-card-text>
          <v-form ref="form" v-model="form" @submit.prevent="onSubmit">
            <v-text-field
              v-model="login"
              :readonly="loading"
              :rules="[required, loginRule]"
              label="Login"
              autocomplete="username"
              autofocus
            />
            <v-text-field
              v-model="email"
              :readonly="loading"
              :rules="[emailRule]"
              label="E-mail (opcjonalnie)"
              type="email"
              autocomplete="email"
            />
            <v-text-field
              v-model="password"
              :readonly="loading"
              :rules="[required, passwordRule]"
              :type="showPassword ? 'text' : 'password'"
              :append-inner-icon="showPassword ? $icons.mdiEyeOff : $icons.mdiEye"
              label="Hasło"
              autocomplete="new-password"
              @click:append-inner="showPassword = !showPassword"
            />
            <v-text-field
              v-model="passwordRepeat"
              :readonly="loading"
              :rules="[required, v => v === password || 'Hasła nie są takie same']"
              :type="showPassword ? 'text' : 'password'"
              label="Powtórz hasło"
              autocomplete="new-password"
            />
            <v-alert v-if="error" type="error" density="compact">
              {{ error }}
            </v-alert>
            <v-btn
              :disabled="!form"
              :loading="loading"
              color="success"
              type="submit"
              size="large"
              block
            >
              Zarejestruj się
            </v-btn>
          </v-form>
        </v-card-text>
      </v-card>
      <p class="text-center mt-4">
        Masz już konto?
        <NuxtLink to="/">
          Zaloguj się
        </NuxtLink>
      </p>
    </v-col>
  </v-row>
</template>

<script>
import { setSession } from '~/utils/session'
import { errorMessage } from '~/utils/errorMessage'

// keep in sync with api/routes/auth.js
const LOGIN_PATTERN = /^[a-zA-Z0-9_.-]{3,30}$/
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const MIN_PASSWORD_LENGTH = 6

definePageMeta({ middleware: 'guest' })

export default {
  name: 'RegisterPage',
  setup () {
    useHead({ title: 'Rejestracja' })
  },
  data () {
    return {
      form: false,
      login: '',
      email: '',
      password: '',
      passwordRepeat: '',
      showPassword: false,
      loading: false,
      error: ''
    }
  },
  watch: {
    // re-check "repeat password" when the first password changes
    password () {
      if (this.passwordRepeat) {
        this.$nextTick(() => this.$refs.form.validate())
      }
    }
  },
  methods: {
    async onSubmit () {
      const { valid } = await this.$refs.form.validate()
      if (!valid) { return }
      this.loading = true
      this.error = ''
      try {
        const user = await this.$api.auth.register({ login: this.login, email: this.email, password: this.password })
        setSession(user)
        this.$router.push({ name: 'main' })
      } catch (e) {
        this.error = errorMessage(e, 'Nie udało się połączyć z serwerem')
      } finally {
        this.loading = false
      }
    },
    required (v) {
      return !!v || 'Pole wymagane'
    },
    loginRule (v) {
      return LOGIN_PATTERN.test(v || '') || 'Login: 3–30 znaków (litery, cyfry, _ . -)'
    },
    emailRule (v) {
      return !v || EMAIL_PATTERN.test(v) || 'Nieprawidłowy adres e-mail'
    },
    passwordRule (v) {
      return (v || '').length >= MIN_PASSWORD_LENGTH || `Co najmniej ${MIN_PASSWORD_LENGTH} znaków`
    }
  }
}
</script>
