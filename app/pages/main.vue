<template>
  <div>
    <h1 class="text-h4 mb-4 d-flex align-center">
      <UserAvatar :avatar="user.avatar" :login="user.login" :size="48" class="mr-3" />
      Cześć, {{ user.login }}!
    </h1>

    <v-row>
      <v-col cols="12" :md="hasDosesToday ? 6 : 12" class="pb-0">
        <UpcomingEvents ref="upcoming" :pets="pets" />
      </v-col>
      <!-- shown only when some medication has doses today -->
      <v-col v-show="hasDosesToday" cols="12" md="6" class="pb-0">
        <TodayDoses :pets="pets" @loaded="count => hasDosesToday = count > 0" />
      </v-col>
    </v-row>

    <v-row>
      <v-col cols="12" md="7">
        <div class="d-flex align-center mb-3">
          <h2 class="text-h5">
            Twoje zwierzaki
          </h2>
          <v-spacer />
          <v-btn color="primary" @click="petDialog = true">
            <v-icon start>
              {{ $icons.mdiPlus }}
            </v-icon>
            Dodaj zwierzaka
          </v-btn>
        </div>

        <v-alert v-if="error" type="error" density="compact" closable>
          {{ error }}
        </v-alert>
        <v-progress-linear v-if="loading" indeterminate />
        <p v-else-if="!pets.length">
          Nie masz jeszcze żadnych zwierzaków – dodaj pierwszego!
        </p>

        <v-row>
          <v-col v-for="animal in pets" :key="animal._id" cols="12" sm="6">
            <v-card :to="`/pets/${animal._id}`" class="fill-height d-flex flex-column pet-card">
              <PetPhoto :src="animal.imageUrl" :kind="animal.pet.petkind" :color="colorOf(animal)" height="220" />
              <div class="pet-stripe" :style="{ background: colorOf(animal) }" />
              <v-card-title>
                {{ animal.pet.petname }}
              </v-card-title>
              <v-card-subtitle class="pb-2">
                {{ [animal.pet.petkind, animal.pet.petbreed, formatAge(animal.pet.birthdate)].filter(Boolean).join(' · ') || '&nbsp;' }}
              </v-card-subtitle>
              <v-card-text class="pb-0 status-row">
                <v-chip
                  v-for="badge in badgesOf(animal)"
                  :key="badge.text"
                  size="small"
                  :color="badge.color"
                  class="mr-1 mb-1 text-white"
                >
                  <v-icon start size="small">
                    {{ badge.icon }}
                  </v-icon>
                  {{ badge.text }}
                </v-chip>
              </v-card-text>
              <v-spacer />
              <v-card-actions>
                <v-btn variant="text" color="primary" :to="`/pets/${animal._id}`">
                  Szczegóły
                </v-btn>
                <v-spacer />
                <v-btn icon title="Usuń zwierzaka" @click.prevent.stop="deletePet(animal)">
                  <v-icon>{{ $icons.mdiDelete }}</v-icon>
                </v-btn>
              </v-card-actions>
            </v-card>
          </v-col>
        </v-row>
      </v-col>

      <v-col cols="12" md="5">
        <EventsCalendar :pets="pets" @changed="$refs.upcoming.refresh()" />
      </v-col>
    </v-row>

    <v-dialog v-model="petDialog" max-width="500" @update:model-value="formError = ''">
      <PetForm
        v-if="petDialog"
        :saving="saving"
        :error="formError"
        @save="addPet"
        @cancel="petDialog = false; formError = ''"
      />
    </v-dialog>
  </div>
</template>

<script>
import { getSession, sessionState } from '~/utils/session'
import { formatAge, toIsoDate } from '~/utils/date'
import { petColor } from '~/utils/petColors'
import { withStatus } from '~/utils/treatments'
import { errorMessage } from '~/utils/errorMessage'

definePageMeta({ layout: 'newlayout', middleware: 'auth' })

export default {
  name: 'MainPage',
  setup () {
    useHead({ title: 'Twoje zwierzaki' })
  },
  data () {
    return {
      session: getSession() || {},
      pets: [],
      loading: true,
      saving: false,
      petDialog: false,
      hasDosesToday: false,
      formError: '',
      error: '',
      // per-pet status for the card badges (each part loads on its own; missing = no badge)
      overdue: {}, // petid -> number of overdue treatments
      dosesLeft: {}, // petid -> doses still to give today
      gps: {} // petid -> online / offline / unknown
    }
  },
  computed: {
    user () {
      return sessionState.user || {}
    }
  },
  created () {
    this.getPetsList()
  },
  methods: {
    formatAge,
    colorOf (animal) {
      return petColor(this.pets, animal._id)
    },
    badgesOf (animal) {
      const id = animal._id
      const badges = []
      if (this.overdue[id]) {
        badges.push({ text: this.overdue[id] === 1 ? 'Zaległy zabieg' : `Zaległe zabiegi: ${this.overdue[id]}`, color: 'error', icon: this.$icons.mdiNeedle })
      }
      if (this.dosesLeft[id]) {
        badges.push({ text: `Leki dziś: ${this.dosesLeft[id]}`, color: 'warning', icon: this.$icons.mdiPill })
      }
      if (animal.pet.gpsDeviceId && this.gps[id]) {
        const online = this.gps[id] === 'online'
        badges.push({ text: online ? 'GPS online' : 'GPS offline', color: online ? 'success' : 'grey', icon: this.$icons.mdiCrosshairsGps })
      }
      return badges
    },
    countBy (items, key) {
      return items.reduce((acc, item) => {
        acc[item[key]] = (acc[item[key]] || 0) + 1
        return acc
      }, {})
    },
    loadStatuses () {
      this.$api.treatments.list()
        .then((list) => {
          this.overdue = this.countBy(withStatus(list).filter(t => t.status === 'overdue').map(t => t.treatment), 'petid')
        })
        .catch(() => {})
      this.$api.medications.today(toIsoDate())
        .then((doses) => {
          this.dosesLeft = this.countBy(doses.filter(d => !d.given), 'petid')
        })
        .catch(() => {})
      if (this.pets.some(p => p.pet.gpsDeviceId)) {
        this.$api.tracking.all()
          .then((list) => {
            this.gps = Object.fromEntries(list.map(t => [t.petid, t.status]))
          })
          .catch(() => {}) // Traccar not running - no GPS badge
      }
    },
    async getPetsList () {
      try {
        this.pets = await this.$api.pets.list()
        this.loadStatuses()
      } catch (e) {
        this.error = 'Nie udało się pobrać listy zwierzaków'
      } finally {
        this.loading = false
      }
    },
    async addPet (pet, image) {
      this.saving = true
      this.formError = ''
      try {
        await this.$api.pets.create(pet, image)
        this.petDialog = false
        await this.getPetsList()
      } catch (e) {
        this.formError = errorMessage(e, 'Nie udało się dodać zwierzaka')
      } finally {
        this.saving = false
      }
    },
    async deletePet (animal) {
      const confirmed = await this.$confirm({
        title: `Usunąć ${animal.pet.petname}?`,
        text: 'Razem ze wszystkimi notatkami, szczepieniami, lekami i zdjęciami. Tego nie da się cofnąć.',
        confirmText: 'Usuń',
        danger: true
      })
      if (!confirmed) {
        return
      }
      try {
        await this.$api.pets.remove(animal._id)
        await this.getPetsList()
        this.$refs.upcoming.refresh() // the pet's events are gone too
        this.$notify.success(`Usunięto ${animal.pet.petname}`)
      } catch (e) {
        this.error = 'Nie udało się usunąć zwierzaka'
      }
    }
  }
}
</script>

<style scoped>
.pet-stripe {
  height: 4px;
}

.status-row {
  min-height: 8px;
}
</style>
