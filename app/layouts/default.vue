<template>
  <v-app>
    <v-main>
      <v-container>
        <slot />
      </v-container>
    </v-main>
    <AppNotifier />
  </v-app>
</template>

<script>
export default {
  name: 'DefaultLayout'
}
</script>
