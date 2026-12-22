<template>
  <v-container class="rescue-card" fluid>
    <v-progress-linear v-if="loading" indeterminate />

    <v-alert v-else-if="error" type="warning" class="mt-4">
      Nie znaleziono karty. Link może być nieprawidłowy.
    </v-alert>

    <template v-else-if="card">
      <v-card :class="{ 'missing-header': isMissing }" class="overflow-hidden">
        <div class="header pa-4 d-flex align-center" :class="isMissing ? 'bg-error text-white' : 'bg-primary text-white'">
          <v-icon v-if="isMissing" color="white" class="mr-2">
            {{ $icons.mdiAlertDecagram }}
          </v-icon>
          <span class="text-h6">
            {{ isMissing ? 'ZAGINĄŁ / ZAGINĘŁA' : 'Karta zwierzaka' }}
          </span>
        </div>

        <v-card-text class="pt-4">
          <div class="d-flex align-center mb-4">
            <div class="pet-thumb rounded-lg mr-4 overflow-hidden shrink">
              <PetPhoto :src="card.imageUrl" :kind="card.petkind" height="96" :icon-size="40" />
            </div>
            <div>
              <div class="text-h5 font-weight-bold">
                {{ card.petname }}
              </div>
              <div class="text-subtitle-1 text-medium-emphasis">
                {{ [card.petkind, card.petbreed].filter(Boolean).join(' · ') }}
              </div>
              <div class="text-body-2 text-medium-emphasis">
                {{ facts }}
              </div>
            </div>
          </div>

          <template v-if="isMissing">
            <v-divider class="my-3" />
            <h3 class="text-subtitle-1 font-weight-bold mb-1">
              Ważne informacje medyczne
            </h3>
            <p v-if="card.allergies" class="mb-1">
              <strong>Alergie:</strong> {{ card.allergies }}
            </p>
            <div v-if="card.medications && card.medications.length" class="mb-1">
              <strong>Leki:</strong>
              <ul class="mb-0">
                <li v-for="(m, i) in card.medications" :key="i">
                  {{ m.name }} <span v-if="m.dose">({{ m.dose }})</span>
                </li>
              </ul>
            </div>
            <p v-if="card.chip" class="mb-0">
              <strong>Numer chipa:</strong> {{ card.chip }}
            </p>
          </template>

          <v-divider class="my-3" />

          <v-btn
            v-if="card.contactPhone"
            block
            color="success"
            size="large"
            class="mb-2"
            :href="`tel:${card.contactPhone}`"
          >
            <v-icon start>
              {{ $icons.mdiPhone }}
            </v-icon>
            Zadzwoń do opiekuna
          </v-btn>

          <v-btn
            v-if="isMissing"
            block
            color="primary"
            variant="outlined"
            size="large"
            class="mb-2"
            :loading="sharingLocation"
            @click="shareLocation"
          >
            <v-icon start>
              {{ $icons.mdiMapMarker }}
            </v-icon>
            Udostępnij moją lokalizację
          </v-btn>

          <template v-if="isMissing && card.vet">
            <v-divider class="my-3" />
            <h3 class="text-subtitle-1 font-weight-bold mb-1">
              Weterynarz prowadzący
            </h3>
            <p class="mb-1">
              {{ card.vet.name }}<br v-if="card.vet.address">
              <span v-if="card.vet.address" class="text-medium-emphasis">{{ card.vet.address }}</span>
            </p>
            <v-btn v-if="card.vet.phone" variant="text" color="primary" :href="`tel:${card.vet.phone}`">
              <v-icon start size="small">
                {{ $icons.mdiStethoscope }}
              </v-icon>
              Zadzwoń do lecznicy
            </v-btn>
          </template>
        </v-card-text>

        <v-card-text class="text-caption text-medium-emphasis py-2">
          Karta wygenerowana w aplikacji Petwatcher.
        </v-card-text>
      </v-card>
    </template>
  </v-container>
</template>

<script>
import { ref } from 'vue'
import { formatAge } from '~/utils/date'

export default {
  name: 'RescueCardPage',
  setup () {
    const pageTitle = ref('Karta ratunkowa')
    useHead({ title: () => pageTitle.value })
    return { pageTitle }
  },
  data () {
    return {
      card: null,
      loading: true,
      error: false,
      sharingLocation: false
    }
  },
  computed: {
    isMissing () {
      return this.card && this.card.status === 'missing'
    },
    facts () {
      const parts = []
      if (this.card.birthdate) {
        const age = formatAge(this.card.birthdate)
        if (age) { parts.push(age) }
      }
      if (this.card.sex) {
        parts.push(this.card.sex === 'male' ? 'samiec' : 'samica')
      }
      if (this.card.weight) {
        parts.push(`${String(this.card.weight).replace('.', ',')} kg`)
      }
      return parts.join(' · ')
    }
  },
  async created () {
    try {
      this.card = await this.$api.rescueCard.get(this.$route.params.shareToken)
      this.pageTitle = `Karta ratunkowa – ${this.card.petname}`
    } catch (e) {
      this.error = true
    } finally {
      this.loading = false
    }
  },
  methods: {
    shareLocation () {
      if (!navigator.geolocation) {
        this.$notify.error('Ta przeglądarka nie obsługuje lokalizacji')
        return
      }
      this.sharingLocation = true
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          this.sharingLocation = false
          const { latitude, longitude } = pos.coords
          const mapsUrl = `https://maps.google.com/?q=${latitude},${longitude}`
          const text = encodeURIComponent(`Znalazłem/am ${this.card.petname}, tu jest: ${mapsUrl}`)
          if (this.card.contactPhone) {
            window.location.href = `sms:${this.card.contactPhone}?body=${text}`
          } else {
            window.open(mapsUrl, '_blank')
          }
        },
        () => {
          this.sharingLocation = false
          this.$notify.error('Nie udało się pobrać lokalizacji')
        }
      )
    }
  }
}
</script>

<style scoped>
.rescue-card {
  max-width: 480px;
  margin: 0 auto;
}

.pet-thumb {
  width: 96px;
  min-width: 96px;
  height: 96px;
}
</style>
