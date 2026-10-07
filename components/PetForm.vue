<template>
  <v-card>
    <v-card-title>{{ pet ? 'Edytuj zwierzaka' : 'Nowy zwierzak' }}</v-card-title>
    <v-card-text>
      <v-form ref="form" v-model="valid" @submit.prevent="submit">
        <v-text-field
          v-model="form.petname"
          :rules="[required]"
          label="Imię"
          autofocus
        />
        <v-text-field
          v-model="form.petkind"
          label="Gatunek"
          placeholder="np. pies, kot"
        />
        <v-combobox
          v-model="form.petbreed"
          :items="breeds"
          label="Rasa"
          hint="Wybierz z listy albo wpisz własną"
          persistent-hint
        />
        <v-textarea
          v-model="form.petinfo"
          label="Informacje"
          placeholder="Kilka słów o Twoim przyjacielu"
          rows="3"
          auto-grow
        />
        <v-file-input
          v-model="imageFile"
          :error-messages="imageError"
          accept="image/*"
          label="Zdjęcie"
          :prepend-icon="$icons.mdiCamera"
          @change="onImageSelected"
        />
        <v-progress-linear v-if="processingImage" indeterminate class="mb-2" />
        <div v-if="previewUrl" class="d-flex align-center">
          <v-img :src="previewUrl" max-height="120" max-width="160" contain />
          <v-btn text small color="error" @click="removeImage">
            Usuń zdjęcie
          </v-btn>
        </div>
        <!-- hidden submit so Enter in a text field saves the form -->
        <button type="submit" hidden />
      </v-form>
    </v-card-text>
    <v-card-actions>
      <v-spacer />
      <v-btn text @click="$emit('cancel')">
        Anuluj
      </v-btn>
      <v-btn :disabled="!valid || processingImage" :loading="saving" color="primary" @click="submit">
        Zapisz
      </v-btn>
    </v-card-actions>
  </v-card>
</template>

<script>
// Photos are scaled down in the browser before upload: a phone photo (several MB)
// becomes a ~50-150 KB JPEG, which is plenty for the card and details page.
const MAX_FILE_SIZE = 20 * 1024 * 1024
const MAX_IMAGE_DIMENSION = 800
const JPEG_QUALITY = 0.82

function loadImage (file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Cannot read image'))
    }
    img.src = url
  })
}

async function resizeToJpeg (file) {
  const img = await loadImage(file)
  const scale = Math.min(1, MAX_IMAGE_DIMENSION / Math.max(img.naturalWidth, img.naturalHeight))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(img.naturalWidth * scale)
  canvas.height = Math.round(img.naturalHeight * scale)
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#fff' // transparent PNGs would turn black in JPEG
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', JPEG_QUALITY)
}

export default {
  name: 'PetForm',
  props: {
    // existing pet data when editing, null when adding
    pet: {
      type: Object,
      default: null
    },
    // current photo of the edited pet
    imageUrl: {
      type: String,
      default: null
    },
    saving: {
      type: Boolean,
      default: false
    }
  },
  data () {
    return {
      valid: false,
      imageError: '',
      imageFile: null,
      processingImage: false,
      newImage: null, // data URL of a newly chosen (resized) photo
      imageRemoved: false,
      form: {
        petname: '',
        petkind: '',
        petbreed: '',
        petinfo: '',
        ...this.pet
      },
      breeds: ['Jamnik', 'Spaniel', 'Wilczur', 'Beagle', 'Owczarek niemiecki', 'Kundelek', 'Kot europejski']
    }
  },
  computed: {
    previewUrl () {
      return this.newImage || (!this.imageRemoved && this.imageUrl) || null
    }
  },
  methods: {
    required (v) {
      return !!(v && v.trim()) || 'Pole wymagane'
    },
    async onImageSelected (file) {
      this.imageError = ''
      if (!file) { // cleared with the input's ✕ icon
        this.removeImage()
        return
      }
      if (file.size > MAX_FILE_SIZE) {
        this.imageError = 'Plik jest za duży (max 20 MB)'
        return
      }
      this.processingImage = true
      try {
        this.newImage = await resizeToJpeg(file)
      } catch (e) {
        this.imageError = 'Nie udało się odczytać zdjęcia'
      } finally {
        this.processingImage = false
      }
    },
    removeImage () {
      this.newImage = null
      this.imageRemoved = true
      this.imageFile = null
      this.imageError = ''
    },
    submit () {
      if (!this.$refs.form.validate()) {
        return
      }
      // image: new data URL, null = remove, undefined = keep the current one
      let image
      if (this.newImage) {
        image = this.newImage
      } else if (this.imageRemoved) {
        image = null
      }
      this.$emit('save', { ...this.form, petbreed: this.form.petbreed || '' }, image)
    }
  }
}
</script>
