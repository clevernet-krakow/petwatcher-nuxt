<template>
  <svg
    :viewBox="`0 0 ${width} ${height}`"
    class="expenses-chart"
    role="img"
    aria-label="Wydatki w kolejnych miesiącach"
  >
    <g v-for="tick in yTicks" :key="`y${tick}`">
      <line :x1="pad.left" :x2="width - pad.right" :y1="y(tick)" :y2="y(tick)" :stroke="gridColor" />
      <text :x="pad.left - 6" :y="y(tick) + 4" text-anchor="end" :fill="labelColor" font-size="11">
        {{ shortAmount(tick) }}
      </text>
    </g>

    <!-- one stacked bar per month; click selects the month -->
    <g
      v-for="(m, i) in bars"
      :key="m.month"
      class="bar"
      @click="$emit('select', m.month)"
    >
      <title>{{ monthLabel(m.month) }}: {{ formatPLN(m.total) }}</title>
      <rect
        :x="m.x - slot / 2"
        :y="pad.top"
        :width="slot"
        :height="plotHeight"
        :fill="m.month === selected ? highlight : 'transparent'"
      />
      <rect
        v-for="seg in m.segments"
        :key="seg.category"
        :x="m.x - barWidth / 2"
        :y="seg.y"
        :width="barWidth"
        :height="seg.height"
        :fill="seg.color"
      />
      <text
        v-if="showMonthLabel(i)"
        :x="m.x"
        :y="height - 8"
        text-anchor="middle"
        :fill="m.month === selected ? strongLabel : labelColor"
        :font-weight="m.month === selected ? 'bold' : 'normal'"
        font-size="11"
      >
        {{ monthLabel(m.month, true) }}
      </text>
    </g>
  </svg>
</template>

<script>
import { EXPENSE_CATEGORIES, formatPLN, monthLabel } from '~/utils/expenses'

function niceStep (range, count) {
  const raw = range / count
  const magnitude = Math.pow(10, Math.floor(Math.log10(raw)))
  const normalized = raw / magnitude
  const nice = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10
  return nice * magnitude
}

export default {
  name: 'ExpensesChart',
  props: {
    // [{ month: 'YYYY-MM', total, byCategory }], oldest first
    months: {
      type: Array,
      required: true
    },
    selected: {
      type: String,
      default: null
    }
  },
  data () {
    return {
      width: 600, // replaced by the element width (1 SVG unit = 1 px)
      height: 200,
      pad: { top: 12, right: 8, bottom: 26, left: 52 }
    }
  },
  computed: {
    dark () {
      return this.$vuetify.theme.current.dark
    },
    gridColor () {
      return this.dark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.1)'
    },
    labelColor () {
      return this.dark ? 'rgba(255,255,255,0.6)' : 'rgba(0,0,0,0.6)'
    },
    strongLabel () {
      return this.dark ? '#fff' : '#000'
    },
    highlight () {
      return this.dark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)'
    },
    plotHeight () {
      return this.height - this.pad.top - this.pad.bottom
    },
    slot () {
      return (this.width - this.pad.left - this.pad.right) / Math.max(this.months.length, 1)
    },
    barWidth () {
      return Math.min(this.slot * 0.6, 36)
    },
    maxValue () {
      const max = Math.max(...this.months.map(m => m.total), 0)
      if (!max) {
        return 100
      }
      const step = niceStep(max, 4)
      return Math.ceil(max / step) * step
    },
    yTicks () {
      const step = niceStep(this.maxValue, 4)
      const ticks = []
      for (let v = 0; v <= this.maxValue + step / 2; v += step) {
        ticks.push(v)
      }
      return ticks
    },
    bars () {
      return this.months.map((m, i) => {
        let top = this.y(0)
        const segments = EXPENSE_CATEGORIES
          .filter(c => m.byCategory[c.value])
          .map((c) => {
            const height = (m.byCategory[c.value] / this.maxValue) * this.plotHeight
            top -= height
            return { category: c.value, color: c.color, y: top, height }
          })
        return { ...m, x: this.pad.left + this.slot * (i + 0.5), segments }
      })
    }
  },
  mounted () {
    this.measure()
    window.addEventListener('resize', this.measure)
  },
  beforeUnmount () {
    window.removeEventListener('resize', this.measure)
  },
  methods: {
    formatPLN,
    monthLabel,
    measure () {
      if (this.$el.clientWidth) {
        this.width = Math.max(this.$el.clientWidth, 260)
      }
    },
    y (value) {
      return this.pad.top + (1 - value / this.maxValue) * this.plotHeight
    },
    shortAmount (value) {
      return value >= 1000 ? `${(value / 1000).toLocaleString('pl-PL', { maximumFractionDigits: 1 })} tys.` : `${value} zł`
    },
    // every month when there is room, otherwise every other one (always the selected)
    showMonthLabel (i) {
      return this.slot >= 34 || i % 2 === this.months.length % 2 || this.months[i].month === this.selected
    }
  }
}
</script>

<style scoped>
.expenses-chart {
  width: 100%;
  height: auto;
  display: block;
}

.bar {
  cursor: pointer;
}
</style>
