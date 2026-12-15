<template>
  <div>
    <v-btn text class="mb-4 px-0" to="/main">
      <v-icon left>
        {{ $icons.mdiArrowLeft }}
      </v-icon>
      Wróć do listy
    </v-btn>

    <h1 class="text-h4 mb-4">
      Mapa
    </h1>

    <v-alert v-if="unavailable" type="warning" dense text>
      Serwer GPS (Traccar) jest niedostępny – lokalizacje pojawią się, gdy znowu zacznie działać.
    </v-alert>

    <v-progress-linear v-if="loading" indeterminate />
    <v-card v-else-if="!tracked.length && !unavailable">
      <v-card-text>
        Żaden zwierzak nie ma jeszcze lokalizatora GPS. Wpisz IMEI lokalizatora w <strong>Edytuj</strong>
        na stronie zwierzaka, a jego pozycja pojawi się tutaj i na stronie zwierzaka.
      </v-card-text>
    </v-card>

    <v-row v-else-if="tracked.length">
      <v-col cols="12" md="8">
        <v-card>
          <PetMap ref="map" :markers="markers" :height="520" />
        </v-card>
      </v-col>
      <v-col cols="12" md="4">
        <v-card>
          <v-list>
            <v-list-item v-for="t in tracked" :key="t.petid" :to="`/pets/${t.petid}`">
              <v-list-item-avatar size="14" :color="color(t.petid)" />
              <v-list-item-content>
                <v-list-item-title>{{ t.petname }}</v-list-item-title>
                <v-list-item-subtitle v-if="t.position">
                  {{ timeAgo(t.position.time, now) }}
                  <span v-if="t.position.battery !== null"> · bateria {{ t.position.battery }}%</span>
                </v-list-item-subtitle>
                <v-list-item-subtitle v-else>
                  brak pozycji
                </v-list-item-subtitle>
              </v-list-item-content>
              <v-list-item-action>
                <v-chip :color="isOnline(t) ? 'success' : 'grey'" x-small dark>
                  {{ isOnline(t) ? 'online' : 'offline' }}
                </v-chip>
              </v-list-item-action>
            </v-list-item>
          </v-list>
          <v-card-actions>
            <v-btn text small @click="$refs.map.fit()">
              Pokaż wszystkie
            </v-btn>
            <v-spacer />
            <span class="text-caption grey--text mr-2">odświeżanie co {{ refreshSeconds }} s</span>
          </v-card-actions>
        </v-card>
      </v-col>
    </v-row>
  </div>
</template>

<script>
import { timeAgo } from '~/utils/date'
import { petColor } from '~/utils/petColors'

const REFRESH_SECONDS = 10
const OFFLINE_AFTER_MINUTES = 10

definePageMeta({ layout: 'newlayout', middleware: 'auth' })

export default {
  name: 'MapPage',
  data () {
    return {
      pets: [],
      tracked: [],
      loading: true,
      unavailable: false,
      now: new Date(),
      refreshSeconds: REFRESH_SECONDS
    }
  },
  head: {
    title: 'Mapa'
  },
  computed: {
    markers () {
      return this.tracked
        .filter(t => t.position)
        .map(t => ({ id: t.petid, lat: t.position.lat, lon: t.position.lon, color: this.color(t.petid), label: t.petname }))
    }
  },
  async created () {
    try {
      this.pets = await this.$api.pets.list()
    } catch (e) {
      this.pets = []
    }
    await this.refresh()
    this.timer = setInterval(() => {
      this.now = new Date()
      this.refresh()
    }, REFRESH_SECONDS * 1000)
  },
  beforeDestroy () {
    clearInterval(this.timer)
  },
  methods: {
    timeAgo,
    color (petid) {
      return petColor(this.pets, petid)
    },
    isOnline (t) {
      return t.status === 'online' && t.position && this.now - new Date(t.position.time) < OFFLINE_AFTER_MINUTES * 60 * 1000
    },
    async refresh () {
      try {
        this.tracked = await this.$api.tracking.all()
        this.unavailable = false
      } catch (e) {
        this.unavailable = !!(e.response && e.response.status === 503)
      } finally {
        this.loading = false
      }
    }
  }
}
</script>
