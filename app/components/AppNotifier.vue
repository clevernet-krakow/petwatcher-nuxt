<template>
  <div>
    <v-snackbar
      v-if="state.notice"
      :key="state.notice.id"
      :model-value="true"
      :color="state.notice.color"
      :timeout="state.notice.timeout"
      location="bottom"
      class="app-snackbar"
      @update:model-value="state.notice = null"
    >
      {{ state.notice.text }}
      <template v-if="state.notice.action" #actions>
        <v-btn variant="text" @click="runAction">
          {{ state.notice.action.label }}
        </v-btn>
      </template>
    </v-snackbar>

    <v-dialog :model-value="!!state.dialog" max-width="420" persistent>
      <v-card v-if="state.dialog">
        <v-card-title class="text-h6">
          {{ state.dialog.title }}
        </v-card-title>
        <v-card-text v-if="state.dialog.text" class="text-body-1">
          {{ state.dialog.text }}
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="answer(false)">
            Anuluj
          </v-btn>
          <v-btn :color="state.dialog.danger ? 'error' : 'primary'" variant="flat" @click="answer(true)">
            {{ state.dialog.confirmText }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </div>
</template>

<script>
import { uiState } from '~/plugins/ui'

// Renders the global snackbar and confirmation dialog of plugins/ui.js
export default {
  name: 'AppNotifier',
  data () {
    return { state: uiState }
  },
  methods: {
    runAction () {
      const action = this.state.notice && this.state.notice.action
      this.state.notice = null
      if (action) {
        action.run()
      }
    },
    answer (value) {
      const dialog = this.state.dialog
      this.state.dialog = null
      dialog.resolve(value)
    }
  }
}
</script>

<style scoped>
/* above the bottom navigation on phones */
.app-snackbar {
  margin-bottom: 56px;
}
</style>
