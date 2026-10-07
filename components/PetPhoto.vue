<template>
  <v-img v-if="src" :src="src" :height="height" :min-height="minHeight" />
  <v-sheet
    v-else
    :height="height"
    :min-height="minHeight"
    color="grey darken-3"
    class="d-flex align-center justify-center"
    title="Brak zdjęcia"
  >
    <v-icon size="72" color="grey">
      {{ $icons.mdiPaw }}
    </v-icon>
  </v-sheet>
</template>

<script>
// Pet photo, or a neutral paw placeholder when the pet has none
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
    }
  }
}
</script>
