<template>
  <v-card class="mb-6">
    <v-card-title>
      <v-icon start color="primary">
        {{ $icons.mdiCash }}
      </v-icon>
      Wszystkie wydatki
    </v-card-title>
    <v-card-text>
      <v-progress-linear v-if="loading" indeterminate />
      <p v-else-if="!totals || !totals.count" class="mb-0">
        Brak wydatków.
      </p>
      <template v-else>
        <div class="text-center mb-4">
          <div class="text-h4">
            {{ formatPLN(totals.total) }}
          </div>
          <div class="text-body-2 text-grey">
            {{ totals.count }} {{ entriesWord(totals.count) }}
            · od {{ formatDate(totals.firstDate) }} do {{ formatDate(totals.lastDate) }}
          </div>
          <div class="text-body-2">
            średnio <strong>{{ formatPLN(monthlyAverage) }}</strong> miesięcznie
            <span class="text-grey">({{ months }} {{ monthsWord(months) }})</span>
          </div>
        </div>

        <div class="text-caption mb-1">
          Kategorie
        </div>
        <div class="category-block">
          <ExpensesDonut
            v-model:active="totalsActive"
            :items="categoryRows.map(r => ({ value: r.value, text: r.text, color: r.color, amount: r.total }))"
          />
          <div class="category-list">
            <div
              v-for="row in categoryRows"
              :key="row.value"
              class="mb-2 category-row"
              :class="{ dimmed: totalsActive && totalsActive !== row.value }"
              @mouseenter="totalsActive = row.value"
              @mouseleave="totalsActive = null"
            >
              <div class="d-flex text-body-2">
                <span class="cat-label" :title="row.text"><span class="dot" :style="{ background: row.color }" />{{ row.text }}</span>
                <v-spacer />
                <span class="cat-amount">{{ formatPLN(row.total) }} <span class="text-grey">· {{ row.percent }}%</span></span>
              </div>
              <v-progress-linear :model-value="row.percent" :color="row.color" height="6" rounded />
            </div>
          </div>
        </div>

        <template v-if="petRows.length > 1">
          <div class="text-caption mt-4 mb-1">
            Zwierzaki
          </div>
          <div v-for="row in petRows" :key="row.key" class="d-flex text-body-2 mb-1">
            <span>{{ row.name }} <span class="text-grey text-caption">· {{ row.count }} {{ entriesWord(row.count) }}</span></span>
            <v-spacer />
            <span>{{ formatPLN(row.total) }}</span>
          </div>
        </template>

        <template v-if="totals.byYear.length > 1">
          <div class="text-caption mt-4 mb-1">
            Lata
          </div>
          <div v-for="y in totals.byYear" :key="y.year" class="d-flex text-body-2 mb-1">
            <span>{{ y.year }}</span>
            <v-spacer />
            <span>{{ formatPLN(y.total) }}</span>
          </div>
        </template>

        <div v-if="totals.largest" class="text-body-2 mt-4">
          <span class="text-caption">Największy wydatek:</span><br>
          <strong>{{ formatPLN(totals.largest.amount) }}</strong>
          – {{ category(totals.largest.category).text }}<span v-if="totals.largest.description">, {{ totals.largest.description }}</span>
          <span class="text-grey">({{ formatDate(totals.largest.date) }}<span v-if="largestPet">, {{ largestPet }}</span>)</span>
        </div>
      </template>
    </v-card-text>
  </v-card>
</template>

<script>
import { formatDate } from '~/utils/date'
import { EXPENSE_CATEGORIES, expenseCategory, formatPLN } from '~/utils/expenses'
import { petName } from '~/utils/petColors'

export default {
  name: 'ExpensesTotals',
  props: {
    // null = all pets, '' = general expenses only, petid = one pet
    petFilter: {
      type: String,
      default: null
    },
    pets: {
      type: Array,
      default: () => []
    }
  },
  data () {
    return {
      totals: null,
      loading: true,
      totalsActive: null // category highlighted in the donut
    }
  },
  computed: {
    // whole months from the first expense to now (at least 1)
    months () {
      if (!this.totals || !this.totals.firstDate) {
        return 1
      }
      const [y, m] = this.totals.firstDate.split('-').map(Number)
      const now = new Date()
      return Math.max(1, (now.getFullYear() - y) * 12 + (now.getMonth() + 1 - m) + 1)
    },
    monthlyAverage () {
      return this.totals ? this.totals.total / this.months : 0
    },
    categoryRows () {
      const total = this.totals.total || 1
      return EXPENSE_CATEGORIES
        .filter(c => this.totals.byCategory[c.value])
        .map(c => ({ ...c, total: this.totals.byCategory[c.value].total, percent: Math.round((this.totals.byCategory[c.value].total / total) * 100) }))
        .sort((a, b) => b.total - a.total)
    },
    petRows () {
      return this.totals.byPet
        .map(p => ({
          key: p.petid || 'general',
          total: p.total,
          count: p.count,
          name: p.petid ? petName(this.pets, p.petid) || 'usunięty zwierzak' : p.deletedPetName ? 'Ogólne i usunięte zwierzaki' : 'Ogólne'
        }))
        .sort((a, b) => b.total - a.total)
    },
    largestPet () {
      const l = this.totals.largest
      return l && l.petid ? petName(this.pets, l.petid) : l && l.deletedPetName ? `${l.deletedPetName} (usunięty)` : ''
    }
  },
  watch: {
    petFilter () {
      this.refresh()
    }
  },
  created () {
    this.refresh()
  },
  methods: {
    formatDate,
    formatPLN,
    category: expenseCategory,
    // 1 wpis, 2-4 wpisy, 5+ wpisów (12-14 always "wpisów")
    entriesWord (n) {
      const last = n % 10
      const lastTwo = n % 100
      return n === 1 ? 'wpis' : last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14) ? 'wpisy' : 'wpisów'
    },
    monthsWord (n) {
      const last = n % 10
      const lastTwo = n % 100
      return n === 1 ? 'miesiąc' : last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14) ? 'miesiące' : 'miesięcy'
    },
    async refresh () {
      try {
        this.totals = await this.$api.expenses.totals(this.petFilter === null ? undefined : this.petFilter)
      } catch (e) {
        this.totals = null
      } finally {
        this.loading = false
      }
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

.dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  margin-right: 6px;
}
</style>
