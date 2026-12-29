<template>
  <div>
    <h1 class="text-h4 mb-4">
      Napisz do nas
    </h1>

    <v-card max-width="640">
      <v-card-text>
        <template v-if="sent">
          <v-alert type="success" density="compact">
            Wiadomość wysłana - odpowiemy najszybciej, jak to możliwe.
          </v-alert>
        </template>
        <v-form v-else v-model="form" @submit.prevent="onSubmit">
          <p class="mb-4">
            Masz pytanie, uwagę albo znalazłeś/aś błąd? Napisz, a odpowiemy na adres e-mail przypisany do Twojego konta.
          </p>
          <v-textarea
            v-model="message"
            :readonly="loading"
            :rules="[required]"
            label="Wiadomość"
            rows="6"
            counter="2000"
            :maxlength="2000"
          />
          <v-alert v-if="error" type="error" density="compact" class="mb-4">
            {{ error }}
          </v-alert>
          <v-btn
            :disabled="!form"
            :loading="loading"
            color="primary"
            type="submit"
            size="large"
          >
            Wyślij
          </v-btn>
        </v-form>
      </v-card-text>
    </v-card>
  </div>
</template>

<script>
import { errorMessage } from '~/utils/errorMessage'

definePageMeta({ layout: 'newlayout', middleware: 'auth' })

export default {
  name: 'ContactPage',
  setup () {
    useHead({ title: 'Napisz do nas' })
  },
  data () {
    return {
      form: false,
      message: '',
      loading: false,
      error: '',
      sent: false
    }
  },
  methods: {
    async onSubmit () {
      if (!this.form) { return }
      this.loading = true
      this.error = ''
      try {
        await this.$api.contact.send(this.message)
        this.sent = true
      } catch (e) {
        this.error = errorMessage(e, 'Nie udało się wysłać wiadomości')
      } finally {
        this.loading = false
      }
    },
    required (v) {
      return !!(v && v.trim()) || 'Pole wymagane'
    }
  }
}
</script>
