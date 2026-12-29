<template>
  <v-img v-if="src" :src="src" :height="height" :min-height="minHeight" />
  <div
    v-else
    class="pet-placeholder d-flex align-center justify-center"
    :style="{ height: px(height), minHeight: px(minHeight), background: tint }"
    title="Brak zdjęcia"
  >
    <v-avatar :size="iconSize * 1.6" :color="color">
      <v-icon :size="iconSize" color="white">
        {{ $icons[speciesIcon(kind)] }}
      </v-icon>
    </v-avatar>
  </div>
</template>

<script>
import { speciesIcon } from '~/utils/species'

// Pet photo, or the species icon on the pet's colour when the pet has none
export default {
  name: 'PetPhoto',
  props: {
    src: {
      type: String,
      default: ''
    },
    height: {
      type: [String, Number],
      default: undefined
    },
    minHeight: {
      type: [String, Number],
      default: undefined
    },
    // pet.petkind - picks the icon
    kind: {
      type: String,
      default: ''
    },
    color: {
      type: String,
      default: '#00897B'
    },
    iconSize: {
      type: Number,
      default: 56
    }
  },
  computed: {
    // the pet colour, very light, as the background
    tint () {
      return /^#[0-9a-f]{6}$/i.test(this.color) ? `${this.color}22` : 'rgba(128, 128, 128, 0.15)'
    }
  },
  methods: {
    speciesIcon,
    px: v => (v === undefined ? undefined : /^\d+$/.test(String(v)) ? `${v}px` : v)
  }
}
</script>

<style scoped>
.pet-placeholder {
  width: 100%;
}
</style>
