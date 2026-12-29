<template>
  <div>
    <v-btn variant="text" class="mb-4 px-0" to="/main">
      <v-icon start>
        {{ $icons.mdiArrowLeft }}
      </v-icon>
      Wróć do listy
    </v-btn>

    <div class="d-flex flex-column flex-sm-row align-start align-sm-center mb-4">
      <h1 class="text-h4 mr-sm-4 mb-3 mb-sm-0">
        Wydatki
      </h1>
      <v-spacer class="d-none d-sm-block" />
      <v-select
        v-model="petFilter"
        :items="petFilterOptions"
        item-title="text"
        item-value="value"
        class="pet-filter mr-sm-3"
        label="Wybierz zwierzaka"
        density="compact"
        hide-details
      />
      <v-btn color="primary" :block="isMobile" @click="openForm(null)">
        <v-icon start>
          {{ $icons.mdiPlus }}
        </v-icon>
        Dodaj wydatek
      </v-btn>
    </div>

    <v-alert v-if="error" type="error" density="compact" closable>
      {{ error }}
    </v-alert>

    <v-row>
      <v-col cols="12" md="5">
        <v-card class="mb-6">
          <v-card-title class="d-flex align-center justify-space-between">
            <v-btn icon title="Poprzedni miesiąc" @click="month = shiftMonth(month, -1)">
              <v-icon>{{ $icons.mdiChevronLeft }}</v-icon>
            </v-btn>
            <span class="text-capitalize month-label">{{ monthLabel(month) }}</span>
            <v-btn icon title="Następny miesiąc" :disabled="month >= thisMonth" @click="month = shiftMonth(month, 1)">
              <v-icon>{{ $icons.mdiChevronRight }}</v-icon>
            </v-btn>
          </v-card-title>
          <v-card-text>
            <div class="text-center mb-4">
              <div class="text-h4">
                {{ formatPLN(current.total) }}
              </div>
              <div v-if="previous.total || current.total" class="text-body-2">
                <span :class="diff > 0 ? 'text-orange' : diff < 0 ? 'text-green' : ''">
                  {{ diff > 0 ? '+' : diff < 0 ? '−' : '' }}{{ formatPLN(Math.abs(diff)) }}
                </span>
                niż w poprzednim miesiącu
              </div>
            </div>

            <p v-if="!current.total" class="text-center text-grey mb-0">
              Brak wydatków w tym miesiącu.
            </p>
            <template v-else>
              <div class="text-caption mb-1">
                Kategorie
              </div>
              <div class="category-block">
                <ExpensesDonut
                  v-model:active="monthActive"
                  :items="categoryRows.map(r => ({ value: r.value, text: r.text, color: r.color, amount: r.amount }))"
                />
                <div class="category-list">
                  <div
                    v-for="row in categoryRows"
                    :key="row.value"
                    class="mb-2 category-row"
                    :class="{ dimmed: monthActive && monthActive !== row.value }"
                    @mouseenter="monthActive = row.value"
                    @mouseleave="monthActive = null"
                  >
                    <div class="d-flex text-body-2">
                      <span class="cat-label" :title="row.text"><span class="dot" :style="{ background: row.color }" />{{ row.text }}</span>
                      <v-spacer />
                      <span class="cat-amount">{{ formatPLN(row.amount) }} <span class="text-grey">· {{ row.percent }}%</span></span>
                    </div>
                    <v-progress-linear :model-value="row.percent" :color="row.color" height="6" rounded />
                  </div>
                </div>
              </div>

              <template v-if="petFilter === null && petRows.length > 1">
                <div class="text-caption mt-4 mb-1">
                  Zwierzaki
                </div>
                <div v-for="row in petRows" :key="row.id" class="d-flex text-body-2 mb-1">
                  <span>{{ row.name }}</span>
                  <v-spacer />
                  <span>{{ formatPLN(row.amount) }}</span>
                </div>
              </template>
            </template>
          </v-card-text>
        </v-card>

        <ExpensesTotals ref="totals" :pet-filter="petFilter" :pets="pets" />
      </v-col>

      <v-col cols="12" md="7">
        <v-card class="mb-6">
          <v-card-title>
            <v-icon start color="primary">
              {{ $icons.mdiCash }}
            </v-icon>
            Ostatnie 12 miesięcy
            <v-spacer />
            <span class="text-body-2 text-grey">średnio {{ formatPLN(yearAverage) }} / mies.</span>
          </v-card-title>
          <v-card-text>
            <ExpensesChart :months="summary" :selected="month" @select="m => month = m" />
            <div class="d-flex flex-wrap mt-2">
              <span v-for="c in usedCategories" :key="c.value" class="text-caption mr-3">
                <span class="dot" :style="{ background: c.color }" />{{ c.text }}
              </span>
            </div>
          </v-card-text>
        </v-card>

        <v-card>
          <v-card-title>
            <v-icon start color="primary">
              {{ $icons.mdiFormatListChecks }}
            </v-icon>
            Wpisy – {{ monthLabel(month) }}
          </v-card-title>
          <v-card-text>
            <v-progress-linear v-if="loading" indeterminate />
            <p v-else-if="!expenses.length" class="mb-0">
              Brak wpisów.
            </p>
            <v-table v-else density="compact">
              <tbody>
                <tr v-for="e in expenses" :key="e._id">
                  <td class="text-no-wrap">
                    {{ formatDate(e.expense.date).slice(0, 5) }}
                  </td>
                  <td class="py-1">
                    <div>
                      <span class="dot" :style="{ background: category(e.expense.category).color }" />{{ category(e.expense.category).text }}
                      <v-chip v-if="e.expense.petid" :color="petColor(e.expense.petid)" class="ml-1 text-white" size="x-small">
                        {{ petName(e.expense.petid) }}
                      </v-chip>
                      <v-chip v-else-if="e.expense.deletedPetName" class="ml-1" size="x-small" variant="outlined">
                        {{ e.expense.deletedPetName }} (usunięty)
                      </v-chip>
                    </div>
                    <div v-if="e.expense.description" class="text-caption text-grey">
                      {{ e.expense.description }}
                    </div>
                  </td>
                  <td class="text-right text-no-wrap font-weight-medium">
                    {{ formatPLN(e.expense.amount) }}
                  </td>
                  <td class="text-right text-no-wrap">
                    <v-btn icon size="small" title="Edytuj wydatek" @click="openForm(e)">
                      <v-icon size="small">
                        {{ $icons.mdiPencil }}
                      </v-icon>
                    </v-btn>
                    <v-btn icon size="small" title="Usuń wydatek" @click="remove(e)">
                      <v-icon size="small">
                        {{ $icons.mdiDelete }}
                      </v-icon>
                    </v-btn>
                  </td>
                </tr>
              </tbody>
            </v-table>
          </v-card-text>
        </v-card>
      </v-col>
    </v-row>

    <v-dialog v-model="dialog" max-width="460">
      <v-card v-if="dialog">
        <v-card-title>{{ form.id ? 'Edytuj wydatek' : 'Nowy wydatek' }}</v-card-title>
        <v-card-text>
          <v-form ref="form" v-model="valid" @submit.prevent="save">
            <v-text-field
              v-model="form.amount"
              :rules="[amountRule]"
              label="Kwota"
              type="number"
              min="0"
              step="0.01"
              suffix="zł"
              autofocus
            />
            <v-select
              v-model="form.category"
              :items="categories"
              item-title="text"
              item-value="value"
              label="Kategoria"
            />
            <v-text-field
              v-model="form.date"
              :rules="[v => !!v || 'Pole wymagane']"
              label="Data"
              type="date"
            />
            <v-select
              v-model="form.petid"
              :items="petOptions"
              item-title="text"
              item-value="value"
              label="Zwierzak"
            />
            <v-text-field
              v-model="form.description"
              label="Opis"
              placeholder="np. worek karmy 12 kg, szczepienie"
              counter="300"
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
  </div>
</template>

<script>
import { formatDate, toIsoDate } from '~/utils/date'
import { EXPENSE_CATEGORIES, currentMonth, expenseCategory, formatPLN, monthLabel, shiftMonth } from '~/utils/expenses'
import { petColor, petName } from '~/utils/petColors'
import { errorMessage } from '~/utils/errorMessage'
import { vuetify } from '~/plugins/vuetify.js'

const EMPTY_MONTH = { total: 0, byCategory: {}, byPet: {} }

definePageMeta({ layout: 'newlayout', middleware: 'auth' })

export default {
  name: 'ExpensesPage',
  setup () {
    useHead({ title: 'Wydatki' })
  },
  data () {
    return {
      month: currentMonth(),
      thisMonth: currentMonth(),
      petFilter: null, // null = all, '' = general only, petid = one pet
      pets: [],
      expenses: [],
      summary: [],
      loading: true,
      error: '',
      dialog: false,
      valid: false,
      saving: false,
      form: {},
      categories: EXPENSE_CATEGORIES,
      monthActive: null, // category highlighted in the month donut
      unmounted: false
    }
  },
  computed: {
    isMobile () {
      return vuetify.display.xs.value
    },
    petOptions () {
      return [{ value: '', text: 'Ogólne (wszystkie zwierzaki)' }, ...this.pets.map(p => ({ value: p._id, text: p.pet.petname }))]
    },
    petFilterOptions () {
      return [{ value: null, text: 'Wszystkie' }, ...this.petOptions.map(o => o.value === '' ? { value: '', text: 'Tylko ogólne' } : o)]
    },
    current () {
      return this.summary.find(m => m.month === this.month) || EMPTY_MONTH
    },
    previous () {
      return this.summary.find(m => m.month === shiftMonth(this.month, -1)) || EMPTY_MONTH
    },
    diff () {
      return Math.round((this.current.total - this.previous.total) * 100) / 100
    },
    categoryRows () {
      const total = this.current.total || 1
      return EXPENSE_CATEGORIES
        .filter(c => this.current.byCategory[c.value])
        .map(c => ({ ...c, amount: this.current.byCategory[c.value], percent: Math.round((this.current.byCategory[c.value] / total) * 100) }))
        .sort((a, b) => b.amount - a.amount)
    },
    petRows () {
      return Object.entries(this.current.byPet)
        .map(([id, amount]) => ({ id, amount, name: id ? petName(this.pets, id) || 'usunięty zwierzak' : 'Ogólne' }))
        .sort((a, b) => b.amount - a.amount)
    },
    usedCategories () {
      return EXPENSE_CATEGORIES.filter(c => this.summary.some(m => m.byCategory[c.value]))
    },
    yearAverage () {
      const total = this.summary.reduce((sum, m) => sum + m.total, 0)
      return this.summary.length ? total / this.summary.length : 0
    }
  },
  watch: {
    month () {
      this.loadMonth()
      // the chart shows 12 months ending with the current month; reload only when leaving that range
      if (!this.summary.some(m => m.month === this.month)) {
        this.loadSummary()
      }
    },
    petFilter () {
      this.loadMonth()
      this.loadSummary()
    }
  },
  async created () {
    try {
      this.pets = await this.$api.pets.list()
    } catch (e) {
      this.error = 'Nie udało się pobrać zwierzaków'
    }
    await Promise.all([this.loadMonth(), this.loadSummary()])
  },
  beforeUnmount () {
    this.unmounted = true
  },
  methods: {
    formatDate,
    formatPLN,
    monthLabel,
    shiftMonth,
    category: expenseCategory,
    petColor (id) {
      return petColor(this.pets, id)
    },
    petName (id) {
      return petName(this.pets, id)
    },
    filterParam () {
      return this.petFilter === null ? undefined : this.petFilter
    },
    amountRule (v) {
      return (v !== '' && v !== null && Number(v) > 0 && Number(v) <= 1000000) || 'Podaj kwotę większą od 0'
    },
    async loadMonth () {
      this.loading = true
      try {
        this.expenses = await this.$api.expenses.list(this.month, this.filterParam())
      } catch (e) {
        this.error = 'Nie udało się pobrać wydatków'
      } finally {
        this.loading = false
      }
    },
    async loadSummary () {
      // the chart shows the last 12 months; older months get their own 12-month window
      const to = this.month > shiftMonth(this.thisMonth, -12) ? this.thisMonth : this.month
      try {
        this.summary = await this.$api.expenses.summary(to, 12, this.filterParam())
      } catch (e) {
        this.error = 'Nie udało się pobrać podsumowania'
      }
    },
    openForm (e) {
      const today = toIsoDate()
      // new expense defaults to the viewed month (today if it's the current one)
      const defaultDate = this.month === this.thisMonth ? today : `${this.month}-01`
      this.form = e
        ? { id: e._id, ...e.expense }
        : { id: null, amount: '', category: 'food', date: defaultDate, petid: this.petFilter || '', description: '' }
      this.dialog = true
    },
    async save () {
      const { valid } = await this.$refs.form.validate()
      if (!valid) {
        return
      }
      const f = this.form
      const expense = { amount: Number(f.amount), category: f.category, date: f.date, petid: f.petid || '', description: (f.description || '').trim() }
      this.saving = true
      this.error = ''
      try {
        if (f.id) {
          await this.$api.expenses.update(f.id, expense)
        } else {
          await this.$api.expenses.create(expense)
        }
        this.dialog = false
        // jump to the month of the saved expense so it's visible
        const savedMonth = expense.date.slice(0, 7)
        if (savedMonth !== this.month) {
          this.month = savedMonth
        } else {
          await this.loadMonth()
        }
        await this.loadSummary()
        this.$refs.totals.refresh()
      } catch (err) {
        this.error = errorMessage(err, 'Nie udało się zapisać wydatku')
      } finally {
        this.saving = false
      }
    },
    remove (e) {
      this.$notify.undoable(`Usunięto wydatek ${formatPLN(e.expense.amount)} z ${formatDate(e.expense.date)}`, {
        hide: () => { this.expenses = this.expenses.filter(x => x._id !== e._id) },
        restore: () => this.loadMonth(),
        commit: async () => {
          await this.$api.expenses.remove(e._id)
          if (!this.unmounted) {
            await Promise.all([this.loadMonth(), this.loadSummary()])
            this.$refs.totals.refresh()
          }
        }
      })
    }
  }
}
</script>

<style scoped>
.category-block {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 16px;
}

.category-list {
  flex: 1 1 200px;
  min-width: 0;
}

.category-row {
  transition: opacity 0.15s;
}

.category-row.dimmed {
  opacity: 0.4;
}

/* next to the donut the column is narrow: long names get an ellipsis, the amount stays on one line */
.cat-label {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.cat-amount {
  white-space: nowrap;
  padding-left: 8px;
}

.pet-filter {
  width: 100%;
  margin-top: 10px;
  margin-bottom: 10px;
}

/* v-card-title's own white-space: nowrap/overflow: hidden is meant for a single text title -
   here it holds two buttons too, so the label needs its own shrink + ellipsis or it overlaps them */
.month-label {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  text-align: center;
}

@media (min-width: 600px) {
  .pet-filter {
    width: auto;
    max-width: 200px;
    margin-top: 0;
    margin-bottom: 0;
  }
}

.dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  margin-right: 6px;
}
</style>
