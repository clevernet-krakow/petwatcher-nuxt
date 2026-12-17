<template>
  <v-card class="mb-6">
    <v-card-title>
      <v-icon start color="primary">
        {{ $icons.mdiCardAccountPhone }}
      </v-icon>
      {{ title }}
      <v-spacer />
      <v-btn color="primary" size="small" @click="openForm(null)">
        <v-icon start size="small">
          {{ $icons.mdiPlus }}
        </v-icon>
        Dodaj kontakt
      </v-btn>
    </v-card-title>
    <v-card-text>
      <v-alert v-if="error" type="error" density="compact" closable>
        {{ error }}
      </v-alert>
      <v-progress-linear v-if="loading" indeterminate />
      <p v-else-if="!contacts.length" class="mb-0">
        Brak kontaktów. Dodaj weterynarza, groomera albo hotel – telefon będzie pod ręką.
      </p>

      <template v-else>
        <div v-for="group in groups" :key="group.type.value" class="mb-2">
          <v-list-subheader v-if="grouped" class="px-0">
            {{ group.type.plural }}
          </v-list-subheader>
          <v-list density="compact" class="py-0">
            <v-list-item v-for="c in group.items" :key="c._id" class="px-0 align-start">
              <template #prepend>
                <v-icon :title="contactType(c.contact.type).text" class="mt-3 mr-2">
                  {{ $icons[contactType(c.contact.type).icon] }}
                </v-icon>
              </template>
              <template #title>
                <span class="text-wrap">
                  <strong>{{ c.contact.name }}</strong>
                  <span v-if="!grouped" class="text-grey text-caption"> · {{ contactType(c.contact.type).text }}</span>
                </span>
              </template>
              <template #subtitle>
                <div class="text-body-2 mt-1 text-wrap">
                  <div v-if="c.contact.phone">
                    <v-icon size="small" class="mr-2 detail-icon">
                      {{ $icons.mdiPhone }}
                    </v-icon>
                    <a :href="telHref(c.contact.phone)">{{ c.contact.phone }}</a>
                  </div>
                  <div v-if="c.contact.email">
                    <v-icon size="small" class="mr-2 detail-icon">
                      {{ $icons.mdiEmail }}
                    </v-icon>
                    <a :href="`mailto:${c.contact.email}`">{{ c.contact.email }}</a>
                  </div>
                  <div v-if="c.contact.address">
                    <v-icon size="small" class="mr-2 detail-icon">
                      {{ $icons.mdiMapMarker }}
                    </v-icon>
                    <a :href="mapsHref(c.contact.address)" target="_blank" rel="noopener">{{ c.contact.address }}</a>
                  </div>
                  <div v-if="c.contact.notes" class="text-grey text-caption pre-line">
                    {{ c.contact.notes }}
                  </div>
                  <div v-if="showPets" class="mt-1">
                    <v-chip v-if="c.contact.allPets" size="x-small">
                      wszystkie zwierzaki
                    </v-chip>
                    <v-chip v-else-if="!c.contact.petids.length" size="x-small" variant="outlined">
                      bez zwierzaka
                    </v-chip>
                    <v-chip
                      v-for="id in c.contact.petids"
                      :key="id"
                      :color="petColor(id)"
                      class="mr-1 text-white"
                      size="x-small"
                    >
                      {{ petName(id) }}
                    </v-chip>
                  </div>
                </div>
              </template>
              <template #append>
                <v-btn icon size="small" title="Edytuj kontakt" @click="openForm(c)">
                  <v-icon size="small">
                    {{ $icons.mdiPencil }}
                  </v-icon>
                </v-btn>
                <v-btn icon size="small" title="Usuń kontakt" @click="remove(c)">
                  <v-icon size="small">
                    {{ $icons.mdiDelete }}
                  </v-icon>
                </v-btn>
              </template>
            </v-list-item>
          </v-list>
        </div>
      </template>
    </v-card-text>

    <v-dialog v-model="dialog" max-width="520">
      <v-card v-if="dialog">
        <v-card-title>{{ form.id ? 'Edytuj kontakt' : 'Nowy kontakt' }}</v-card-title>
        <v-card-text>
          <v-form ref="form" v-model="valid" @submit.prevent="save">
            <v-select
              v-model="form.type"
              :items="types"
              item-title="text"
              item-value="value"
              label="Rodzaj"
            />
            <v-text-field
              v-model="form.name"
              :rules="[required]"
              label="Nazwa"
              placeholder="np. Przychodnia Pod Lipami, dr Nowak"
              autofocus
            />
            <v-text-field
              v-model="form.phone"
              :rules="[phoneRule]"
              :prepend-icon="$icons.mdiPhone"
              label="Telefon"
              type="tel"
            />
            <v-text-field
              v-model="form.email"
              :rules="[emailRule]"
              :prepend-icon="$icons.mdiEmail"
              label="E-mail"
              type="email"
            />
            <v-textarea
              v-model="form.address"
              :prepend-icon="$icons.mdiMapMarker"
              label="Adres"
              rows="2"
              auto-grow
            />
            <v-select
              v-model="form.petids"
              :items="petOptions"
              item-title="text"
              item-value="value"
              label="Dla zwierzaków"
              hint="Nic nie zaznaczone = wszystkie zwierzaki"
              persistent-hint
              multiple
              chips
              closable-chips
            />
            <v-textarea
              v-model="form.notes"
              class="mt-2"
              label="Uwagi"
              placeholder="np. godziny otwarcia, dyżury, cennik"
              rows="2"
              auto-grow
            />
          </v-form>
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="dialog = false">
            Anuluj
          </v-btn>
          <v-btn :disabled="!valid" :loading="saving" color="primary" @click="save">
            Zapisz
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </v-card>
</template>

<script>
import { CONTACT_TYPES, contactType, mapsHref, telHref } from '~/utils/contacts'
import { errorMessage } from '~/utils/errorMessage'
import { petColor, petName } from '~/utils/petColors'

// keep in sync with api/routes/contacts.js
const PHONE_PATTERN = /^[+0-9 ()-]{3,30}$/
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export default {
  name: 'ContactsManager',
  props: {
    // pet page: that pet's contacts (plus general ones); new contacts preselect it
    petId: {
      type: String,
      default: null
    },
    title: {
      type: String,
      default: 'Kontakty'
    },
    // group the list by contact type (contacts page)
    grouped: {
      type: Boolean,
      default: false
    }
  },
  data () {
    return {
      contacts: [],
      pets: [],
      loading: true,
      error: '',
      dialog: false,
      valid: false,
      saving: false,
      form: {},
      types: CONTACT_TYPES
    }
  },
  computed: {
    petOptions () {
      return this.pets.map(p => ({ value: p._id, text: p.pet.petname }))
    },
    showPets () {
      return this.pets.length > 1 || !this.petId
    },
    groups () {
      if (!this.grouped) {
        return [{ type: { value: 'all' }, items: this.contacts }]
      }
      return CONTACT_TYPES
        .map(type => ({ type, items: this.contacts.filter(c => c.contact.type === type.value) }))
        .filter(g => g.items.length)
    }
  },
  created () {
    this.load()
  },
  methods: {
    contactType,
    telHref,
    mapsHref,
    petColor (id) {
      return petColor(this.pets, id)
    },
    petName (id) {
      return petName(this.pets, id) || '?'
    },
    required (v) {
      return !!(v && v.trim()) || 'Pole wymagane'
    },
    phoneRule (v) {
      return !v || PHONE_PATTERN.test(v.trim()) || 'Nieprawidłowy numer telefonu'
    },
    emailRule (v) {
      return !v || EMAIL_PATTERN.test(v.trim()) || 'Nieprawidłowy adres e-mail'
    },
    async load () {
      try {
        [this.contacts, this.pets] = await Promise.all([
          this.$api.contacts.list(this.petId || undefined),
          this.$api.pets.list()
        ])
      } catch (e) {
        this.error = 'Nie udało się pobrać kontaktów'
      } finally {
        this.loading = false
      }
    },
    openForm (c) {
      this.form = c
        ? { id: c._id, ...c.contact, petids: [...c.contact.petids] }
        : { id: null, type: 'vet', name: '', phone: '', email: '', address: '', notes: '', petids: this.petId ? [this.petId] : [] }
      this.dialog = true
    },
    async save () {
      const { valid } = await this.$refs.form.validate()
      if (!valid) {
        return
      }
      const f = this.form
      const contact = {
        type: f.type,
        name: f.name.trim(),
        phone: (f.phone || '').trim(),
        email: (f.email || '').trim(),
        address: (f.address || '').trim(),
        notes: (f.notes || '').trim(),
        petids: f.petids
      }
      this.saving = true
      this.error = ''
      try {
        if (f.id) {
          await this.$api.contacts.update(f.id, contact)
        } else {
          await this.$api.contacts.create(contact)
        }
        this.dialog = false
        await this.load()
      } catch (e) {
        this.error = errorMessage(e, 'Nie udało się zapisać kontaktu')
      } finally {
        this.saving = false
      }
    },
    remove (c) {
      this.$notify.undoable(`Usunięto kontakt „${c.contact.name}”`, {
        hide: () => { this.contacts = this.contacts.filter(x => x._id !== c._id) },
        restore: () => this.load(),
        commit: () => this.$api.contacts.remove(c._id)
      })
    }
  }
}
</script>

<style scoped>
.pre-line {
  white-space: pre-line;
}

.detail-icon {
  opacity: 0.7;
}

/* long e-mails / addresses wrap instead of being cut off on phones */
a {
  word-break: break-word;
  overflow-wrap: anywhere;
}
</style>
