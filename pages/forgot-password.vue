<template>
  <v-row justify="center">
    <v-col cols="12" sm="8" md="5">
      <div class="text-center mb-6">
        <h1 class="text-h4 mt-4">
          Reset hasła
        </h1>
      </div>
      <v-card>
        <v-card-text>
          <template v-if="sent">
            <v-alert type="success" dense>
              {{ sent }}
            </v-alert>
          </template>
          <v-form v-else v-model="form" @submit.prevent="onSubmit">
            <p>Podaj login lub e-mail użyty przy rejestracji - wyślemy link do zresetowania hasła.</p>
            <v-text-field
              v-model="login"
              :readonly="loading"
              :rules="[required]"
              label="Login lub e-mail"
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
              Wyślij link
            </v-btn>
          </v-form>
        </v-card-text>
      </v-card>
      <p class="text-center mt-4">
        <NuxtLink to="/">
          Wróć do logowania
        </NuxtLink>
      </p>
    </v-col>
  </v-row>
</template>

<script>
export default {
  name: 'ForgotPasswordPage',
  middleware: 'guest',
  data () {
    return {
      form: false,
      login: '',
      loading: false,
      error: '',
      sent: ''
    }
  },
  head: {
    title: 'Reset hasła'
  },
  methods: {
    async onSubmit () {
      if (!this.form) { return }
      this.loading = true
      this.error = ''
      try {
        const res = await this.$api.auth.forgotPassword(this.login)
        this.sent = res.message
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
