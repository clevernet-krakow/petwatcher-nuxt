<template>
  <div class="donut" :style="{ width: `${size}px`, height: `${size}px` }">
    <svg :width="size" :height="size" :viewBox="`0 0 ${size} ${size}`" role="img" :aria-label="ariaLabel">
      <!-- background ring -->
      <circle
        :cx="c"
        :cy="c"
        :r="r"
        fill="none"
        :stroke="trackColor"
        :stroke-width="thickness"
      />
      <!-- one arc per category: a circle stroke with a dash of the arc's length, rotated to its start -->
      <circle
        v-for="s in segments"
        :key="s.value"
        :cx="c"
        :cy="c"
        :r="r"
        fill="none"
        :stroke="s.color"
        :stroke-width="active === s.value ? thickness + 6 : thickness"
        :stroke-dasharray="`${s.length} ${circumference - s.length}`"
        :transform="`rotate(${s.startAngle - 90} ${c} ${c})`"
        class="segment"
        :class="{ dimmed: active && active !== s.value }"
        @mouseenter="$emit('update:active', s.value)"
        @mouseleave="$emit('update:active', null)"
      >
        <title>{{ s.text }}: {{ formatPLN(s.amount) }} ({{ s.percent }}%)</title>
      </circle>
    </svg>
    <div class="center">
      <template v-if="activeSegment">
        <div class="center-label">
          {{ activeSegment.text }}
        </div>
        <div class="center-value">
          {{ formatPLN(activeSegment.amount) }}
        </div>
        <div class="center-label">
          {{ activeSegment.percent }}%
        </div>
      </template>
      <template v-else>
        <div class="center-label">
          razem
        </div>
        <div class="center-value">
          {{ formatPLN(total) }}
        </div>
      </template>
    </div>
  </div>
</template>

<script>
import { formatPLN } from '~/utils/expenses'

// Donut (ring) chart of expenses per category. Plain SVG, no chart library.
export default {
  name: 'ExpensesDonut',
  props: {
    // [{ value, text, color, amount }]
    items: {
      type: Array,
      required: true
    },
    // category under the pointer (shared with the legend next to the chart, v-model:active)
    active: {
      type: String,
      default: null
    },
    size: {
      type: Number,
      default: 170
    }
  },
  computed: {
    thickness () {
      return Math.round(this.size * 0.16)
    },
    c () {
      return this.size / 2
    },
    r () {
      return (this.size - this.thickness - 8) / 2 // room for the thicker active arc
    },
    circumference () {
      return 2 * Math.PI * this.r
    },
    total () {
      return this.items.reduce((sum, i) => sum + i.amount, 0)
    },
    segments () {
      let angle = 0
      const gap = this.items.length > 1 ? 1.5 : 0 // degrees between arcs
      return this.items.map((item) => {
        const share = this.total ? item.amount / this.total : 0
        const sweep = share * 360
        const seg = {
          ...item,
          percent: Math.round(share * 100),
          startAngle: angle + gap / 2,
          length: Math.max(0, (sweep - gap) / 360) * this.circumference
        }
        angle += sweep
        return seg
      })
    },
    activeSegment () {
      return this.segments.find(s => s.value === this.active) || null
    },
    trackColor () {
      return this.$vuetify.theme.current.dark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)'
    },
    ariaLabel () {
      return 'Wydatki według kategorii: ' + this.segments.map(s => `${s.text} ${s.percent}%`).join(', ')
    }
  },
  methods: {
    formatPLN
  }
}
</script>

<style scoped>
.donut {
  position: relative;
  flex-shrink: 0;
}

.segment {
  cursor: pointer;
  transition: stroke-width 0.15s, opacity 0.15s;
}

.segment.dimmed {
  opacity: 0.35;
}

.center {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  pointer-events: none;
  padding: 0 22%;
}

.center-label {
  font-size: 11px;
  opacity: 0.7;
  line-height: 1.2;
}

.center-value {
  font-size: 15px;
  font-weight: 600;
  line-height: 1.3;
}
</style>
