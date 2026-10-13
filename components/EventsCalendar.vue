<template>
  <v-card>
    <v-card-title>
      <v-icon left color="primary">
        {{ $icons.mdiCalendar }}
      </v-icon>
      {{ petId ? 'Wydarzenia' : 'Kalendarz' }}
    </v-card-title>
    <v-card-text>
      <v-date-picker
        v-model="date"
        :events="eventColorsOn"
        locale="pl-PL"
        first-day-of-week="1"
        full-width
        no-title
      />

      <div v-if="!petId && pets.length" class="d-flex flex-wrap mt-2">
        <span v-for="p in petOptions" :key="p.value" class="legend mr-3 text-caption">
          <span class="legend-dot" :style="{ background: p.color }" />
          {{ p.text }}
        </span>
      </div>

      <v-form class="mt-4" @submit.prevent="addEvent">
        <v-select
          v-if="!petId"
          v-model="selectedPetId"
          :items="petOptions"
          label="Którego zwierzaka dotyczy?"
          dense
        />
        <v-textarea
          v-model="text"
          :label="`Nowe wydarzenie – ${formatDate(date)}`"
          placeholder="Co się wydarzy?"
          rows="2"
          auto-grow
        />
        <v-btn
          :disabled="!text || !text.trim()"
          :loading="saving"
          type="submit"
          color="primary"
        >
          Zapisz wydarzenie
        </v-btn>
      </v-form>

      <v-alert v-if="error" type="error" dense class="mt-4">
        {{ error }}
      </v-alert>

      <v-list class="mt-4" dense>
        <v-subheader>{{ petId ? 'Wydarzenia zwierzaka' : 'Twoje wydarzenia' }}</v-subheader>
        <v-list-item v-if="!events.length">
          <v-list-item-content>Brak wydarzeń</v-list-item-content>
        </v-list-item>
        <template v-for="ev in events">
          <v-list-item v-if="editedEvent && editedEvent.id === ev._id" :key="ev._id">
            <v-list-item-content>
              <v-form @submit.prevent="saveEvent">
                <v-text-field
                  v-model="editedEvent.date"
                  label="Data"
                  type="date"
                  dense
                />
                <v-select
                  v-if="!petId"
                  v-model="editedEvent.petid"
                  :items="petOptions"
                  label="Którego zwierzaka dotyczy?"
                  dense
                />
                <v-textarea
                  v-model="editedEvent.event"
                  label="Opis"
                  rows="2"
                  auto-grow
                  dense
                />
                <v-btn
                  :disabled="!editedEvent.event.trim() || !editedEvent.date"
                  :loading="saving"
                  type="submit"
                  color="primary"
                  small
                >
                  Zapisz
                </v-btn>
                <v-btn text small @click="editedEvent = null">
                  Anuluj
                </v-btn>
              </v-form>
            </v-list-item-content>
          </v-list-item>
          <v-list-item
            v-else
            :key="ev._id"
            :input-value="ev.note.date === date"
            @click="date = ev.note.date"
          >
            <v-list-item-content>
              <v-list-item-title>
                {{ formatDate(ev.note.date) }}
                <v-chip
                  v-if="!petId && ev.note.petid"
                  :color="petColor(ev.note.petid)"
                  class="ml-2"
                  x-small
                  dark
                >
                  {{ petName(ev.note.petid) }}
                </v-chip>
              </v-list-item-title>
              <v-list-item-subtitle class="text-wrap">
                {{ ev.note.event }}
              </v-list-item-subtitle>
            </v-list-item-content>
            <v-list-item-action class="flex-row">
              <v-btn icon small title="Edytuj wydarzenie" @click.stop="editEvent(ev)">
                <v-icon small>
                  {{ $icons.mdiPencil }}
                </v-icon>
              </v-btn>
              <v-btn icon small title="Usuń wydarzenie" @click.stop="deleteEvent(ev._id)">
                <v-icon small>
                  {{ $icons.mdiDelete }}
                </v-icon>
              </v-btn>
            </v-list-item-action>
          </v-list-item>
        </template>
      </v-list>
    </v-card-text>
  </v-card>
</template>

<script>
import { formatDate, toIsoDate } from '~/utils/date'
import { GENERAL_COLOR, PET_COLORS, petColor, petName } from '~/utils/petColors'

export default {
  name: 'EventsCalendar',
  props: {
    // user's pets - for the "which pet" select and colors on the dashboard
    pets: {
      type: Array,
      default: () => []
    },
    // set on a pet's page: shows only this pet's events and adds new ones to it
    petId: {
      type: String,
      default: null
    }
  },
  data () {
    return {
      date: toIsoDate(),
      text: '',
      selectedPetId: '',
      editedEvent: null, // { id, date, event, petid } of the event being edited
      events: [],
      saving: false,
      error: ''
    }
  },
  computed: {
    petOptions () {
      return [
        { value: '', text: 'Ogólne', color: GENERAL_COLOR },
        ...this.pets.map((p, i) => ({ value: p._id, text: p.pet.petname, color: PET_COLORS[i % PET_COLORS.length] }))
      ]
    },
    // date -> colors of that day's events (dots in the date picker)
    colorsByDate () {
      const map = {}
      for (const ev of this.events) {
        const color = this.petId ? this.$vuetify.theme.currentTheme.secondary : this.petColor(ev.note.petid)
        map[ev.note.date] = [...(map[ev.note.date] || []), color]
      }
      return map
    }
  },
  watch: {
    // a pet was deleted on the dashboard - its events are gone too
    pets (newPets, oldPets) {
      if (newPets.length < oldPets.length) {
        this.getEventsList()
      }
    }
  },
  created () {
    this.getEventsList()
  },
  methods: {
    formatDate,
    eventColorsOn (date) {
      return this.colorsByDate[date] || false
    },
    petColor (petid) {
      return petColor(this.pets, petid)
    },
    petName (petid) {
      return petName(this.pets, petid)
    },
    async getEventsList () {
      try {
        this.events = await this.$api.events.list(this.petId)
      } catch (e) {
        this.error = 'Nie udało się pobrać wydarzeń'
      }
    },
    async addEvent () {
      this.saving = true
      this.error = ''
      try {
        await this.$api.events.create({ date: this.date, event: this.text, petid: this.petId || this.selectedPetId })
        this.text = ''
        await this.getEventsList()
        this.$emit('changed')
      } catch (e) {
        this.error = 'Nie udało się zapisać wydarzenia'
      } finally {
        this.saving = false
      }
    },
    editEvent (ev) {
      this.editedEvent = { id: ev._id, date: ev.note.date, event: ev.note.event, petid: ev.note.petid || '' }
    },
    async saveEvent () {
      this.saving = true
      this.error = ''
      try {
        const { id, date, event, petid } = this.editedEvent
        await this.$api.events.update(id, { date, event, petid: this.petId || petid })
        this.editedEvent = null
        this.date = date // show the (possibly moved) event in the calendar
        await this.getEventsList()
        this.$emit('changed')
      } catch (e) {
        this.error = 'Nie udało się zapisać wydarzenia'
      } finally {
        this.saving = false
      }
    },
    deleteEvent (id) {
      this.$notify.undoable('Usunięto wydarzenie', {
        hide: () => { this.events = this.events.filter(x => x._id !== id) },
        restore: () => this.getEventsList(),
        commit: async () => {
          await this.$api.events.remove(id)
          this.$emit('changed')
        }
      })
    }
  }
}
</script>

<style lang="scss" scoped>
.legend {
  display: inline-flex;
  align-items: center;
}

.legend-dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  margin-right: 4px;
}
</style>
