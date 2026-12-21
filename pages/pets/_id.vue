<template>
  <div>
    <v-btn text class="mb-4 px-0" to="/main">
      <v-icon left>
        {{ $icons.mdiArrowLeft }}
      </v-icon>
      Wróć do listy
    </v-btn>

    <v-progress-linear v-if="loading" indeterminate />
    <v-alert v-else-if="!pet" type="warning">
      Nie znaleziono zwierzaka.
    </v-alert>

    <template v-else>
      <v-card class="mb-4 overflow-hidden">
        <v-row no-gutters>
          <v-col cols="12" sm="4" md="3">
            <PetPhoto
              :src="imageUrl"
              :kind="pet.petkind"
              :color="color"
              height="100%"
              min-height="200"
              :icon-size="64"
            />
          </v-col>
          <v-col cols="12" sm="8" md="9" class="d-flex flex-column">
            <v-card-title class="text-h4">
              {{ pet.petname }}
            </v-card-title>
            <v-card-subtitle class="text-subtitle-1 pb-2">
              {{ [pet.petkind, pet.petbreed].filter(Boolean).join(' · ') || '&nbsp;' }}
            </v-card-subtitle>
            <v-card-text class="pb-0">
              <div v-if="facts.length" class="facts mb-2">
                <div v-for="fact in facts" :key="fact.label" class="fact">
                  <div class="text-caption text--secondary">
                    {{ fact.label }}
                  </div>
                  <div class="text-body-1 font-weight-bold">
                    {{ fact.value }}
                  </div>
                </div>
              </div>
              <v-alert v-if="pet.allergies" type="warning" dense text class="mb-0">
                <strong>Alergie:</strong> {{ pet.allergies }}
              </v-alert>
            </v-card-text>
            <v-spacer />
            <v-card-actions class="px-4 pb-3 flex-wrap action-row">
              <v-btn color="primary" depressed @click="editDialog = true">
                <v-icon left>
                  {{ $icons.mdiPencil }}
                </v-icon>
                Edytuj
              </v-btn>
              <v-btn color="primary" text :to="`/health-card/${petId}`">
                <v-icon left>
                  {{ $icons.mdiFileDocumentOutline }}
                </v-icon>
                Karta zdrowia
              </v-btn>
              <v-btn color="primary" text @click="rescueDialog = true">
                <v-icon left>
                  {{ $icons.mdiQrcode }}
                </v-icon>
                Karta ratunkowa
              </v-btn>
            </v-card-actions>
          </v-col>
        </v-row>
      </v-card>

      <!-- phone: tiles instead of a scrollable tab bar -->
      <v-row dense class="d-flex d-sm-none mb-4 pet-tiles">
        <v-col v-for="(t, i) in tabs" :key="t.id" cols="3">
          <v-btn
            :color="tab === i ? 'primary' : 'grey lighten-4'"
            depressed
            block
            class="pet-tile-btn"
            @click="tab = i"
          >
            <v-icon :color="tab === i ? 'white' : 'primary'">
              {{ t.icon }}
            </v-icon>
            <span class="text-caption">{{ t.text }}</span>
          </v-btn>
        </v-col>
      </v-row>

      <v-tabs v-model="tab" show-arrows background-color="transparent" class="mb-4 pet-tabs d-none d-sm-flex">
        <v-tab v-for="t in tabs" :key="t.id">
          <v-icon left small>
            {{ t.icon }}
          </v-icon>
          {{ t.text }}
        </v-tab>
      </v-tabs>

      <v-tabs-items v-model="tab" class="transparent">
        <!-- Przegląd -->
        <v-tab-item>
          <v-row>
            <v-col cols="12" md="7">
              <v-card class="mb-6">
                <v-card-title>
                  <v-icon left color="primary">
                    {{ $icons[speciesIcon(pet.petkind)] }}
                  </v-icon>
                  O zwierzaku
                </v-card-title>
                <v-card-text>
                  <div class="text-body-1 pre-line" v-text="pet.petinfo || 'Brak dodatkowych informacji – dopisz coś w „Edytuj”.'" />
                </v-card-text>
              </v-card>
              <UpcomingEvents ref="upcoming" :pet-id="petId" :days="60" />
            </v-col>
            <v-col cols="12" md="5">
              <div v-show="hasDosesToday">
                <TodayDoses :pet-id="petId" @loaded="count => hasDosesToday = count > 0" />
              </div>
              <v-card class="mb-6">
                <v-card-title>
                  <v-icon left color="primary">
                    {{ $icons.mdiScaleBathroom }}
                  </v-icon>
                  Waga
                  <v-spacer />
                  <v-btn text small color="primary" @click="openTab('zdrowie')">
                    Historia
                  </v-btn>
                </v-card-title>
                <v-card-text>
                  <span v-if="pet.weight" class="text-h4">{{ String(pet.weight).replace('.', ',') }} kg</span>
                  <span v-else>Brak pomiarów.</span>
                </v-card-text>
              </v-card>
              <v-card class="mb-6">
                <v-card-title>
                  <v-icon left color="primary">
                    {{ $icons.mdiNoteTextOutline }}
                  </v-icon>
                  Ostatnie notatki
                  <v-spacer />
                  <v-btn text small color="primary" @click="openTab('notatki')">
                    Wszystkie
                  </v-btn>
                </v-card-title>
                <v-card-text>
                  <p v-if="!recentNotes.length" class="mb-0">
                    Brak notatek.
                  </p>
                  <div v-for="n in recentNotes" :key="n._id" class="mb-3">
                    <div class="text-caption text--secondary">
                      {{ noteTypeLabel(n.note.type) }}<span v-if="n.note.createdAt"> · {{ new Date(n.note.createdAt).toLocaleDateString('pl-PL') }}</span>
                    </div>
                    <div class="text-body-2 pre-line note-preview" v-text="n.note.content" />
                  </div>
                </v-card-text>
              </v-card>
            </v-col>
          </v-row>
        </v-tab-item>

        <!-- Zdrowie: two independent columns, so a tall card on one side leaves no gap on the other -->
        <v-tab-item>
          <v-row>
            <v-col cols="12" md="7">
              <TreatmentsCard :pet-id="petId" :pet-kind="pet.petkind || ''" @changed="eventsChanged" />
              <MedicationsCard :pet-id="petId" />
            </v-col>
            <v-col cols="12" md="5">
              <WeightCard :pet-id="petId" @changed="fetchPet" />
            </v-col>
          </v-row>
        </v-tab-item>

        <v-tab-item>
          <PetNotes :pet-id="petId" @loaded="list => notes = list" />
        </v-tab-item>

        <v-tab-item>
          <PhotoGallery :pet-id="petId" @profile-changed="fetchPet" />
        </v-tab-item>

        <!-- the map (and its refreshing) only while this tab is open -->
        <v-tab-item>
          <template v-if="currentTab === 'lokalizacja'">
            <PetTrackingCard v-if="pet.gpsDeviceId" :key="pet.gpsDeviceId" :pet-id="petId" :pet-name="pet.petname" />
            <v-card v-else class="pa-8 text-center">
              <v-icon size="56" color="primary" class="mb-2">
                {{ $icons.mdiCrosshairsGps }}
              </v-icon>
              <p class="text-body-1 mb-4">
                {{ pet.petname }} nie ma jeszcze lokalizatora GPS.<br>
                Dodaj numer IMEI obroży w edycji zwierzaka, a pozycja pojawi się tutaj i na mapie.
              </p>
              <v-btn color="primary" depressed @click="editDialog = true">
                Dodaj lokalizator
              </v-btn>
            </v-card>
          </template>
        </v-tab-item>

        <v-tab-item>
          <EventsCalendar ref="calendar" :pet-id="petId" @changed="eventsChanged" />
        </v-tab-item>

        <v-tab-item>
          <ContactsManager :pet-id="petId" />
        </v-tab-item>
      </v-tabs-items>
    </template>

    <v-dialog v-model="editDialog" max-width="500" @input="formError = ''">
      <PetForm
        v-if="editDialog"
        :pet="pet"
        :image-url="imageUrl"
        :saving="savingPet"
        :error="formError"
        @save="updatePet"
        @cancel="editDialog = false; formError = ''"
      />
    </v-dialog>

    <v-dialog v-model="rescueDialog" max-width="420">
      <RescueCardDialog
        v-if="rescueDialog && pet"
        :pet-id="petId"
        :pet-name="pet.petname"
        :share-token="pet.shareToken"
        :status="pet.status"
        @status-changed="pet.status = $event"
        @close="rescueDialog = false"
      />
    </v-dialog>
  </div>
</template>

<script>
import { formatAge, formatDate } from '~/utils/date'
import { NOTE_TYPES } from '~/utils/notes'
import { petColor } from '~/utils/petColors'
import { speciesIcon } from '~/utils/species'

export default {
  name: 'PetPage',
  layout: 'newlayout',
  middleware: 'auth',
  data () {
    return {
      petId: this.$route.params.id,
      pet: null,
      imageUrl: null,
      color: undefined,
      notes: [],
      hasDosesToday: false,
      loading: true,
      editDialog: false,
      rescueDialog: false,
      savingPet: false,
      formError: ''
    }
  },
  head () {
    return { title: this.pet ? this.pet.petname : 'Zwierzak' }
  },
  computed: {
    tabs () {
      return [
        { id: 'przeglad', text: 'Przegląd', icon: this.$icons.mdiViewDashboard },
        { id: 'zdrowie', text: 'Zdrowie', icon: this.$icons.mdiHeartPulse },
        { id: 'notatki', text: 'Notatki', icon: this.$icons.mdiNoteTextOutline },
        { id: 'galeria', text: 'Galeria', icon: this.$icons.mdiImageMultiple },
        { id: 'lokalizacja', text: 'Lokalizacja', icon: this.$icons.mdiMapMarker },
        { id: 'kalendarz', text: 'Kalendarz', icon: this.$icons.mdiCalendar },
        { id: 'kontakty', text: 'Kontakty', icon: this.$icons.mdiPhone }
      ]
    },
    // the open tab lives in the URL (?tab=zdrowie), so reload / back keeps it
    tab: {
      get () {
        return Math.max(0, this.tabs.findIndex(t => t.id === this.$route.query.tab))
      },
      set (index) {
        const id = this.tabs[index] ? this.tabs[index].id : 'przeglad'
        if (id !== this.currentTab) {
          this.$router.replace({ query: { ...this.$route.query, tab: id === 'przeglad' ? undefined : id } })
        }
      }
    },
    currentTab () {
      return this.tabs[this.tab].id
    },
    // profile fields that are filled in, ready to display
    facts () {
      const p = this.pet
      const facts = []
      if (p.birthdate) {
        facts.push({ label: 'Wiek', value: formatAge(p.birthdate) || '—' })
        facts.push({ label: 'Data urodzenia', value: formatDate(p.birthdate) })
      }
      if (p.sex) {
        facts.push({ label: 'Płeć', value: p.sex === 'male' ? 'Samiec' : 'Samica' })
      }
      if (p.weight) {
        facts.push({ label: 'Waga', value: `${String(p.weight).replace('.', ',')} kg` })
      }
      if (p.chip) {
        facts.push({ label: 'Chip', value: p.chip })
      }
      if (p.neutered !== undefined) {
        facts.push({ label: 'Kastracja', value: p.neutered ? 'Tak' : 'Nie' })
      }
      return facts
    },
    recentNotes () {
      return this.notes.slice(0, 3) // the API returns the newest first
    }
  },
  created () {
    this.loadPet()
  },
  methods: {
    speciesIcon,
    noteTypeLabel (type) {
      return (NOTE_TYPES.find(t => t.value === type) || {}).label || ''
    },
    openTab (id) {
      this.tab = this.tabs.findIndex(t => t.id === id)
    },
    async loadPet () {
      try {
        // API returns 404 for pets of other users
        await this.fetchPet()
        const [notes, pets] = await Promise.all([this.$api.notes.list(this.petId), this.$api.pets.list()])
        this.notes = notes
        this.color = petColor(pets, this.petId) // same colour as on the dashboard
      } catch (e) {
        if (!this.pet) {
          this.pet = null
        }
      } finally {
        this.loading = false
      }
    },
    async fetchPet () {
      const doc = await this.$api.pets.get(this.petId)
      this.pet = doc.pet
      this.imageUrl = doc.imageUrl
    },
    // treatments add reminders to the calendar - refresh the views that show them
    eventsChanged () {
      if (this.$refs.calendar) {
        this.$refs.calendar.getEventsList()
      }
      if (this.$refs.upcoming) {
        this.$refs.upcoming.refresh()
      }
    },
    async updatePet (pet, image) {
      this.savingPet = true
      this.formError = ''
      try {
        await this.$api.pets.update(this.petId, pet, image)
        await this.fetchPet() // new imageUrl when the photo changed
        this.editDialog = false
        this.$notify.success('Zapisano zmiany')
      } catch (e) {
        this.formError = (e.response && e.response.data && e.response.data.error) || 'Nie udało się zapisać zmian'
      } finally {
        this.savingPet = false
      }
    }
  }
}
</script>

<style lang="scss" scoped>
.pre-line {
  white-space: pre-line;
}

// on narrow screens the three buttons wrap onto a second line instead of
// overflowing the card and getting clipped
.action-row {
  row-gap: 4px;
  column-gap: 8px;

  // Vuetify's own ".v-card__actions > .v-btn.v-btn + .v-btn { margin-left: 8px }"
  // is meant for a single row - it also hits the first button of a wrapped
  // line, pushing it in from the left edge instead of lining it up with the
  // row above. The gap above already spaces the buttons; !important is needed
  // because that selector's doubled ".v-btn.v-btn" outweighs ours otherwise.
  ::v-deep .v-btn + .v-btn {
    margin-left: 0 !important;
  }
}

.facts {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 28px;
}

.note-preview {
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.pet-tabs ::v-deep .v-tab {
  text-transform: none;
  font-weight: 700;
  letter-spacing: 0;
}

.pet-tile-btn {
  height: 60px !important;
  min-width: 0;
  padding: 4px !important;
}

.pet-tile-btn ::v-deep .v-btn__content {
  flex-direction: column;
  text-transform: none;
  font-weight: 700;
  letter-spacing: 0;
  line-height: 1.15;
  white-space: normal;
}

.pet-tile-btn .text-caption {
  margin-top: 2px;
}
</style>
