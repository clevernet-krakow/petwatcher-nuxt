<template>
  <v-card class="mb-6">
    <v-card-title>
      <v-icon start color="primary">
        {{ $icons.mdiScaleBathroom }}
      </v-icon>
      Waga
    </v-card-title>
    <v-card-text>
      <v-alert v-if="error" type="error" density="compact" closable>
        {{ error }}
      </v-alert>
      <v-progress-linear v-if="loading" indeterminate />

      <template v-else>
        <div v-if="latest" class="mb-2">
          <span class="text-h5">{{ formatKg(latest.kg) }} kg</span>
          <span class="text-grey"> · {{ formatDate(latest.date) }}</span>
          <div v-if="trend" class="text-body-2">
            <span :class="trend.diff > 0 ? 'text-orange' : trend.diff < 0 ? 'text-light-blue' : ''">
              {{ trend.diff > 0 ? '+' : '' }}{{ formatKg(trend.diff) }} kg
              ({{ trend.diff > 0 ? '+' : '' }}{{ formatKg(trend.percent) }}%)
            </span>
            {{ trend.label }}
          </div>
        </div>
        <p v-else>
          Brak pomiarów. Dodaj pierwszy, żeby śledzić zmiany wagi.
        </p>

        <WeightChart v-if="points.length" :points="points" class="mb-4" />

        <v-form ref="addForm" class="d-flex flex-wrap align-center" @submit.prevent="add">
          <v-text-field
            v-model="newDate"
            :max="today"
            label="Data"
            type="date"
            class="mr-3 field-date"
            density="compact"
          />
          <v-text-field
            v-model="newKg"
            label="Waga"
            type="number"
            min="0"
            step="0.1"
            suffix="kg"
            class="mr-3 field-kg"
            density="compact"
          />
          <v-btn :disabled="!validNew" :loading="saving" type="submit" color="primary" size="small">
            Dodaj pomiar
          </v-btn>
        </v-form>

        <v-table v-if="measurements.length" density="compact" class="mt-2">
          <tbody>
            <tr v-for="m in visibleMeasurements" :key="m._id">
              <template v-if="edited && edited.id === m._id">
                <td>
                  <v-text-field v-model="edited.date" :max="today" type="date" density="compact" hide-details />
                </td>
                <td>
                  <v-text-field
                    v-model="edited.kg"
                    type="number"
                    min="0"
                    step="0.1"
                    suffix="kg"
                    density="compact"
                    hide-details
                  />
                </td>
                <td class="text-right text-no-wrap">
                  <v-btn :disabled="!validEdited" :loading="saving" color="primary" size="x-small" @click="saveEdit">
                    Zapisz
                  </v-btn>
                  <v-btn variant="text" size="x-small" @click="edited = null">
                    Anuluj
                  </v-btn>
                </td>
              </template>
              <template v-else>
                <td>{{ formatDate(m.weight.date) }}</td>
                <td>{{ formatKg(m.weight.kg) }} kg</td>
                <td class="text-right text-no-wrap">
                  <v-btn icon size="small" title="Edytuj pomiar" @click="edited = { id: m._id, date: m.weight.date, kg: m.weight.kg }">
                    <v-icon size="small">
                      {{ $icons.mdiPencil }}
                    </v-icon>
                  </v-btn>
                  <v-btn icon size="small" title="Usuń pomiar" @click="remove(m)">
                    <v-icon size="small">
                      {{ $icons.mdiDelete }}
                    </v-icon>
                  </v-btn>
                </td>
              </template>
            </tr>
          </tbody>
        </v-table>
        <v-btn
          v-if="measurements.length > visibleCount"
          variant="text"
          size="small"
          class="mt-1"
          @click="showAll = !showAll"
        >
          {{ showAll ? 'Pokaż mniej' : `Pokaż wszystkie (${measurements.length})` }}
        </v-btn>
      </template>
    </v-card-text>
  </v-card>
</template>

<script>
import { daysUntil, formatDate, toIsoDate } from '~/utils/date'

const VISIBLE_COUNT = 5
const TREND_MIN_DAYS = 28 // compare with a measurement at least ~a month older

const validMeasurement = (date, kg, today) => !!date && date <= today && kg !== '' && kg !== null && Number(kg) > 0 && Number(kg) <= 500

export default {
  name: 'WeightCard',
  props: {
    petId: {
      type: String,
      required: true
    }
  },
  data () {
    return {
      measurements: [], // oldest first
      loading: true,
      saving: false,
      error: '',
      today: toIsoDate(),
      newDate: toIsoDate(),
      newKg: '',
      edited: null,
      showAll: false,
      visibleCount: VISIBLE_COUNT
    }
  },
  computed: {
    points () {
      return this.measurements.map(m => ({ date: m.weight.date, kg: m.weight.kg }))
    },
    latest () {
      return this.points[this.points.length - 1] || null
    },
    // change vs. a measurement ~a month older, or vs. the previous one
    trend () {
      const p = this.points
      if (p.length < 2) {
        return null
      }
      const latest = p[p.length - 1]
      const [y, mo, d] = latest.date.split('-').map(Number)
      const latestDay = new Date(y, mo - 1, d) // local midnight - new Date('YYYY-MM-DD') would be UTC
      const daysBefore = m => -daysUntil(m.date, latestDay)
      const monthOld = [...p].reverse().find(m => daysBefore(m) >= TREND_MIN_DAYS)
      const base = monthOld || p[p.length - 2]
      const days = daysBefore(base)
      const diff = Math.round((latest.kg - base.kg) * 100) / 100
      return {
        diff,
        percent: Math.round((diff / base.kg) * 1000) / 10,
        label: monthOld ? `w ciągu ${days} dni` : `od poprzedniego pomiaru (${days} dni wcześniej)`
      }
    },
    visibleMeasurements () {
      const newestFirst = [...this.measurements].reverse()
      return this.showAll ? newestFirst : newestFirst.slice(0, VISIBLE_COUNT)
    },
    validNew () {
      return validMeasurement(this.newDate, this.newKg, this.today)
    },
    validEdited () {
      return this.edited && validMeasurement(this.edited.date, this.edited.kg, this.today)
    }
  },
  created () {
    this.load()
  },
  methods: {
    formatDate,
    formatKg (kg) {
      return Number(kg).toLocaleString('pl-PL', { maximumFractionDigits: 2 })
    },
    async load () {
      try {
        this.measurements = await this.$api.weights.list(this.petId)
      } catch (e) {
        this.error = 'Nie udało się pobrać pomiarów wagi'
      } finally {
        this.loading = false
      }
    },
    async afterChange () {
      await this.load()
      this.$emit('changed') // profile weight = latest measurement
    },
    async add () {
      this.saving = true
      this.error = ''
      try {
        await this.$api.weights.create({ petid: this.petId, date: this.newDate, kg: Number(this.newKg) })
        this.newKg = ''
        await this.afterChange()
      } catch (e) {
        this.error = 'Nie udało się dodać pomiaru'
      } finally {
        this.saving = false
      }
    },
    async saveEdit () {
      this.saving = true
      this.error = ''
      try {
        await this.$api.weights.update(this.edited.id, { date: this.edited.date, kg: Number(this.edited.kg) })
        this.edited = null
        await this.afterChange()
      } catch (e) {
        this.error = 'Nie udało się zapisać pomiaru'
      } finally {
        this.saving = false
      }
    },
    remove (m) {
      this.$notify.undoable(`Usunięto pomiar ${this.formatKg(m.weight.kg)} kg z ${formatDate(m.weight.date)}`, {
        hide: () => { this.measurements = this.measurements.filter(x => x._id !== m._id) },
        restore: () => this.load(),
        commit: async () => {
          await this.$api.weights.remove(m._id)
          this.$emit('changed') // profile weight = latest measurement
        }
      })
    }
  }
}
</script>

<style scoped>
.field-date {
  max-width: 170px;
}

.field-kg {
  max-width: 120px;
}
</style>
