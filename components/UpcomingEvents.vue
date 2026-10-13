<template>
  <v-card class="mb-6">
    <v-card-title>
      <v-icon left color="primary">
        {{ $icons.mdiCalendarClock }}
      </v-icon>
      Najbliższe
    </v-card-title>
    <v-card-text>
      <v-progress-linear v-if="loading" indeterminate />
      <template v-else>
        <v-alert
          v-for="t in overdue"
          :key="t._id"
          type="error"
          dense
          text
          class="mb-2"
        >
          <strong>Zaległe:</strong> {{ typeLabel(t.treatment.type) }} – {{ t.treatment.name }}{{ petName(t.treatment.petid) ? ` (${petName(t.treatment.petid)})` : '' }},
          termin minął {{ formatRelativeDay(t.treatment.nextDate) }}
          <NuxtLink v-if="!petId" :to="`/pets/${t.treatment.petid}`">
            zobacz
          </NuxtLink>
        </v-alert>
        <p v-if="!items.length" class="mb-0">
          Nic zaplanowanego na najbliższe {{ days }} dni.
        </p>
      </template>
      <v-list v-if="!loading && items.length" dense class="py-0">
        <v-list-item v-for="item in items" :key="item.id" class="px-0">
          <v-list-item-content>
            <v-list-item-title class="text-wrap">
              <span :class="{ 'font-weight-bold': item.daysLeft <= 1 }">{{ item.when }}</span>
              <span class="grey--text"> · {{ formatDate(item.date) }}</span>
              <v-chip
                v-if="petName(item.petid)"
                :color="petColor(item.petid)"
                class="ml-2"
                x-small
                dark
              >
                {{ petName(item.petid) }}
              </v-chip>
            </v-list-item-title>
            <v-list-item-subtitle class="text-wrap">
              {{ item.text }}
            </v-list-item-subtitle>
          </v-list-item-content>
        </v-list-item>
      </v-list>
    </v-card-text>
  </v-card>
</template>

<script>
import { daysUntil, formatDate, formatRelativeDay } from '~/utils/date'
import { petColor, petName } from '~/utils/petColors'
import { treatmentTypeLabel, withStatus } from '~/utils/treatments'

const MAX_ITEMS = 8

export default {
  name: 'UpcomingEvents',
  props: {
    pets: {
      type: Array,
      default: () => []
    },
    // only this pet (pet page)
    petId: {
      type: String,
      default: null
    },
    // how far ahead to look
    days: {
      type: Number,
      default: 30
    }
  },
  data () {
    return {
      events: [],
      treatments: [],
      loading: true
    }
  },
  computed: {
    // latest doses whose next date has passed
    overdue () {
      return withStatus(this.treatments).filter(t => t.status === 'overdue')
    },
    items () {
      return this.events
        .map(ev => ({
          id: ev._id,
          date: ev.note.date,
          daysLeft: daysUntil(ev.note.date),
          when: formatRelativeDay(ev.note.date),
          text: ev.note.event,
          petid: ev.note.petid
        }))
        .filter(item => item.daysLeft >= 0 && item.daysLeft <= this.days)
        .sort((a, b) => a.date.localeCompare(b.date))
        .slice(0, MAX_ITEMS)
    }
  },
  created () {
    this.refresh()
  },
  methods: {
    formatDate,
    formatRelativeDay,
    typeLabel: treatmentTypeLabel,
    petColor (petid) {
      return petColor(this.pets, petid)
    },
    petName (petid) {
      return petName(this.pets, petid)
    },
    async refresh () {
      try {
        [this.events, this.treatments] = await Promise.all([this.$api.events.list(this.petId || undefined), this.$api.treatments.list(this.petId || undefined)])
      } catch (e) {
        this.events = []
        this.treatments = []
      } finally {
        this.loading = false
      }
    }
  }
}
</script>
