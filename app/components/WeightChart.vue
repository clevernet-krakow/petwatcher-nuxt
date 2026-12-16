<template>
  <svg
    :viewBox="`0 0 ${width} ${height}`"
    class="weight-chart"
    role="img"
    :aria-label="`Wykres wagi, ${points.length} pomiarów`"
    @mouseleave="hovered = null"
  >
    <!-- horizontal grid with kg labels -->
    <g v-for="tick in yTicks" :key="`y${tick}`">
      <line :x1="pad.left" :x2="width - pad.right" :y1="y(tick)" :y2="y(tick)" :stroke="gridColor" />
      <text :x="pad.left - 8" :y="y(tick) + 4" text-anchor="end" :fill="labelColor" font-size="11">
        {{ formatKg(tick) }}
      </text>
    </g>

    <!-- date labels -->
    <text
      v-for="label in xLabels"
      :key="`x${label.date}`"
      :x="label.x"
      :y="height - 8"
      :text-anchor="label.anchor"
      :fill="labelColor"
      font-size="11"
    >
      {{ label.text }}
    </text>

    <path v-if="points.length > 1" :d="areaPath" :fill="color" fill-opacity="0.12" />
    <path
      v-if="points.length > 1"
      :d="linePath"
      :stroke="color"
      stroke-width="2.5"
      fill="none"
      stroke-linejoin="round"
    />

    <g v-for="(p, i) in coords" :key="p.date">
      <!-- bigger invisible target makes hovering easy -->
      <circle :cx="p.x" :cy="p.y" r="12" fill="transparent" @mouseenter="hovered = i" />
      <circle :cx="p.x" :cy="p.y" :r="hovered === i ? 6 : 4" :fill="color" pointer-events="none" />
    </g>

    <g v-if="tooltip" pointer-events="none">
      <rect
        :x="tooltip.x - 52"
        :y="tooltip.y - 46"
        width="104"
        height="36"
        rx="4"
        :fill="tooltipBg"
      />
      <text
        :x="tooltip.x"
        :y="tooltip.y - 31"
        text-anchor="middle"
        :fill="tooltipText"
        font-size="12"
        font-weight="bold"
      >
        {{ formatKg(tooltip.kg) }} kg
      </text>
      <text :x="tooltip.x" :y="tooltip.y - 17" text-anchor="middle" :fill="tooltipText" font-size="10">
        {{ formatDate(tooltip.date) }}
      </text>
    </g>
  </svg>
</template>

<script>
import { formatDate } from '~/utils/date'

const DAY = 24 * 60 * 60 * 1000
const toTime = iso => Date.UTC(...iso.split('-').map((v, i) => Number(v) - (i === 1 ? 1 : 0)))

// "nice" grid step (0.1, 0.2, 0.5, 1, 2, 5, 10...) giving about `count` lines
function niceStep (range, count) {
  const raw = range / count
  const magnitude = Math.pow(10, Math.floor(Math.log10(raw)))
  const normalized = raw / magnitude
  const nice = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10
  return nice * magnitude
}

export default {
  name: 'WeightChart',
  props: {
    // [{ date: 'YYYY-MM-DD', kg: Number }], oldest first
    points: {
      type: Array,
      required: true
    }
  },
  data () {
    return {
      width: 600, // replaced by the real element width, so 1 SVG unit = 1 px and labels keep their size
      height: 220,
      pad: { top: 52, right: 20, bottom: 28, left: 48 },
      hovered: null
    }
  },
  computed: {
    dark () {
      return this.$vuetify.theme.current.dark
    },
    color () {
      return this.$vuetify.theme.current.colors.primary
    },
    gridColor () {
      return this.dark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.1)'
    },
    labelColor () {
      return this.dark ? 'rgba(255,255,255,0.6)' : 'rgba(0,0,0,0.6)'
    },
    tooltipBg () {
      return this.dark ? '#eeeeee' : '#424242'
    },
    tooltipText () {
      return this.dark ? '#212121' : '#ffffff'
    },
    timeRange () {
      const times = this.points.map(p => toTime(p.date))
      const min = Math.min(...times)
      const max = Math.max(...times)
      // single point (or one day): center it in a 2-day window
      return max - min < DAY ? [min - DAY, max + DAY] : [min, max]
    },
    kgRange () {
      const values = this.points.map(p => p.kg)
      let min = Math.min(...values)
      let max = Math.max(...values)
      const spread = Math.max(max - min, max * 0.05, 0.5)
      min -= spread * 0.2
      max += spread * 0.2
      const step = niceStep(max - min, 4)
      return { min: Math.max(0, Math.floor(min / step) * step), max: Math.ceil(max / step) * step, step }
    },
    yTicks () {
      const { min, max, step } = this.kgRange
      const ticks = []
      for (let v = min; v <= max + step / 2; v += step) {
        ticks.push(Math.round(v * 1000) / 1000)
      }
      return ticks
    },
    coords () {
      return this.points.map(p => ({ ...p, x: this.x(p.date), y: this.y(p.kg) }))
    },
    linePath () {
      return this.coords.map((p, i) => `${i ? 'L' : 'M'}${p.x},${p.y}`).join(' ')
    },
    areaPath () {
      const bottom = this.height - this.pad.bottom
      const first = this.coords[0]
      const last = this.coords[this.coords.length - 1]
      return `${this.linePath} L${last.x},${bottom} L${first.x},${bottom} Z`
    },
    xLabels () {
      const c = this.coords
      if (!c.length) {
        return []
      }
      const short = iso => formatDate(iso).replace(/\.(\d{2})(\d{2})$/, '.$2') // 12.05.2021 -> 12.05.21
      if (c.length === 1) {
        return [{ date: c[0].date, x: c[0].x, anchor: 'middle', text: short(c[0].date) }]
      }
      const labels = [
        { date: c[0].date, x: c[0].x, anchor: 'start', text: short(c[0].date) },
        { date: c[c.length - 1].date, x: c[c.length - 1].x, anchor: 'end', text: short(c[c.length - 1].date) }
      ]
      const middle = c[Math.floor(c.length / 2)]
      if (c.length > 2 && middle.x - c[0].x > 80 && c[c.length - 1].x - middle.x > 80) {
        labels.push({ date: middle.date, x: middle.x, anchor: 'middle', text: short(middle.date) })
      }
      return labels
    },
    tooltip () {
      return this.hovered === null ? null : this.coords[this.hovered]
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
    formatDate,
    measure () {
      const width = this.$el.clientWidth
      if (width) {
        this.width = Math.max(width, 260)
      }
    },
    formatKg (kg) {
      return kg.toLocaleString('pl-PL', { maximumFractionDigits: 2 })
    },
    x (date) {
      const [min, max] = this.timeRange
      const inner = this.width - this.pad.left - this.pad.right
      return this.pad.left + ((toTime(date) - min) / (max - min)) * inner
    },
    y (kg) {
      const { min, max } = this.kgRange
      const inner = this.height - this.pad.top - this.pad.bottom
      return this.pad.top + (1 - (kg - min) / (max - min)) * inner
    }
  }
}
</script>

<style scoped>
.weight-chart {
  width: 100%;
  height: auto;
  display: block;
}
</style>
