<template>
  <v-card>
    <v-card-title class="d-flex align-center">
      Karta ratunkowa
      <v-spacer />
      <v-btn icon size="small" color="grey" class="mr-n1" @click="$emit('close')">
        <v-icon>{{ $icons.mdiClose }}</v-icon>
      </v-btn>
    </v-card-title>
    <v-card-text>
      <p class="text-body-2">
        Publiczna strona (bez logowania) do zeskanowania z kodu QR na obroży. Widzi ją każdy,
        kto znajdzie {{ petName }} - pokazuje tylko podstawowe dane, chyba że włączysz tryb "Zgubiony".
      </p>

      <v-switch
        :model-value="status === 'missing'"
        :loading="savingStatus"
        color="error"
        label="Zwierzak zaginął - pokaż leki, alergie i numer chipa"
        hide-details
        class="mb-4"
        @update:model-value="toggleStatus"
      />

      <v-text-field
        :model-value="shareUrl"
        label="Link do karty"
        readonly
        variant="outlined"
        density="compact"
        :append-inner-icon="$icons.mdiContentCopy"
        @click:append-inner="copyLink"
      />

      <div class="d-flex flex-column align-center my-4">
        <img v-if="qrDataUrl" :src="qrDataUrl" alt="Kod QR" width="200" height="200">
      </div>

      <v-alert v-if="copied" type="success" density="compact" variant="text">
        Link skopiowany
      </v-alert>
    </v-card-text>
    <v-card-actions class="flex-wrap action-row">
      <v-btn variant="text" :href="shareUrl" target="_blank">
        Podgląd karty
      </v-btn>
      <v-btn variant="text" :to="`/pet/${shareToken}/tag`" target="_blank">
        <v-icon start size="small">
          {{ $icons.mdiPrinter }}
        </v-icon>
        Drukuj zawieszkę
      </v-btn>
    </v-card-actions>
  </v-card>
</template>

<script>
import QRCode from 'qrcode'

export default {
  name: 'RescueCardDialog',
  props: {
    petId: {
      type: String,
      required: true
    },
    petName: {
      type: String,
      default: ''
    },
    shareToken: {
      type: String,
      required: true
    },
    status: {
      type: String,
      default: 'normal'
    }
  },
  emits: ['close', 'status-changed'],
  data () {
    return {
      qrDataUrl: '',
      savingStatus: false,
      copied: false
    }
  },
  computed: {
    shareUrl () {
      if (typeof window === 'undefined') { return '' }
      return `${window.location.origin}/pet/${this.shareToken}`
    }
  },
  created () {
    this.generateQr()
  },
  methods: {
    async generateQr () {
      try {
        this.qrDataUrl = await QRCode.toDataURL(this.shareUrl, { width: 200, margin: 1 })
      } catch (e) {
        this.qrDataUrl = ''
      }
    },
    async toggleStatus (missing) {
      this.savingStatus = true
      try {
        const status = missing ? 'missing' : 'normal'
        await this.$api.pets.setStatus(this.petId, status)
        this.$emit('status-changed', status)
        this.$notify.success(missing ? 'Tryb "Zgubiony" włączony' : 'Tryb "Zgubiony" wyłączony')
      } catch (e) {
        this.$notify.error('Nie udało się zmienić statusu')
      } finally {
        this.savingStatus = false
      }
    },
    async copyLink () {
      try {
        await navigator.clipboard.writeText(this.shareUrl)
        this.copied = true
        setTimeout(() => { this.copied = false }, 2000)
      } catch (e) {
        // clipboard API unavailable (e.g. no HTTPS) - the text field still shows the link to copy by hand
      }
    }
  }
}
</script>

<style scoped>
/* on narrow screens the action buttons wrap onto a second line instead of
   overflowing the dialog and getting clipped */
.action-row {
  row-gap: 4px;
  column-gap: 8px;

  /* Vuetify's own ".v-card__actions > .v-btn.v-btn + .v-btn { margin-left: 8px }"
     is meant for a single row - it also hits the first button of a wrapped
     line, pushing it in from the left edge instead of lining it up with the
     row above. The gap above already spaces the buttons; !important is
     needed because that selector's doubled ".v-btn.v-btn" outweighs ours
     otherwise. */
  :deep(.v-btn + .v-btn) {
    margin-left: 0 !important;
  }
}
</style>
