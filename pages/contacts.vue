<template>
  <div>
    <v-btn text class="mb-4 px-0" to="/main">
      <v-icon left>
        {{ $icons.mdiArrowLeft }}
      </v-icon>
      Wróć do listy
    </v-btn>

    <h1 class="text-h4 mb-4">
      Kontakty
    </h1>

    <ContactsManager title="Wszystkie kontakty" grouped />
  </div>
</template>

<script>
export default {
  name: 'ContactsPage',
  layout: 'newlayout',
  middleware: 'auth',
  head: {
    title: 'Kontakty'
  }
}
</script>
