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
            <v-icon left>
              {{ $icons.mdiPlus }}
            </v-icon>
            Dodaj zwierzaka
          </v-btn>
        </div>

        <v-alert v-if="error" type="error" dense dismissible>
          {{ error }}
        </v-alert>
        <v-progress-linear v-if="loading" indeterminate />
        <p v-else-if="!pets.length">
          Nie masz jeszcze żadnych zwierzaków – dodaj pierwszego!
        </p>

        <v-row>
          <v-col v-for="animal in pets" :key="animal._id" cols="12" sm="6">
            <v-card :to="`/pets/${animal._id}`" class="fill-height">
              <PetPhoto :src="animal.imageUrl" height="260" />
              <v-card-title>{{ animal.pet.petname }}</v-card-title>
              <v-card-subtitle>
                {{ [animal.pet.petkind, animal.pet.petbreed, formatAge(animal.pet.birthdate)].filter(Boolean).join(' · ') || '&nbsp;' }}
              </v-card-subtitle>
              <v-card-actions>
                <v-btn text color="primary" :to="`/pets/${animal._id}`">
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

    <v-dialog v-model="petDialog" max-width="500" @input="formError = ''">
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
import { formatAge } from '~/utils/date'

export default {
  name: 'MainPage',
  layout: 'newlayout',
  middleware: 'auth',
  data () {
    return {
      session: getSession() || {},
      pets: [],
      loading: true,
      saving: false,
      petDialog: false,
      hasDosesToday: false,
      formError: '',
      error: ''
    }
  },
  head: {
    title: 'Twoje zwierzaki'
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
    async getPetsList () {
      try {
        this.pets = await this.$api.pets.list()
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
        this.formError = (e.response && e.response.data && e.response.data.error) || 'Nie udało się dodać zwierzaka'
      } finally {
        this.saving = false
      }
    },
    async deletePet (animal) {
      if (!window.confirm(`Usunąć ${animal.pet.petname} razem z notatkami?`)) {
        return
      }
      try {
        await this.$api.pets.remove(animal._id)
        await this.getPetsList()
        this.$refs.upcoming.refresh() // the pet's events are gone too
      } catch (e) {
        this.error = 'Nie udało się usunąć zwierzaka'
      }
    }
  }
}
</script>
