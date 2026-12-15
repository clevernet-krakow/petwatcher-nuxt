<template>
  <v-card :flat="flat" class="mb-6">
    <v-card-title :class="{ 'px-0 pt-0 text-subtitle-1': flat }">
      <v-icon v-if="!flat" left color="primary">
        {{ $icons.mdiFormatListChecks }}
      </v-icon>
      {{ title }}
      <v-spacer />
      <span v-if="items.length" class="text-body-2 grey--text">
        {{ givenCount }} / {{ items.length }}
      </span>
    </v-card-title>
    <v-card-text :class="{ 'px-0': flat }">
      <v-alert v-if="error" type="error" dense dismissible>
        {{ error }}
      </v-alert>
      <v-progress-linear v-if="loading" indeterminate />
      <p v-else-if="!items.length" class="mb-0">
        Dziś nie ma zaplanowanych dawek.
      </p>
      <v-list v-else dense class="py-0">
        <v-list-item
          v-for="item in items"
          :key="`${item.medicationId}|${item.time}`"
          class="px-0"
          @click="toggle(item)"
        >
          <v-list-item-action class="mr-3">
            <v-checkbox
              :input-value="item.given"
              :disabled="item.saving"
              color="success"
              hide-details
              @click.stop="toggle(item)"
            />
          </v-list-item-action>
          <v-list-item-content>
            <v-list-item-title :class="{ 'text-decoration-line-through grey--text': item.given }">
              <strong>{{ item.time }}</strong>
              · {{ item.name }}<span v-if="item.dose"> – {{ item.dose }}</span>
              <v-chip
                v-if="showPet"
                :color="petColor(item.petid)"
                class="ml-1"
                x-small
                dark
              >
                {{ petName(item.petid) }}
              </v-chip>
            </v-list-item-title>
            <v-list-item-subtitle v-if="item.given">
              podano o {{ givenTime(item) }}
            </v-list-item-subtitle>
            <v-list-item-subtitle v-else-if="isLate(item)" class="error--text">
              spóźnione
            </v-list-item-subtitle>
          </v-list-item-content>
        </v-list-item>
      </v-list>
    </v-card-text>
  </v-card>
</template>

<script>
import { toIsoDate } from '~/utils/date'
import { isLate } from '~/utils/medications'
import { petColor, petName } from '~/utils/petColors'

export default {
  name: 'TodayDoses',
  props: {
    // only this pet's doses (pet page); all pets when empty (dashboard)
    petId: {
      type: String,
      default: null
    },
    pets: {
      type: Array,
      default: () => []
    },
    title: {
      type: String,
      default: 'Do podania dzisiaj'
    },
    // without its own card frame (when embedded in another card)
    flat: {
      type: Boolean,
      default: false
    }
  },
  data () {
    return {
      items: [],
      loading: true,
      error: '',
      today: toIsoDate(),
      now: new Date()
    }
  },
  computed: {
    showPet () {
      return !this.petId && this.pets.length > 1
    },
    givenCount () {
      return this.items.filter(i => i.given).length
    }
  },
  created () {
    this.refresh()
    // keeps "spóźnione" up to date while the page stays open
    this.timer = setInterval(() => { this.now = new Date() }, 60 * 1000)
  },
  beforeDestroy () {
    clearInterval(this.timer)
  },
  methods: {
    petColor (petid) {
      return petColor(this.pets, petid)
    },
    petName (petid) {
      return petName(this.pets, petid)
    },
    isLate (item) {
      return isLate(item.time, this.now, item.medicationCreatedAt)
    },
    givenTime (item) {
      return item.givenAt ? new Date(item.givenAt).toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' }) : ''
    },
    async refresh () {
      this.today = toIsoDate()
      try {
        const items = await this.$api.medications.today(this.today, this.petId || undefined)
        this.items = items.map(i => ({ ...i, saving: false }))
        this.$emit('loaded', this.items.length)
      } catch (e) {
        this.error = 'Nie udało się pobrać dawek na dziś'
      } finally {
        this.loading = false
      }
    },
    // optimistic: flip right away, roll back if the request fails
    async toggle (item) {
      if (item.saving) {
        return
      }
      const wasGiven = item.given
      const previousGivenAt = item.givenAt
      item.given = !wasGiven
      item.givenAt = wasGiven ? null : new Date().toISOString()
      item.saving = true
      try {
        if (wasGiven) {
          await this.$api.medications.unmarkGiven(item.medicationId, this.today, item.time)
        } else {
          const { givenAt } = await this.$api.medications.markGiven(item.medicationId, this.today, item.time)
          item.givenAt = givenAt
        }
      } catch (e) {
        item.given = wasGiven
        item.givenAt = previousGivenAt
        this.error = 'Nie udało się zapisać – spróbuj ponownie'
      } finally {
        item.saving = false
      }
    }
  }
}
</script>
