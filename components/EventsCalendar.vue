<template>
  <v-card>
    <v-card-title>Kalendarz</v-card-title>
    <v-card-text>
      <v-date-picker
        v-model="date"
        :events="eventDates"
        event-color="secondary"
        locale="pl-PL"
        first-day-of-week="1"
        full-width
        no-title
      />

      <v-form class="mt-4" @submit.prevent="addEvent">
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
        <v-subheader>Twoje wydarzenia</v-subheader>
        <v-list-item v-if="!events.length">
          <v-list-item-content>Brak wydarzeń</v-list-item-content>
        </v-list-item>
        <v-list-item
          v-for="ev in events"
          :key="ev._id"
          :input-value="ev.note.date === date"
          @click="date = ev.note.date"
        >
          <v-list-item-content>
            <v-list-item-title>{{ formatDate(ev.note.date) }}</v-list-item-title>
            <v-list-item-subtitle class="text-wrap">
              {{ ev.note.event }}
            </v-list-item-subtitle>
          </v-list-item-content>
          <v-list-item-action>
            <v-btn icon title="Usuń wydarzenie" @click.stop="deleteEvent(ev._id)">
              <v-icon>{{ $icons.mdiDelete }}</v-icon>
            </v-btn>
          </v-list-item-action>
        </v-list-item>
      </v-list>
    </v-card-text>
  </v-card>
</template>

<script>
import { formatDate, toIsoDate } from '~/utils/date'

export default {
  name: 'EventsCalendar',
  data () {
    return {
      date: toIsoDate(),
      text: '',
      events: [],
      saving: false,
      error: ''
    }
  },
  computed: {
    eventDates () {
      return this.events.map(ev => ev.note.date)
    }
  },
  created () {
    this.getEventsList()
  },
  methods: {
    formatDate,
    async getEventsList () {
      try {
        this.events = await this.$api.events.list()
      } catch (e) {
        this.error = 'Nie udało się pobrać wydarzeń'
      }
    },
    async addEvent () {
      this.saving = true
      this.error = ''
      try {
        await this.$api.events.create({ date: this.date, event: this.text })
        this.text = ''
        await this.getEventsList()
      } catch (e) {
        this.error = 'Nie udało się zapisać wydarzenia'
      } finally {
        this.saving = false
      }
    },
    async deleteEvent (id) {
      try {
        await this.$api.events.remove(id)
        await this.getEventsList()
      } catch (e) {
        this.error = 'Nie udało się usunąć wydarzenia'
      }
    }
  }
}
</script>
