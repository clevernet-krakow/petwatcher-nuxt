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
      <v-card class="mb-6">
        <v-row no-gutters>
          <v-col cols="12" sm="4">
            <PetPhoto :src="imageUrl" height="100%" min-height="220" />
          </v-col>
          <v-col cols="12" sm="8">
            <v-card-title class="text-h3">
              {{ pet.petname }}
            </v-card-title>
            <v-card-subtitle class="text-subtitle-1">
              {{ [pet.petkind, pet.petbreed].filter(Boolean).join(' · ') }}
            </v-card-subtitle>
            <v-card-text>
              <v-row v-if="facts.length" dense class="mb-2">
                <v-col v-for="fact in facts" :key="fact.label" cols="6" md="4">
                  <div class="text-caption grey--text">
                    {{ fact.label }}
                  </div>
                  <div class="text-body-1">
                    {{ fact.value }}
                  </div>
                </v-col>
              </v-row>
              <v-alert v-if="pet.allergies" type="warning" dense text class="mb-3">
                <strong>Alergie:</strong> {{ pet.allergies }}
              </v-alert>
              <div class="text-body-1 pre-line">
                {{ pet.petinfo || 'Brak dodatkowych informacji.' }}
              </div>
            </v-card-text>
            <v-card-actions>
              <v-btn color="primary" text @click="editDialog = true">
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
            </v-card-actions>
          </v-col>
        </v-row>
      </v-card>

      <PetTrackingCard v-if="pet.gpsDeviceId" :key="pet.gpsDeviceId" :pet-id="petId" :pet-name="pet.petname" />

      <PhotoGallery :pet-id="petId" @profile-changed="fetchPet" />

      <!-- two independent columns, so a tall card on one side leaves no gap on the other -->
      <v-row>
        <v-col cols="12" md="7">
          <TreatmentsCard :pet-id="petId" :pet-kind="pet.petkind || ''" @changed="$refs.calendar.getEventsList()" />
          <MedicationsCard :pet-id="petId" />

          <h2 class="text-h5 mb-2">
            <v-icon left color="primary">
              {{ $icons.mdiNoteTextOutline }}
            </v-icon>
            Notatki
          </h2>
          <v-alert v-if="error" type="error" dense dismissible>
            {{ error }}
          </v-alert>

          <v-tabs v-model="tab" grow>
            <v-tab v-for="t in noteTypes" :key="t.value">
              {{ t.label }} ({{ notesOfType(t.value).length }})
            </v-tab>
          </v-tabs>

          <v-card flat class="pa-4">
            <v-form @submit.prevent="addNote">
              <v-textarea
                v-model="newNote"
                :label="`Nowa notatka – ${activeType.label.toLowerCase()}`"
                rows="2"
                auto-grow
              />
              <v-btn
                :disabled="!newNote.trim()"
                :loading="savingNote"
                type="submit"
                color="primary"
              >
                Dodaj notatkę
              </v-btn>
            </v-form>

            <v-text-field
              v-model="search"
              class="mt-6"
              label="Szukaj w notatkach"
              :prepend-inner-icon="$icons.mdiMagnify"
              clearable
              dense
            />

            <p v-if="!visibleNotes.length" class="mt-2">
              {{ search ? 'Brak notatek pasujących do wyszukiwania.' : 'Brak notatek w tej kategorii.' }}
            </p>
            <v-list>
              <template v-for="n in visibleNotes">
                <v-list-item v-if="editedNote && editedNote.id === n._id" :key="n._id">
                  <v-list-item-content>
                    <v-form @submit.prevent="saveNote">
                      <v-textarea
                        v-model="editedNote.content"
                        label="Treść notatki"
                        rows="2"
                        auto-grow
                        autofocus
                      />
                      <v-select
                        v-model="editedNote.type"
                        :items="noteTypes"
                        item-text="label"
                        item-value="value"
                        label="Kategoria"
                        dense
                      />
                      <v-btn
                        :disabled="!editedNote.content.trim()"
                        :loading="savingNote"
                        type="submit"
                        color="primary"
                        small
                      >
                        Zapisz
                      </v-btn>
                      <v-btn text small @click="editedNote = null">
                        Anuluj
                      </v-btn>
                    </v-form>
                  </v-list-item-content>
                </v-list-item>
                <v-list-item v-else :key="n._id">
                  <v-list-item-content>
                    <v-list-item-title class="text-wrap pre-line">
                      {{ n.note.content }}
                    </v-list-item-title>
                    <v-list-item-subtitle v-if="n.note.createdAt">
                      {{ new Date(n.note.createdAt).toLocaleString('pl-PL') }}
                      <span v-if="n.note.updatedAt">(edytowano {{ new Date(n.note.updatedAt).toLocaleString('pl-PL') }})</span>
                    </v-list-item-subtitle>
                  </v-list-item-content>
                  <v-list-item-action class="flex-row">
                    <v-btn icon small title="Edytuj notatkę" @click="editNote(n)">
                      <v-icon small>
                        {{ $icons.mdiPencil }}
                      </v-icon>
                    </v-btn>
                    <v-btn icon small title="Usuń notatkę" @click="deleteNote(n._id)">
                      <v-icon small>
                        {{ $icons.mdiDelete }}
                      </v-icon>
                    </v-btn>
                  </v-list-item-action>
                </v-list-item>
              </template>
            </v-list>
          </v-card>
        </v-col>
        <v-col cols="12" md="5">
          <WeightCard :pet-id="petId" @changed="fetchPet" />
          <ContactsManager :pet-id="petId" />
          <EventsCalendar ref="calendar" :pet-id="petId" />
        </v-col>
      </v-row>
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
  </div>
</template>

<script>
import { formatAge, formatDate } from '~/utils/date'

const NOTE_TYPES = [
  { value: 'medical', label: 'Medyczne' },
  { value: 'food care', label: 'Żywienie' },
  { value: 'rest', label: 'Różne' }
]

export default {
  name: 'PetPage',
  layout: 'newlayout',
  middleware: 'auth',
  data () {
    return {
      petId: this.$route.params.id,
      pet: null,
      imageUrl: null,
      notes: [],
      loading: true,
      error: '',
      tab: 0,
      search: '',
      newNote: '',
      savingNote: false,
      editedNote: null, // { id, content, type } of the note being edited
      editDialog: false,
      savingPet: false,
      formError: '',
      noteTypes: NOTE_TYPES
    }
  },
  head () {
    return { title: this.pet ? this.pet.petname : 'Zwierzak' }
  },
  computed: {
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
    activeType () {
      return this.noteTypes[this.tab] || this.noteTypes[0]
    },
    visibleNotes () {
      const query = (this.search || '').toLowerCase()
      return this.notesOfType(this.activeType.value)
        .filter(n => (n.note.content || '').toLowerCase().includes(query))
    }
  },
  created () {
    this.loadPet()
  },
  methods: {
    async loadPet () {
      try {
        // API returns 404 for pets of other users
        await this.fetchPet()
        await this.getNotesList()
      } catch (e) {
        this.pet = null
      } finally {
        this.loading = false
      }
    },
    async fetchPet () {
      const doc = await this.$api.pets.get(this.petId)
      this.pet = doc.pet
      this.imageUrl = doc.imageUrl
    },
    async getNotesList () {
      try {
        this.notes = await this.$api.notes.list(this.petId)
      } catch (e) {
        this.error = 'Nie udało się pobrać notatek'
      }
    },
    notesOfType (type) {
      return this.notes.filter(n => n.note.type === type)
    },
    async addNote () {
      this.savingNote = true
      try {
        await this.$api.notes.create({ content: this.newNote, type: this.activeType.value, petid: this.petId })
        this.newNote = ''
        await this.getNotesList()
      } catch (e) {
        this.error = 'Nie udało się dodać notatki'
      } finally {
        this.savingNote = false
      }
    },
    editNote (n) {
      this.editedNote = { id: n._id, content: n.note.content, type: n.note.type }
    },
    async saveNote () {
      this.savingNote = true
      try {
        const { id, content, type } = this.editedNote
        await this.$api.notes.update(id, { content, type })
        this.editedNote = null
        await this.getNotesList()
      } catch (e) {
        this.error = 'Nie udało się zapisać notatki'
      } finally {
        this.savingNote = false
      }
    },
    async deleteNote (id) {
      try {
        await this.$api.notes.remove(id)
        await this.getNotesList()
      } catch (e) {
        this.error = 'Nie udało się usunąć notatki'
      }
    },
    async updatePet (pet, image) {
      this.savingPet = true
      this.formError = ''
      try {
        await this.$api.pets.update(this.petId, pet, image)
        await this.fetchPet() // new imageUrl when the photo changed
        this.editDialog = false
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
</style>
