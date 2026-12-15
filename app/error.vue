<template>
  <v-app>
    <v-main>
      <v-container class="text-center py-16">
        <v-icon size="72" color="primary" class="mb-4">
          {{ $icons.mdiPaw }}
        </v-icon>
        <h1 class="mb-4">
          {{ error.statusCode === 404 ? pageNotFound : otherError }}
        </h1>
        <v-btn color="primary" variant="flat" @click="goHome">
          Strona główna
        </v-btn>
      </v-container>
    </v-main>
  </v-app>
</template>

<script>
export default {
  name: 'ErrorPage',
  props: {
    error: {
      type: Object,
      default: null
    }
  },
  data () {
    return {
      pageNotFound: 'Nie ma takiej strony',
      otherError: 'Coś poszło nie tak'
    }
  },
  methods: {
    goHome () {
      clearError({ redirect: '/' })
    }
  }
}
</script>

<style scoped>
h1 {
  font-size: 22px;
}
</style>
