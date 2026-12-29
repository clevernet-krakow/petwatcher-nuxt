<template>
  <v-card class="mb-6">
    <v-card-title>
      <v-icon start color="primary">
        {{ $icons.mdiCrosshairsGps }}
      </v-icon>
      Lokalizacja GPS
      <v-chip
        v-if="info"
        :color="online ? 'success' : 'grey'"
        class="ml-3 text-white"
        size="small"
      >
        {{ online ? 'online' : 'offline' }}
      </v-chip>
      <v-spacer />
      <v-btn-toggle v-model="hours" mandatory density="compact" class="mr-2">
        <v-btn v-for="h in hourOptions" :key="h" :value="h" size="small">
          {{ h < 24 ? `${h} h` : `${h / 24} d` }}
        </v-btn>
      </v-btn-toggle>
    </v-card-title>
    <v-card-text>
      <v-alert v-if="unavailable" type="warning" density="compact" variant="text">
        Serwer GPS (Traccar) jest niedostępny – lokalizacja pojawi się, gdy znowu zacznie działać.
      </v-alert>
      <v-alert v-else-if="info && !info.position" type="info" density="compact" variant="text">
        Lokalizator <strong>{{ info.deviceId }}</strong> nie wysłał jeszcze żadnej pozycji.
        Sprawdź, czy jest włączony i ustawiony na serwer Petwatchera.
      </v-alert>

      <template v-if="position">
        <div class="d-flex flex-wrap align-center mb-2 text-body-2">
          <span class="mr-4">
            <strong>{{ timeAgo(position.time, now) }}</strong>
            <span class="text-grey"> ({{ formatTime(position.time) }})</span>
          </span>
          <span class="mr-4">{{ formatSpeed(position.speedKmh) }}</span>
          <span v-if="position.battery !== null" class="mr-4" :class="{ 'text-error': position.battery <= 20 }">
            bateria {{ position.battery }}%
          </span>
          <span v-if="position.accuracy" class="mr-4 text-grey">dokładność ±{{ Math.round(position.accuracy) }} m</span>
          <v-spacer />
          <v-btn variant="text" size="small" @click="$refs.map.fit()">
            Wycentruj
          </v-btn>
          <v-btn variant="text" size="small" :href="googleMapsUrl" target="_blank" rel="noopener">
            Google Maps
          </v-btn>
        </div>
        <PetMap
          ref="map"
          :markers="markers"
          :trail="trail"
          :height="380"
        />
        <div class="text-caption text-grey mt-1">
          Trasa z ostatnich {{ hours < 24 ? `${hours} godz.` : `${hours / 24} dni` }}: {{ trailDistance }} · odświeżanie co {{ refreshSeconds }} s
        </div>
      </template>
      <v-progress-linear v-else-if="loading" indeterminate />
    </v-card-text>
  </v-card>
</template>

<script>
import { timeAgo } from '~/utils/date'

const REFRESH_SECONDS = 10
const OFFLINE_AFTER_MINUTES = 10

function meters (a, b) {
  const toRad = d => d * Math.PI / 180
  const h = Math.sin(toRad(b[0] - a[0]) / 2) ** 2 + Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * Math.sin(toRad(b[1] - a[1]) / 2) ** 2
  return 2 * 6371000 * Math.asin(Math.sqrt(h))
}

export default {
  name: 'PetTrackingCard',
  props: {
    petId: {
      type: String,
      required: true
    },
    petName: {
      type: String,
      default: ''
    }
  },
  data () {
    return {
      info: null,
      history: [],
      hours: 6,
      hourOptions: [1, 6, 24, 72],
      loading: true,
      unavailable: false,
      now: new Date(),
      refreshSeconds: REFRESH_SECONDS
    }
  },
  computed: {
    position () {
      return this.info && this.info.position
    },
    // Traccar's own status, but also "offline" when nothing came for a while
    online () {
      if (!this.info || this.info.status !== 'online' || !this.position) {
        return false
      }
      return this.now - new Date(this.position.time) < OFFLINE_AFTER_MINUTES * 60 * 1000
    },
    markers () {
      const p = this.position
      return p ? [{ id: this.petId, lat: p.lat, lon: p.lon, color: '#1976D2', label: this.petName, accuracy: p.accuracy }] : []
    },
    trail () {
      const points = this.history.map(h => [h.lat, h.lon])
      if (this.position) {
        points.push([this.position.lat, this.position.lon])
      }
      return points
    },
    trailDistance () {
      let total = 0
      for (let i = 1; i < this.trail.length; i++) {
        total += meters(this.trail[i - 1], this.trail[i])
      }
      return total >= 1000 ? `${(total / 1000).toLocaleString('pl-PL', { maximumFractionDigits: 1 })} km` : `${Math.round(total)} m`
    },
    googleMapsUrl () {
      return this.position ? `https://www.google.com/maps/search/?api=1&query=${this.position.lat},${this.position.lon}` : ''
    }
  },
  watch: {
    hours () {
      this.loadHistory()
    }
  },
  created () {
    this.refresh()
    this.loadHistory()
    let ticks = 0
    this.timer = setInterval(() => {
      this.now = new Date()
      this.refresh()
      // the trail between refreshes is only the latest point - reload it every minute
      if (++ticks % 6 === 0) {
        this.loadHistory()
      }
    }, REFRESH_SECONDS * 1000)
  },
  beforeUnmount () {
    clearInterval(this.timer)
  },
  methods: {
    timeAgo,
    formatTime (iso) {
      return new Date(iso).toLocaleString('pl-PL', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
    },
    formatSpeed (kmh) {
      return kmh < 0.5 ? 'stoi' : `${kmh.toLocaleString('pl-PL')} km/h`
    },
    async refresh () {
      try {
        this.info = await this.$api.tracking.get(this.petId)
        this.unavailable = false
      } catch (e) {
        this.unavailable = !!(e.response && e.response.status === 503)
      } finally {
        this.loading = false
      }
    },
    async loadHistory () {
      try {
        this.history = await this.$api.tracking.history(this.petId, this.hours)
      } catch (e) {
        this.history = []
      }
    }
  }
}
</script>
