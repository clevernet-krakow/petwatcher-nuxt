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
        <v-select
          v-model="form.petkind"
          :items="speciesItems"
          label="Gatunek"
          clearable
          :menu-props="{ maxHeight: 360 }"
        >
          <template #item="{ item }">
            <v-list-item-content>
              <v-list-item-title>
                {{ item.text }}
                <span v-if="item.latin" class="latin">{{ item.latin }}</span>
              </v-list-item-title>
            </v-list-item-content>
          </template>
          <template #selection="{ item }">
            <span>
              {{ item.text }}
              <span v-if="item.latin" class="latin">{{ item.latin }}</span>
            </span>
          </template>
        </v-select>
        <v-combobox
          v-model="form.petbreed"
          :items="breeds"
          :hint="breedHint"
          :menu-props="{ maxHeight: 320 }"
          label="Rasa"
          persistent-hint
        />
        <v-row dense class="mt-2">
          <v-col cols="12" sm="6">
            <v-text-field
              v-model="form.birthdate"
              :rules="[birthdateRule]"
              :max="today"
              label="Data urodzenia"
              type="date"
            />
          </v-col>
          <v-col cols="12" sm="6">
            <v-select
              v-model="form.sex"
              :items="sexes"
              label="Płeć"
              clearable
            />
          </v-col>
          <v-col cols="12" sm="6">
            <v-text-field
              v-model="form.weight"
              :rules="[weightRule]"
              label="Waga"
              type="number"
              min="0"
              step="0.1"
              suffix="kg"
            />
          </v-col>
          <v-col cols="12" sm="6">
            <v-text-field
              v-model="form.chip"
              label="Numer chipa"
              placeholder="15 cyfr"
            />
          </v-col>
        </v-row>
        <v-checkbox
          v-model="form.neutered"
          label="Wykastrowany / wysterylizowana"
          class="mt-0"
          hide-details
        />
        <v-text-field
          v-model="form.gpsDeviceId"
          :rules="[gpsRule]"
          :prepend-icon="$icons.mdiMapMarker"
          label="Lokalizator GPS – IMEI / identyfikator (opcjonalnie)"
          hint="Numer z naklejki lokalizatora albo identyfikator ustawiony w aplikacji Traccar Client"
          persistent-hint
          class="mt-2"
        />
        <v-text-field
          v-model="form.allergies"
          class="mt-4"
          label="Alergie i nietolerancje"
          placeholder="np. kurczak, penicylina"
        />
        <v-text-field
          v-model="form.contactPhone"
          :rules="[phoneRule]"
          label="Telefon kontaktowy (karta ratunkowa)"
          hint="Widoczny po zeskanowaniu kodu QR/NFC z obroży, gdyby zwierzak się zgubił"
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
    <v-alert v-if="error" type="error" dense class="mx-4 mb-0">
      {{ error }}
    </v-alert>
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
import { toIsoDate } from '~/utils/date'
import { MAX_FILE_SIZE, resizeToJpeg } from '~/utils/images'
import { breedsFor, speciesSelectItems } from '~/utils/species'

// profile photo: 800 px is plenty for the card and the details page
const PROFILE_PHOTO_SIZE = 800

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
    },
    // message from the server when saving failed (e.g. tracker already used)
    error: {
      type: String,
      default: ''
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
        allergies: '',
        gpsDeviceId: '',
        birthdate: '',
        sex: null,
        weight: '',
        chip: '',
        contactPhone: '',
        neutered: false,
        ...this.pet
      },
      speciesItems: speciesSelectItems(this.pet && this.pet.petkind),
      sexes: [
        { value: 'male', text: 'Samiec' },
        { value: 'female', text: 'Samica' }
      ],
      today: toIsoDate(),
      // previous species, to tell a real change from the initial value
      lastKind: this.pet ? this.pet.petkind || '' : ''
    }
  },
  computed: {
    previewUrl () {
      return this.newImage || (!this.imageRemoved && this.imageUrl) || null
    },
    breeds () {
      return breedsFor(this.form.petkind)
    },
    breedHint () {
      if (!this.form.petkind) {
        return 'Najpierw wybierz gatunek – podpowiemy rasy'
      }
      return this.breeds.length ? 'Wybierz z listy albo wpisz własną' : 'Wpisz rasę lub odmianę (opcjonalnie)'
    }
  },
  watch: {
    // a breed of the previous species makes no sense for the new one (Owczarek niemiecki -> kot)
    'form.petkind' (kind) {
      const previousBreeds = breedsFor(this.lastKind)
      if (this.form.petbreed && previousBreeds.includes(this.form.petbreed) && !this.breeds.includes(this.form.petbreed)) {
        this.form.petbreed = ''
      }
      this.lastKind = kind || ''
    }
  },
  methods: {
    required (v) {
      return !!(v && v.trim()) || 'Pole wymagane'
    },
    birthdateRule (v) {
      return !v || v <= this.today || 'Data nie może być z przyszłości'
    },
    gpsRule (v) {
      return !v || /^[A-Za-z0-9_-]{3,40}$/.test(v.replace(/\s/g, '')) || 'Same litery, cyfry, - i _ (3–40 znaków)'
    },
    phoneRule (v) {
      return !v || /^[+0-9 ()-]{3,30}$/.test(v) || 'Nieprawidłowy numer telefonu'
    },
    weightRule (v) {
      return v === '' || v === null || (Number(v) > 0 && Number(v) <= 500) || 'Podaj wagę od 0 do 500 kg'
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
        this.newImage = await resizeToJpeg(file, PROFILE_PHOTO_SIZE)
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
      const pet = {
        ...this.form,
        petkind: this.form.petkind || '',
        petbreed: this.form.petbreed || '',
        sex: this.form.sex || '',
        weight: this.form.weight === '' || this.form.weight === null ? '' : Number(this.form.weight)
      }
      this.$emit('save', pet, image)
    }
  }
}
</script>

<style scoped>
.latin {
  font-style: italic;
  opacity: 0.7;
  margin-left: 6px;
}
</style>
