<template>
  <v-card class="mb-6">
    <v-card-title>Najbliższe</v-card-title>
    <v-card-text>
      <v-progress-linear v-if="loading" indeterminate />
      <p v-else-if="!items.length" class="mb-0">
        Nic zaplanowanego na najbliższe {{ days }} dni.
      </p>
      <v-list v-else dense class="py-0">
        <v-list-item v-for="item in items" :key="item.id" class="px-0">
          <v-list-item-content>
            <v-list-item-title class="text-wrap">
              <span :class="{ 'font-weight-bold': item.daysLeft <= 1 }">{{ item.when }}</span>
              <span class="grey--text"> · {{ formatDate(item.date) }}</span>
              <v-chip
                v-if="item.petid"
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

const MAX_ITEMS = 8

export default {
  name: 'UpcomingEvents',
  props: {
    pets: {
      type: Array,
      default: () => []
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
      loading: true
    }
  },
  computed: {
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
    petColor (petid) {
      return petColor(this.pets, petid)
    },
    petName (petid) {
      return petName(this.pets, petid)
    },
    async refresh () {
      try {
        this.events = await this.$api.events.list()
      } catch (e) {
        this.events = []
      } finally {
        this.loading = false
      }
    }
  }
}
</script>
