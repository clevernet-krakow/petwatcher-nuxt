<template>
  <v-card class="mb-6">
    <v-card-title>
      <v-icon start color="primary">
        {{ $icons.mdiPill }}
      </v-icon>
      Leki
      <v-spacer />
      <v-btn color="primary" size="small" @click="openForm(null)">
        <v-icon start size="small">
          {{ $icons.mdiPlus }}
        </v-icon>
        Dodaj lek
      </v-btn>
    </v-card-title>
    <v-card-text>
      <v-alert v-if="error" type="error" density="compact" closable>
        {{ error }}
      </v-alert>

      <TodayDoses
        v-if="hasScheduled"
        ref="today"
        :pet-id="petId"
        class="mb-2"
        flat
      />

      <v-progress-linear v-if="loading" indeterminate />
      <p v-else-if="!medications.length" class="mb-0">
        Brak leków. Dodaj lek z dawkowaniem, a dawki na dany dzień pojawią się na liście do odhaczenia.
      </p>
      <v-list v-else density="compact" class="py-0">
        <v-list-subheader class="px-0">
          Wszystkie leki
        </v-list-subheader>
        <v-list-item
          v-for="m in sortedMedications"
          :key="m._id"
          class="px-0"
          :class="{ 'finished': m.status === 'finished' }"
        >
          <template #title>
            <strong>{{ m.medication.name }}</strong><span v-if="m.medication.dose"> – {{ m.medication.dose }}</span>
            <v-chip :color="statusChips[m.status].color" class="ml-1 text-white" size="x-small">
              {{ statusChips[m.status].text }}
            </v-chip>
          </template>
          <template #subtitle>
            <div class="text-wrap">
              {{ scheduleText(m.medication.schedule) }} · {{ periodText(m.medication) }}
            </div>
            <div v-if="m.medication.notes" class="text-wrap">
              {{ m.medication.notes }}
            </div>
          </template>
          <template #append>
            <v-btn icon size="small" title="Edytuj lek" @click="openForm(m)">
              <v-icon size="small">
                {{ $icons.mdiPencil }}
              </v-icon>
            </v-btn>
            <v-btn icon size="small" title="Usuń lek" @click="remove(m)">
              <v-icon size="small">
                {{ $icons.mdiDelete }}
              </v-icon>
            </v-btn>
          </template>
        </v-list-item>
      </v-list>
    </v-card-text>

    <v-dialog v-model="dialog" max-width="520">
      <v-card v-if="dialog">
        <v-card-title>{{ form.id ? 'Edytuj lek' : 'Nowy lek' }}</v-card-title>
        <v-card-text>
          <v-form ref="form" v-model="valid" @submit.prevent="save">
            <v-text-field
              v-model="form.name"
              :rules="[required]"
              label="Nazwa leku"
              autofocus
            />
            <v-text-field
              v-model="form.dose"
              label="Dawka"
              placeholder="np. 1 tabletka, ½ tabletki, 5 ml"
            />
            <v-select
              v-model="form.type"
              :items="scheduleTypes"
              item-title="text"
              item-value="value"
              label="Jak często"
            />
            <v-text-field
              v-if="form.type === 'interval'"
              v-model.number="form.everyDays"
              :rules="[everyDaysRule]"
              label="Co ile dni"
              type="number"
              min="2"
              max="90"
              suffix="dni"
            />

            <template v-if="form.type !== 'asNeeded'">
              <div class="text-caption mb-1">
                Godziny podania
              </div>
              <div class="mb-2">
                <v-btn
                  v-for="preset in timePresets"
                  :key="preset.text"
                  class="mr-1 mb-1"
                  size="x-small"
                  variant="outlined"
                  @click="form.times = [...preset.times]"
                >
                  {{ preset.text }}
                </v-btn>
              </div>
              <div v-for="(t, i) in form.times" :key="i" class="d-flex align-center">
                <v-text-field
                  v-model="form.times[i]"
                  :rules="[required]"
                  :label="`Dawka ${i + 1}`"
                  type="time"
                  density="compact"
                />
                <v-btn
                  :disabled="form.times.length === 1"
                  icon
                  size="small"
                  title="Usuń godzinę"
                  @click="form.times.splice(i, 1)"
                >
                  <v-icon size="small">
                    {{ $icons.mdiDelete }}
                  </v-icon>
                </v-btn>
              </div>
              <v-btn
                v-if="form.times.length < maxTimes"
                variant="text"
                size="x-small"
                class="mb-3"
                @click="form.times.push('12:00')"
              >
                + Dodaj godzinę
              </v-btn>
            </template>

            <v-row dense>
              <v-col cols="12" sm="6">
                <v-text-field
                  v-model="form.startDate"
                  :rules="[required]"
                  label="Od"
                  type="date"
                />
              </v-col>
              <v-col cols="12" sm="6">
                <v-text-field
                  v-model="form.endDate"
                  :rules="[endDateRule]"
                  label="Do (puste = bez końca)"
                  type="date"
                  clearable
                />
              </v-col>
            </v-row>
            <div class="mb-2">
              <v-btn
                v-for="days in [5, 7, 10, 14, 30]"
                :key="days"
                :disabled="!form.startDate"
                class="mr-1 mb-1"
                size="x-small"
                variant="outlined"
                @click="form.endDate = addDays(form.startDate, days - 1)"
              >
                przez {{ days }} dni
              </v-btn>
            </div>
            <v-text-field
              v-model="form.notes"
              label="Uwagi"
              placeholder="np. podawać z jedzeniem"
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
import { addDays, toIsoDate } from '~/utils/date'
import { MAX_TIMES, MEDICATION_STATUS_CHIPS, SCHEDULE_TYPES, medicationStatus, periodText, scheduleText } from '~/utils/medications'
import { errorMessage } from '~/utils/errorMessage'

const STATUS_ORDER = { active: 0, planned: 1, finished: 2 }

export default {
  name: 'MedicationsCard',
  props: {
    petId: {
      type: String,
      required: true
    }
  },
  data () {
    return {
      medications: [],
      loading: true,
      error: '',
      dialog: false,
      valid: false,
      saving: false,
      form: {},
      scheduleTypes: SCHEDULE_TYPES,
      statusChips: MEDICATION_STATUS_CHIPS,
      maxTimes: MAX_TIMES,
      timePresets: [
        { text: '1× rano', times: ['08:00'] },
        { text: '1× wieczorem', times: ['20:00'] },
        { text: '2× dziennie', times: ['08:00', '20:00'] },
        { text: '3× dziennie', times: ['08:00', '14:00', '20:00'] }
      ]
    }
  },
  computed: {
    today () {
      return toIsoDate()
    },
    sortedMedications () {
      return this.medications
        .map(m => ({ ...m, status: medicationStatus(m.medication, this.today) }))
        .sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status])
    },
    // the "today" list is shown when some medication has fixed doses and isn't over
    hasScheduled () {
      return this.sortedMedications.some(m => m.medication.schedule.type !== 'asNeeded' && m.status !== 'finished')
    }
  },
  created () {
    this.load()
  },
  methods: {
    addDays,
    scheduleText,
    periodText,
    required (v) {
      return !!(v && String(v).trim()) || 'Pole wymagane'
    },
    everyDaysRule (v) {
      return (Number.isInteger(v) && v >= 2 && v <= 90) || 'Od 2 do 90 dni'
    },
    endDateRule (v) {
      return !v || !this.form.startDate || v >= this.form.startDate || 'Nie może być przed datą rozpoczęcia'
    },
    async load () {
      try {
        this.medications = await this.$api.medications.list(this.petId)
      } catch (e) {
        this.error = 'Nie udało się pobrać leków'
      } finally {
        this.loading = false
      }
      // the today list may have appeared or changed
      this.$nextTick(() => this.$refs.today && this.$refs.today.refresh())
    },
    openForm (m) {
      const med = m && m.medication
      this.form = med
        ? {
            id: m._id,
            name: med.name,
            dose: med.dose || '',
            type: med.schedule.type,
            everyDays: med.schedule.everyDays || 2,
            times: med.schedule.times ? [...med.schedule.times] : ['08:00'],
            startDate: med.startDate,
            endDate: med.endDate || '',
            notes: med.notes || ''
          }
        : { id: null, name: '', dose: '', type: 'daily', everyDays: 2, times: ['08:00'], startDate: this.today, endDate: '', notes: '' }
      this.dialog = true
    },
    async save () {
      const { valid } = await this.$refs.form.validate()
      if (!valid) {
        return
      }
      const f = this.form
      const schedule = { type: f.type }
      if (f.type !== 'asNeeded') {
        schedule.times = f.times
      }
      if (f.type === 'interval') {
        schedule.everyDays = f.everyDays
      }
      const medication = {
        petid: this.petId,
        name: f.name.trim(),
        dose: (f.dose || '').trim(),
        schedule,
        startDate: f.startDate,
        endDate: f.endDate || '',
        notes: (f.notes || '').trim()
      }
      this.saving = true
      this.error = ''
      try {
        if (f.id) {
          await this.$api.medications.update(f.id, medication)
        } else {
          await this.$api.medications.create(medication)
        }
        this.dialog = false
        await this.load()
      } catch (e) {
        this.error = errorMessage(e, 'Nie udało się zapisać leku')
      } finally {
        this.saving = false
      }
    },
    async remove (m) {
      const confirmed = await this.$confirm({
        title: `Usunąć lek „${m.medication.name}”?`,
        text: 'Razem z historią podanych dawek.',
        confirmText: 'Usuń',
        danger: true
      })
      if (!confirmed) {
        return
      }
      try {
        await this.$api.medications.remove(m._id)
        await this.load()
        this.$notify.success('Usunięto lek')
      } catch (e) {
        this.error = 'Nie udało się usunąć leku'
      }
    }
  }
}
</script>

<style scoped>
.finished {
  opacity: 0.6;
}
</style>
