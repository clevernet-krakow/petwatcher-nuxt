<template>
  <div ref="map" class="pet-map" :style="{ height: `${height}px` }" />
</template>

<script>
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

// Leaflet map with OpenStreetMap tiles. Markers are vector circles (no marker images),
// optionally with an accuracy circle and a trail (polyline of past positions).
export default {
  name: 'PetMap',
  props: {
    // [{ id, lat, lon, color, label, popup, accuracy }]
    markers: {
      type: Array,
      default: () => []
    },
    // [[lat, lon], ...] oldest first
    trail: {
      type: Array,
      default: () => []
    },
    trailColor: {
      type: String,
      default: '#1976D2'
    },
    height: {
      type: Number,
      default: 360
    }
  },
  data () {
    return { fitted: false }
  },
  watch: {
    markers: 'redraw',
    trail: 'redraw'
  },
  mounted () {
    this.map = L.map(this.$refs.map, { zoomControl: true }).setView([52.07, 19.48], 6) // Poland until data arrives
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
    }).addTo(this.map)
    this.layer = L.layerGroup().addTo(this.map)
    this.redraw()
    // the map may be created inside a card that's still being laid out
    setTimeout(() => this.map && this.map.invalidateSize(), 200)
  },
  beforeDestroy () {
    if (this.map) {
      this.map.remove()
      this.map = null
    }
  },
  methods: {
    redraw () {
      if (!this.map) {
        return
      }
      this.layer.clearLayers()
      if (this.trail.length > 1) {
        L.polyline(this.trail, { color: this.trailColor, weight: 3, opacity: 0.6 }).addTo(this.layer)
      }
      for (const m of this.markers) {
        if (m.accuracy) {
          L.circle([m.lat, m.lon], { radius: m.accuracy, color: m.color, weight: 1, fillOpacity: 0.1 }).addTo(this.layer)
        }
        const marker = L.circleMarker([m.lat, m.lon], {
          radius: 9, color: '#fff', weight: 2, fillColor: m.color, fillOpacity: 1
        }).addTo(this.layer)
        if (m.label) {
          marker.bindTooltip(m.label, { permanent: true, direction: 'top', offset: [0, -10], className: 'pet-label' })
        }
        if (m.popup) {
          marker.bindPopup(m.popup)
        }
      }
      // zoom to the data once; later refreshes keep the user's view
      if (!this.fitted && this.markers.length) {
        this.fit()
        this.fitted = true
      }
    },
    fit () {
      const points = [...this.markers.map(m => [m.lat, m.lon]), ...this.trail]
      if (!points.length) {
        return
      }
      if (points.length === 1) {
        this.map.setView(points[0], 16)
      } else {
        this.map.fitBounds(points, { padding: [30, 30], maxZoom: 17 })
      }
    }
  }
}
</script>

<style scoped>
.pet-map {
  width: 100%;
  border-radius: 4px;
  z-index: 0; /* keep Leaflet panes under Vuetify dialogs and menus */
}
</style>

<style>
.pet-label {
  font-weight: 600;
  padding: 1px 6px;
}
</style>
