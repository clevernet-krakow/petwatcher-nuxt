<template>
  <v-row justify="center">
    <v-col cols="12" sm="8" md="5">
      <div class="text-center mb-6">
        <h1 class="text-h4 mt-4">
          Ustaw nowe hasło
        </h1>
      </div>
      <v-card>
        <v-card-text>
          <v-alert v-if="!token" type="error" density="compact">
            Brak tokenu resetu hasła - użyj linku z maila
          </v-alert>
          <template v-else-if="done">
            <v-alert type="success" density="compact">
              {{ done }}
            </v-alert>
            <v-btn color="success" block size="large" to="/">
              Przejdź do logowania
            </v-btn>
          </template>
          <v-form v-else v-model="form" @submit.prevent="onSubmit">
            <v-text-field
              v-model="password"
              :readonly="loading"
              :rules="[required]"
              :type="showPassword ? 'text' : 'password'"
              :append-inner-icon="showPassword ? $icons.mdiEyeOff : $icons.mdiEye"
              label="Nowe hasło"
              autocomplete="new-password"
              @click:append-inner="showPassword = !showPassword"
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
              Zmień hasło
            </v-btn>
          </v-form>
        </v-card-text>
      </v-card>
    </v-col>
  </v-row>
</template>

<script>
import { errorMessage } from '~/utils/errorMessage'

definePageMeta({ middleware: 'guest' })

export default {
  name: 'ResetPasswordPage',
  setup () {
    useHead({ title: 'Ustaw nowe hasło' })
  },
  data () {
    return {
      form: false,
      password: '',
      showPassword: false,
      loading: false,
      error: '',
      done: ''
    }
  },
  computed: {
    token () {
      return this.$route.query.token || ''
    }
  },
  methods: {
    async onSubmit () {
      if (!this.form || !this.token) { return }
      this.loading = true
      this.error = ''
      try {
        const res = await this.$api.auth.resetPassword(this.token, this.password)
        this.done = res.message
      } catch (e) {
        this.error = errorMessage(e, 'Nie udało się połączyć z serwerem')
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
