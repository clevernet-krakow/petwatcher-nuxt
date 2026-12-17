<template>
  <v-card class="mb-6">
    <v-card-title>
      <v-icon start color="primary">
        {{ $icons.mdiImageMultiple }}
      </v-icon>
      Galeria
      <span v-if="photos.length" class="text-body-2 text-grey ml-2">{{ photos.length }}</span>
      <v-spacer />
      <v-btn color="primary" size="small" :loading="uploading" @click="$refs.fileInput.click()">
        <v-icon start size="small">
          {{ $icons.mdiPlus }}
        </v-icon>
        Dodaj zdjęcia
      </v-btn>
      <input
        ref="fileInput"
        type="file"
        accept="image/*"
        multiple
        hidden
        @change="onFilesSelected"
      >
    </v-card-title>
    <v-card-text>
      <v-alert v-if="error" type="error" density="compact" closable>
        {{ error }}
      </v-alert>
      <div v-if="uploading" class="mb-3">
        <div class="text-body-2 mb-1">
          Dodawanie zdjęć {{ uploadDone }} / {{ uploadTotal }}…
        </div>
        <v-progress-linear :model-value="(uploadDone / uploadTotal) * 100" />
      </div>

      <v-progress-linear v-if="loading" indeterminate />
      <p v-else-if="!photos.length && !uploading" class="mb-0">
        Brak zdjęć. Dodaj kilka – możesz wybrać wiele plików naraz.
      </p>
      <v-row v-else dense>
        <v-col
          v-for="(photo, i) in visiblePhotos"
          :key="photo._id"
          cols="4"
          sm="3"
          md="2"
        >
          <v-img
            :src="photo.thumbUrl"
            :alt="photo.caption || 'Zdjęcie'"
            aspect-ratio="1"
            class="thumb"
            @click="open(i)"
          />
        </v-col>
      </v-row>
      <v-btn
        v-if="photos.length > visibleCount"
        variant="text"
        size="small"
        class="mt-2"
        @click="showAll = !showAll"
      >
        {{ showAll ? 'Pokaż mniej' : `Pokaż wszystkie (${photos.length})` }}
      </v-btn>
    </v-card-text>

    <!-- lightbox -->
    <v-dialog v-model="viewer" max-width="1100" :fullscreen="isXsOnly">
      <v-card v-if="current" class="viewer">
        <div
          class="viewer-image"
          @touchstart.passive="onTouchStart"
          @touchend.passive="onTouchEnd"
        >
          <img :src="current.url" :alt="current.caption || 'Zdjęcie'">
          <v-btn
            v-if="photos.length > 1"
            icon
            size="small"
            class="nav nav-prev"
            title="Poprzednie (←)"
            @click="step(-1)"
          >
            <v-icon>{{ $icons.mdiChevronLeft }}</v-icon>
          </v-btn>
          <v-btn
            v-if="photos.length > 1"
            icon
            size="small"
            class="nav nav-next"
            title="Następne (→)"
            @click="step(1)"
          >
            <v-icon>{{ $icons.mdiChevronRight }}</v-icon>
          </v-btn>
        </div>

        <v-card-text class="pt-3">
          <template v-if="editing">
            <v-row dense>
              <v-col cols="12" sm="8">
                <v-text-field v-model="editForm.caption" label="Podpis" counter="300" density="compact" autofocus />
              </v-col>
              <v-col cols="12" sm="4">
                <v-text-field v-model="editForm.takenAt" :max="today" label="Data zdjęcia" type="date" density="compact" />
              </v-col>
            </v-row>
            <v-btn color="primary" size="small" :loading="saving" @click="saveMeta">
              Zapisz
            </v-btn>
            <v-btn variant="text" size="small" @click="editing = false">
              Anuluj
            </v-btn>
          </template>
          <div v-else class="d-flex flex-wrap align-center">
            <div class="mr-4">
              <div class="text-body-1">
                {{ current.caption || 'Bez podpisu' }}
              </div>
              <div class="text-caption text-grey">
                {{ current.takenAt ? formatDate(current.takenAt) : '' }}
                · {{ index + 1 }} / {{ photos.length }}
              </div>
            </div>
            <v-spacer />
            <v-btn variant="text" size="small" @click="startEdit">
              <v-icon start size="small">
                {{ $icons.mdiPencil }}
              </v-icon>
              Podpis
            </v-btn>
            <v-btn variant="text" size="small" :loading="settingProfile" @click="setProfile">
              <v-icon start size="small">
                {{ $icons.mdiStar }}
              </v-icon>
              Zdjęcie główne
            </v-btn>
            <v-btn variant="text" size="small" color="error" @click="remove">
              <v-icon start size="small">
                {{ $icons.mdiDelete }}
              </v-icon>
              Usuń
            </v-btn>
            <v-btn icon size="small" title="Zamknij (Esc)" @click="viewer = false">
              <v-icon>{{ $icons.mdiClose }}</v-icon>
            </v-btn>
          </div>
          <div v-if="message" class="text-caption text-success mt-1">
            {{ message }}
          </div>
        </v-card-text>
      </v-card>
    </v-dialog>
  </v-card>
</template>

<script>
import { vuetify } from '~/plugins/vuetify.js'
import { formatDate, toIsoDate } from '~/utils/date'
import { MAX_FILE_SIZE, resizeWithThumbnail } from '~/utils/images'

const VISIBLE_COUNT = 12
const SWIPE_MIN_PX = 50

export default {
  name: 'PhotoGallery',
  props: {
    petId: {
      type: String,
      required: true
    }
  },
  data () {
    return {
      photos: [],
      loading: true,
      error: '',
      uploading: false,
      uploadDone: 0,
      uploadTotal: 0,
      showAll: false,
      visibleCount: VISIBLE_COUNT,
      viewer: false,
      index: 0,
      editing: false,
      editForm: {},
      saving: false,
      settingProfile: false,
      message: '',
      today: toIsoDate(),
      touchX: null
    }
  },
  computed: {
    isXsOnly () {
      return vuetify.display.xs.value
    },
    visiblePhotos () {
      return this.showAll ? this.photos : this.photos.slice(0, VISIBLE_COUNT)
    },
    current () {
      return this.photos[this.index] || null
    }
  },
  watch: {
    viewer (open) {
      this.editing = false
      this.message = ''
      if (open) {
        window.addEventListener('keydown', this.onKey)
      } else {
        window.removeEventListener('keydown', this.onKey)
      }
    }
  },
  created () {
    this.load()
  },
  beforeUnmount () {
    window.removeEventListener('keydown', this.onKey)
  },
  methods: {
    formatDate,
    async load () {
      try {
        this.photos = await this.$api.photos.list(this.petId)
      } catch (e) {
        this.error = 'Nie udało się pobrać zdjęć'
      } finally {
        this.loading = false
      }
    },
    // several files at once: resized and uploaded one by one, so a big batch doesn't hog memory
    async onFilesSelected (event) {
      const files = [...event.target.files]
      event.target.value = '' // allow choosing the same files again
      if (!files.length) {
        return
      }
      this.error = ''
      this.uploading = true
      this.uploadDone = 0
      this.uploadTotal = files.length
      const failed = []
      for (const file of files) {
        try {
          if (file.size > MAX_FILE_SIZE) {
            throw new Error('too big')
          }
          const { full, thumb } = await resizeWithThumbnail(file)
          // the file's modification time is usually when the photo was taken
          const takenAt = file.lastModified ? toIsoDate(new Date(file.lastModified)) : ''
          await this.$api.photos.upload({ petid: this.petId, image: full, thumb, takenAt: takenAt <= this.today ? takenAt : '' })
        } catch (e) {
          failed.push(file.name)
        }
        this.uploadDone++
      }
      this.uploading = false
      if (failed.length) {
        this.error = `Nie udało się dodać: ${failed.join(', ')}`
      }
      await this.load()
    },
    open (i) {
      this.index = i
      this.viewer = true
    },
    step (delta) {
      const n = this.photos.length
      this.index = (this.index + delta + n) % n
      this.editing = false
      this.message = ''
    },
    // keys work wherever the focus is (Vuetify's own Esc only works with focus inside the dialog)
    onKey (e) {
      if (e.key === 'Escape') {
        this.viewer = false
        return
      }
      if (this.editing) {
        return
      }
      if (e.key === 'ArrowLeft') {
        this.step(-1)
      } else if (e.key === 'ArrowRight') {
        this.step(1)
      }
    },
    onTouchStart (e) {
      this.touchX = e.changedTouches[0].clientX
    },
    onTouchEnd (e) {
      if (this.touchX === null || this.photos.length < 2) {
        return
      }
      const dx = e.changedTouches[0].clientX - this.touchX
      this.touchX = null
      if (Math.abs(dx) >= SWIPE_MIN_PX) {
        this.step(dx < 0 ? 1 : -1)
      }
    },
    startEdit () {
      this.editForm = { caption: this.current.caption, takenAt: this.current.takenAt }
      this.editing = true
    },
    async saveMeta () {
      this.saving = true
      try {
        const { caption, takenAt } = this.editForm
        await this.$api.photos.update(this.current._id, { caption: (caption || '').trim(), takenAt: takenAt || '' })
        const id = this.current._id
        await this.load()
        this.index = Math.max(0, this.photos.findIndex(p => p._id === id)) // the order may change with the date
        this.editing = false
      } catch (e) {
        this.error = 'Nie udało się zapisać podpisu'
      } finally {
        this.saving = false
      }
    },
    async setProfile () {
      this.settingProfile = true
      try {
        await this.$api.photos.setProfile(this.current._id)
        this.message = 'Ustawiono jako zdjęcie główne'
        this.$emit('profile-changed')
      } catch (e) {
        this.error = 'Nie udało się ustawić zdjęcia głównego'
      } finally {
        this.settingProfile = false
      }
    },
    async remove () {
      const confirmed = await this.$confirm({ title: 'Usunąć to zdjęcie?', confirmText: 'Usuń', danger: true })
      if (!confirmed) {
        return
      }
      try {
        await this.$api.photos.remove(this.current._id)
        await this.load()
        this.$notify.success('Usunięto zdjęcie')
        if (!this.photos.length) {
          this.viewer = false
        } else {
          this.index = Math.min(this.index, this.photos.length - 1)
        }
      } catch (e) {
        this.error = 'Nie udało się usunąć zdjęcia'
      }
    }
  }
}
</script>

<style scoped>
.thumb {
  cursor: pointer;
  border-radius: 4px;
}

.viewer-image {
  position: relative;
  background: #000;
  display: flex;
  align-items: center;
  justify-content: center;
}

.viewer-image img {
  display: block;
  max-width: 100%;
  max-height: 75vh;
  object-fit: contain;
}

/* phone: fullscreen dialog - the photo takes the space above the caption bar */
@media (max-width: 599px) {
  .viewer {
    display: flex;
    flex-direction: column;
    height: 100%;
  }

  .viewer-image {
    flex: 1;
  }
}

.nav {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  opacity: 0.85;
}

.nav-prev {
  left: 12px;
}

.nav-next {
  right: 12px;
}
</style>
