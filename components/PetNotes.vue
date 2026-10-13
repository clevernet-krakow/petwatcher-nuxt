<template>
  <v-card>
    <v-alert v-if="error" type="error" dense dismissible class="ma-4 mb-0">
      {{ error }}
    </v-alert>

    <v-tabs v-model="tab" grow>
      <v-tab v-for="t in noteTypes" :key="t.value">
        {{ t.label }} ({{ notesOfType(t.value).length }})
      </v-tab>
    </v-tabs>

    <div class="pa-4">
      <v-form @submit.prevent="addNote">
        <v-textarea
          v-model="newNote"
          :label="`Nowa notatka – ${activeType.label.toLowerCase()}`"
          rows="2"
          auto-grow
          outlined
        />
        <v-btn
          :disabled="!newNote.trim()"
          :loading="savingNote"
          type="submit"
          color="primary"
          depressed
        >
          Dodaj notatkę
        </v-btn>
      </v-form>

      <v-text-field
        v-model="search"
        class="mt-6"
        label="Szukaj w notatkach"
        :prepend-inner-icon="$icons.mdiMagnify"
        clearable
        dense
      />

      <p v-if="!visibleNotes.length" class="mt-2">
        {{ search ? 'Brak notatek pasujących do wyszukiwania.' : 'Brak notatek w tej kategorii.' }}
      </p>
      <v-list>
        <template v-for="n in visibleNotes">
          <v-list-item v-if="editedNote && editedNote.id === n._id" :key="n._id">
            <v-list-item-content>
              <v-form @submit.prevent="saveNote">
                <v-textarea
                  v-model="editedNote.content"
                  label="Treść notatki"
                  rows="2"
                  auto-grow
                  autofocus
                />
                <v-select
                  v-model="editedNote.type"
                  :items="noteTypes"
                  item-text="label"
                  item-value="value"
                  label="Kategoria"
                  dense
                />
                <v-btn
                  :disabled="!editedNote.content.trim()"
                  :loading="savingNote"
                  type="submit"
                  color="primary"
                  small
                  depressed
                >
                  Zapisz
                </v-btn>
                <v-btn text small @click="editedNote = null">
                  Anuluj
                </v-btn>
              </v-form>
            </v-list-item-content>
          </v-list-item>
          <v-list-item v-else :key="n._id">
            <v-list-item-content>
              <v-list-item-title class="text-wrap">
                <span class="pre-line" v-text="n.note.content" />
              </v-list-item-title>
              <v-list-item-subtitle v-if="n.note.createdAt">
                {{ new Date(n.note.createdAt).toLocaleString('pl-PL') }}
                <span v-if="n.note.updatedAt">(edytowano {{ new Date(n.note.updatedAt).toLocaleString('pl-PL') }})</span>
              </v-list-item-subtitle>
            </v-list-item-content>
            <v-list-item-action class="flex-row">
              <v-btn icon small title="Edytuj notatkę" @click="editNote(n)">
                <v-icon small>
                  {{ $icons.mdiPencil }}
                </v-icon>
              </v-btn>
              <v-btn icon small title="Usuń notatkę" @click="deleteNote(n)">
                <v-icon small>
                  {{ $icons.mdiDelete }}
                </v-icon>
              </v-btn>
            </v-list-item-action>
          </v-list-item>
        </template>
      </v-list>
    </div>
  </v-card>
</template>

<script>
import { NOTE_TYPES } from '~/utils/notes'

// A pet's notes: one tab per category, add / search / edit / delete (with „Cofnij”)
export default {
  name: 'PetNotes',
  props: {
    petId: {
      type: String,
      required: true
    }
  },
  data () {
    return {
      notes: [],
      error: '',
      tab: 0,
      search: '',
      newNote: '',
      savingNote: false,
      editedNote: null, // { id, content, type } of the note being edited
      noteTypes: NOTE_TYPES
    }
  },
  computed: {
    activeType () {
      return this.noteTypes[this.tab] || this.noteTypes[0]
    },
    visibleNotes () {
      const query = (this.search || '').toLowerCase()
      return this.notesOfType(this.activeType.value)
        .filter(n => (n.note.content || '').toLowerCase().includes(query))
    }
  },
  created () {
    this.load()
  },
  methods: {
    async load () {
      try {
        this.notes = await this.$api.notes.list(this.petId)
        this.$emit('loaded', this.notes)
      } catch (e) {
        this.error = 'Nie udało się pobrać notatek'
      }
    },
    notesOfType (type) {
      return this.notes.filter(n => n.note.type === type)
    },
    async addNote () {
      this.savingNote = true
      try {
        await this.$api.notes.create({ content: this.newNote, type: this.activeType.value, petid: this.petId })
        this.newNote = ''
        await this.load()
        this.$notify.success('Dodano notatkę')
      } catch (e) {
        this.error = 'Nie udało się dodać notatki'
      } finally {
        this.savingNote = false
      }
    },
    editNote (n) {
      this.editedNote = { id: n._id, content: n.note.content, type: n.note.type }
    },
    async saveNote () {
      this.savingNote = true
      try {
        const { id, content, type } = this.editedNote
        await this.$api.notes.update(id, { content, type })
        this.editedNote = null
        await this.load()
        this.$notify.success('Zapisano notatkę')
      } catch (e) {
        this.error = 'Nie udało się zapisać notatki'
      } finally {
        this.savingNote = false
      }
    },
    deleteNote (n) {
      this.$notify.undoable('Usunięto notatkę', {
        hide: () => { this.notes = this.notes.filter(x => x._id !== n._id) },
        restore: () => this.load(),
        commit: async () => {
          await this.$api.notes.remove(n._id)
          this.$emit('loaded', this.notes)
        }
      })
    }
  }
}
</script>

<style scoped>
.pre-line {
  white-space: pre-line;
}
</style>
