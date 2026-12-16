<template>
  <v-card class="mb-6">
    <v-card-title>
      <v-icon start color="primary">
        {{ $icons.mdiNeedle }}
      </v-icon>
      Szczepienia i odrobaczanie
      <v-spacer />
      <v-btn color="primary" size="small" @click="openForm(null)">
        <v-icon start size="small">
          {{ $icons.mdiPlus }}
        </v-icon>
        Dodaj wpis
      </v-btn>
    </v-card-title>
    <v-card-text>
      <v-alert v-if="error" type="error" density="compact" closable>
        {{ error }}
      </v-alert>
      <v-progress-linear v-if="loading" indeterminate />
      <p v-else-if="!treatments.length" class="mb-0">
        Brak wpisów. Dodaj szczepienie albo odrobaczanie – z datą następnej dawki
        przypomnienie samo pojawi się w kalendarzu.
      </p>
      <v-table v-else density="compact">
        <thead>
          <tr>
            <th>Zabieg</th>
            <th>Podano</th>
            <th>Następna dawka</th>
            <th />
          </tr>
        </thead>
        <tbody>
          <tr v-for="t in treatments" :key="t._id" :class="{ 'text-grey': t.status === 'done' }">
            <td class="py-2">
              <div>{{ t.treatment.name }}</div>
              <div class="text-caption">
                {{ [sameAsType(t.treatment) ? '' : typeLabel(t.treatment.type), t.treatment.notes].filter(Boolean).join(' · ') }}
              </div>
            </td>
            <td>{{ formatDate(t.treatment.date) }}</td>
            <td>
              <template v-if="t.treatment.nextDate">
                {{ formatDate(t.treatment.nextDate) }}
                <v-chip
                  v-if="statusChips[t.status]"
                  :color="statusChips[t.status].color"
                  class="ml-1 text-white"
                  size="x-small"
                >
                  {{ statusChips[t.status].text }} · {{ formatRelativeDay(t.treatment.nextDate) }}
                </v-chip>
                <span v-else-if="t.status === 'done'" class="text-caption"> (podano kolejną)</span>
              </template>
              <span v-else>—</span>
            </td>
            <td class="text-right text-no-wrap">
              <v-btn icon size="small" title="Edytuj wpis" @click="openForm(t)">
                <v-icon size="small">
                  {{ $icons.mdiPencil }}
                </v-icon>
              </v-btn>
              <v-btn icon size="small" title="Usuń wpis" @click="remove(t)">
                <v-icon size="small">
                  {{ $icons.mdiDelete }}
                </v-icon>
              </v-btn>
            </td>
          </tr>
        </tbody>
      </v-table>
    </v-card-text>

    <v-dialog v-model="dialog" max-width="500">
      <v-card v-if="dialog">
        <v-card-title>{{ form.id ? 'Edytuj wpis' : 'Nowy wpis' }}</v-card-title>
        <v-card-text>
          <v-form ref="form" v-model="valid" @submit.prevent="save">
            <v-select
              v-model="form.type"
              :items="types"
              item-title="text"
              item-value="value"
              label="Rodzaj"
            />
            <v-combobox
              v-model="form.name"
              :items="nameSuggestions"
              :rules="[required]"
              label="Nazwa"
              hint="Wybierz z listy albo wpisz własną"
              persistent-hint
            />
            <v-text-field
              v-model="form.date"
              :rules="[required]"
              class="mt-2"
              label="Data podania"
              type="date"
            />
            <v-text-field
              v-model="form.nextDate"
              :rules="[nextDateRule]"
              label="Następna dawka"
              type="date"
              hint="Przypomnienie pojawi się w kalendarzu"
              persistent-hint
              clearable
              @input="nextDateTouched = true"
            />
            <div class="mt-2">
              <v-btn
                v-for="m in [1, 3, 6, 12]"
                :key="m"
                :disabled="!form.date"
                class="mr-1 mb-1"
                size="x-small"
                variant="outlined"
                @click="setNextIn(m)"
              >
                + {{ m === 12 ? '1 rok' : `${m} mies.` }}
              </v-btn>
            </div>
            <v-text-field
              v-model="form.notes"
              label="Uwagi"
              placeholder="np. nazwa preparatu, numer serii, lekarz"
            />
            <button type="submit" hidden />
          </v-form>
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="dialog = false">
            Anuluj
          </v-btn>
          <v-btn :disabled="!valid" :loading="saving" color="primary" @click="save">
            Zapisz
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </v-card>
</template>

<script>
import { addMonths, formatDate, formatRelativeDay, toIsoDate } from '~/utils/date'
import { TREATMENT_STATUS_CHIPS, TREATMENT_TYPES, treatmentNameSuggestions, treatmentTypeLabel, withStatus } from '~/utils/treatments'

export default {
  name: 'TreatmentsCard',
  props: {
    petId: {
      type: String,
      required: true
    },
    // pet kind ("pies", "kot") - picks vaccine name suggestions
    petKind: {
      type: String,
      default: ''
    }
  },
  data () {
    return {
      treatments: [],
      loading: true,
      error: '',
      dialog: false,
      valid: false,
      saving: false,
      form: {},
      nextDateTouched: false,
      unmounted: false,
      types: TREATMENT_TYPES,
      statusChips: TREATMENT_STATUS_CHIPS
    }
  },
  computed: {
    nameSuggestions () {
      return treatmentNameSuggestions(this.form.type, this.petKind)
    }
  },
  watch: {
    // suggest the next dose from the type's usual interval until the user sets it by hand
    'form.type' () { this.suggestNextDate() },
    'form.date' () { this.suggestNextDate() }
  },
  created () {
    this.load()
  },
  beforeUnmount () {
    this.unmounted = true
  },
  methods: {
    formatDate,
    formatRelativeDay,
    typeLabel: treatmentTypeLabel,
    sameAsType (treatment) {
      return treatment.name.toLowerCase() === treatmentTypeLabel(treatment.type).toLowerCase()
    },
    required (v) {
      return !!(v && String(v).trim()) || 'Pole wymagane'
    },
    nextDateRule (v) {
      return !v || !this.form.date || v > this.form.date || 'Musi być po dacie podania'
    },
    async load () {
      try {
        this.treatments = withStatus(await this.$api.treatments.list(this.petId))
      } catch (e) {
        this.error = 'Nie udało się pobrać wpisów'
      } finally {
        this.loading = false
      }
    },
    openForm (t) {
      this.form = t
        ? { id: t._id, ...t.treatment, nextDate: t.treatment.nextDate || '', notes: t.treatment.notes || '' }
        : { id: null, type: 'vaccination', name: '', date: toIsoDate(), nextDate: '', notes: '' }
      // when editing, keep the saved next date
      this.nextDateTouched = !!t
      this.dialog = true
      this.$nextTick(() => this.suggestNextDate())
    },
    suggestNextDate () {
      if (this.nextDateTouched || !this.form.date || !this.form.type) {
        return
      }
      const type = TREATMENT_TYPES.find(t => t.value === this.form.type)
      this.form.nextDate = addMonths(this.form.date, type.defaultMonths)
    },
    setNextIn (months) {
      this.form.nextDate = addMonths(this.form.date, months)
      this.nextDateTouched = true
    },
    async save () {
      const { valid } = await this.$refs.form.validate()
      if (!valid) {
        return
      }
      this.saving = true
      this.error = ''
      const { id, type, name, date, nextDate, notes } = this.form
      const treatment = { petid: this.petId, type, name: String(name).trim(), date, nextDate: nextDate || '', notes: notes || '' }
      try {
        if (id) {
          await this.$api.treatments.update(id, treatment)
        } else {
          await this.$api.treatments.create(treatment)
        }
        this.dialog = false
        await this.load()
        this.$emit('changed') // reminders in the calendar changed
      } catch (e) {
        this.error = 'Nie udało się zapisać wpisu'
      } finally {
        this.saving = false
      }
    },
    remove (t) {
      this.$notify.undoable(`Usunięto wpis „${t.treatment.name}” z ${formatDate(t.treatment.date)}`, {
        hide: () => { this.treatments = this.treatments.filter(x => x._id !== t._id) },
        restore: () => this.load(),
        commit: async () => {
          await this.$api.treatments.remove(t._id)
          if (!this.unmounted) {
            await this.load() // an earlier dose may become the latest one again
          }
          this.$emit('changed') // reminders in the calendar changed
        }
      })
    }
  }
}
</script>
