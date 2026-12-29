<template>
  <div>
    <v-btn variant="text" class="mb-4 px-0" to="/main">
      <v-icon start>
        {{ $icons.mdiArrowLeft }}
      </v-icon>
      Wróć do listy
    </v-btn>

    <h1 class="text-h4 mb-4">
      Twoje konto
    </h1>

    <v-progress-linear v-if="loading" indeterminate />
    <v-alert v-else-if="loadError" type="error" density="compact">
      {{ loadError }}
    </v-alert>

    <v-row v-else>
      <v-col cols="12" md="6">
        <v-card class="mb-6">
          <v-card-title>Dane konta</v-card-title>
          <v-card-text>
            <v-form ref="emailForm" @submit.prevent="saveEmail">
              <v-text-field
                :model-value="user.login"
                :prepend-icon="$icons.mdiAccount"
                label="Login"
                hint="Loginu nie można zmienić"
                persistent-hint
                readonly
              />
              <v-text-field
                v-model="email"
                :rules="[emailRule]"
                :prepend-icon="$icons.mdiEmail"
                label="E-mail"
                type="email"
                class="mt-4"
              />
              <v-alert v-if="emailMessage" :type="emailMessage.type" density="compact">
                {{ emailMessage.text }}
              </v-alert>
              <v-btn
                :disabled="email === user.email"
                :loading="savingEmail"
                type="submit"
                color="primary"
              >
                Zapisz e-mail
              </v-btn>
            </v-form>
          </v-card-text>
        </v-card>

        <v-card>
          <v-card-title>Zmiana hasła</v-card-title>
          <v-card-text>
            <v-form ref="passwordForm" v-model="passwordFormValid" @submit.prevent="changePassword">
              <v-text-field
                v-model="currentPassword"
                :rules="[required]"
                label="Obecne hasło"
                type="password"
                autocomplete="current-password"
              />
              <v-text-field
                v-model="newPassword"
                :rules="[required, passwordRule]"
                label="Nowe hasło"
                type="password"
                autocomplete="new-password"
              />
              <v-text-field
                v-model="newPasswordRepeat"
                :rules="[required, v => v === newPassword || 'Hasła nie są takie same']"
                label="Powtórz nowe hasło"
                type="password"
                autocomplete="new-password"
              />
              <v-alert v-if="passwordMessage" :type="passwordMessage.type" density="compact">
                {{ passwordMessage.text }}
              </v-alert>
              <v-btn
                :disabled="!passwordFormValid"
                :loading="savingPassword"
                type="submit"
                color="primary"
              >
                Zmień hasło
              </v-btn>
            </v-form>
            <p class="text-caption mt-3 mb-0">
              Po zmianie hasła zostaniesz wylogowany na innych urządzeniach.
            </p>
          </v-card-text>
        </v-card>
      </v-col>

      <v-col cols="12" md="6">
        <v-card class="mb-6">
          <v-card-title class="avatar-title">
            Avatar
            <v-spacer />
            <UserAvatar :avatar="avatarDraft" :login="user.login" :size="64" />
          </v-card-title>
          <v-card-text>
            <v-chip-group v-model="avatarDraft.style" mandatory active-class="text-primary" class="mb-2" @update:model-value="onStyleChange">
              <v-chip v-for="st in avatarStyles" :key="st.value" :value="st.value" size="small" variant="outlined">
                {{ st.text }}
              </v-chip>
            </v-chip-group>

            <template v-if="avatarDraft.style !== 'initials'">
              <div class="text-caption mb-1">
                {{ avatarDraft.style === 'emoji' ? 'Emoji' : avatarDraft.style === 'pixel' ? 'Postać' : 'Zwierzak' }}
              </div>
              <div class="avatar-grid mb-3">
                <button
                  v-for="opt in valueOptions"
                  :key="opt.value"
                  type="button"
                  class="avatar-option"
                  :class="{ selected: avatarDraft.value === opt.value }"
                  :title="opt.text"
                  @click="avatarDraft = { ...avatarDraft, value: opt.value }"
                >
                  <UserAvatar :avatar="{ ...avatarDraft, value: opt.value }" :login="user.login" :size="36" />
                </button>
              </div>
            </template>
            <p v-else class="text-body-2">
              Pierwsza litera Twojego loginu: <strong>{{ (user.login || '?').charAt(0).toUpperCase() }}</strong>
            </p>

            <div class="text-caption mb-1">
              {{ avatarDraft.style === 'gradient' ? 'Gradient' : avatarDraft.style === 'outline' ? 'Kolor' : 'Tło' }}
            </div>
            <div class="d-flex flex-wrap mb-3">
              <button
                v-for="c in colorOptions"
                :key="c.value"
                type="button"
                class="color-dot"
                :class="{ selected: avatarDraft.color === c.value }"
                :style="{ background: c.css }"
                :title="c.value"
                @click="avatarDraft = { ...avatarDraft, color: c.value }"
              >
                <v-icon v-if="avatarDraft.color === c.value" size="small" color="white">
                  {{ $icons.mdiCheck }}
                </v-icon>
              </button>
            </div>
            <v-alert v-if="avatarMessage" :type="avatarMessage.type" density="compact">
              {{ avatarMessage.text }}
            </v-alert>
            <v-btn
              :disabled="avatarUnchanged"
              :loading="savingAvatar"
              color="primary"
              @click="saveAvatar"
            >
              Zapisz avatar
            </v-btn>
          </v-card-text>
        </v-card>

        <v-card variant="outlined" :style="{ borderColor: $vuetify.theme.current.colors.error }">
          <v-card-title class="text-error">
            Usuń konto
          </v-card-title>
          <v-card-text>
            <p>
              Usunięcie konta jest nieodwracalne. Razem z kontem usuniemy wszystkie
              Twoje zwierzaki, ich zdjęcia, notatki i wydarzenia.
            </p>
            <v-btn color="error" variant="outlined" @click="deleteDialog = true">
              Usuń konto
            </v-btn>
          </v-card-text>
        </v-card>
      </v-col>
    </v-row>

    <v-dialog v-model="deleteDialog" max-width="440">
      <v-card>
        <v-card-title>Na pewno usunąć konto?</v-card-title>
        <v-card-text>
          <p>Wpisz hasło, żeby potwierdzić. Tej operacji nie da się cofnąć.</p>
          <v-form @submit.prevent="deleteAccount">
            <v-text-field
              v-model="deletePassword"
              label="Hasło"
              type="password"
              autocomplete="current-password"
              autofocus
            />
          </v-form>
          <v-alert v-if="deleteError" type="error" density="compact">
            {{ deleteError }}
          </v-alert>
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="deleteDialog = false">
            Anuluj
          </v-btn>
          <v-btn :disabled="!deletePassword" :loading="deleting" color="error" @click="deleteAccount">
            Usuń konto na zawsze
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </div>
</template>

<script>
import { clearSession, setSession } from '~/utils/session'
import { AVATAR_COLORS, AVATAR_EMOJI, AVATAR_GRADIENTS, AVATAR_ICONS, AVATAR_SPRITES, AVATAR_STYLES, DEFAULT_AVATAR, defaultsFor, gradientCss, normalizeAvatar } from '~/utils/avatars'
import { errorMessage } from '~/utils/errorMessage'

// keep in sync with api/users.js
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const MIN_PASSWORD_LENGTH = 6

definePageMeta({ layout: 'newlayout', middleware: 'auth' })

export default {
  name: 'AccountPage',
  setup () {
    useHead({ title: 'Konto' })
  },
  data () {
    return {
      user: {},
      loading: true,
      loadError: '',

      email: '',
      savingEmail: false,
      emailMessage: null,

      passwordFormValid: false,
      currentPassword: '',
      newPassword: '',
      newPasswordRepeat: '',
      savingPassword: false,
      passwordMessage: null,

      avatarStyles: AVATAR_STYLES,
      avatarDraft: { ...DEFAULT_AVATAR },
      savingAvatar: false,
      avatarMessage: null,

      deleteDialog: false,
      deletePassword: '',
      deleting: false,
      deleteError: ''
    }
  },
  computed: {
    avatarUnchanged () {
      const saved = normalizeAvatar(this.user.avatar)
      return ['style', 'value', 'color'].every(k => saved[k] === this.avatarDraft[k])
    },
    // what can be picked for the current style
    valueOptions () {
      switch (this.avatarDraft.style) {
        case 'emoji':
          return AVATAR_EMOJI.map(e => ({ value: e, text: e }))
        case 'pixel':
          return Object.entries(AVATAR_SPRITES).map(([value, s]) => ({ value, text: s.text }))
        default:
          return AVATAR_ICONS
      }
    },
    colorOptions () {
      return this.avatarDraft.style === 'gradient'
        ? Object.keys(AVATAR_GRADIENTS).map(value => ({ value, css: gradientCss(value) }))
        : AVATAR_COLORS.map(value => ({ value, css: value }))
    }
  },
  watch: {
    deleteDialog (open) {
      if (!open) {
        this.deletePassword = ''
        this.deleteError = ''
      }
    }
  },
  async created () {
    try {
      this.user = await this.$api.auth.me()
      this.email = this.user.email
      this.avatarDraft = { ...normalizeAvatar(this.user.avatar) }
    } catch (e) {
      this.loadError = 'Nie udało się pobrać danych konta'
    } finally {
      this.loading = false
    }
  },
  methods: {
    required (v) {
      return !!v || 'Pole wymagane'
    },
    emailRule (v) {
      return !v || EMAIL_PATTERN.test(v) || 'Nieprawidłowy adres e-mail'
    },
    passwordRule (v) {
      return (v || '').length >= MIN_PASSWORD_LENGTH || `Co najmniej ${MIN_PASSWORD_LENGTH} znaków`
    },
    // keep the animal when switching between icon styles, pick sensible defaults otherwise
    onStyleChange (style) {
      const iconStyles = ['icon', 'outline', 'gradient']
      const keepIcon = iconStyles.includes(style) && AVATAR_ICONS.some(i => i.value === this.avatarDraft.value)
      const defaults = defaultsFor(style)
      this.avatarDraft = {
        style,
        value: keepIcon ? this.avatarDraft.value : defaults.value,
        color: (style === 'gradient') === (this.colorIsGradient()) ? this.avatarDraft.color : defaults.color
      }
    },
    colorIsGradient () {
      return Object.keys(AVATAR_GRADIENTS).includes(this.avatarDraft.color)
    },
    async saveAvatar () {
      this.savingAvatar = true
      this.avatarMessage = null
      try {
        this.user = await this.$api.account.updateAvatar(this.avatarDraft)
        setSession(this.user) // the app bar shows it right away
        this.avatarMessage = { type: 'success', text: 'Zapisano avatar' }
      } catch (e) {
        this.avatarMessage = { type: 'error', text: errorMessage(e, 'Nie udało się zapisać avatara') }
      } finally {
        this.savingAvatar = false
      }
    },
    async saveEmail () {
      const { valid } = await this.$refs.emailForm.validate()
      if (!valid) { return }
      this.savingEmail = true
      this.emailMessage = null
      try {
        this.user = await this.$api.account.updateEmail(this.email)
        this.email = this.user.email
        this.emailMessage = { type: 'success', text: 'Zapisano adres e-mail' }
      } catch (e) {
        this.emailMessage = { type: 'error', text: errorMessage(e, 'Nie udało się zapisać adresu e-mail') }
      } finally {
        this.savingEmail = false
      }
    },
    async changePassword () {
      const { valid } = await this.$refs.passwordForm.validate()
      if (!valid) { return }
      this.savingPassword = true
      this.passwordMessage = null
      try {
        await this.$api.account.changePassword(this.currentPassword, this.newPassword)
        this.$refs.passwordForm.reset()
        this.passwordMessage = { type: 'success', text: 'Hasło zostało zmienione' }
      } catch (e) {
        this.passwordMessage = { type: 'error', text: errorMessage(e, 'Nie udało się zmienić hasła') }
      } finally {
        this.savingPassword = false
      }
    },
    async deleteAccount () {
      if (!this.deletePassword) { return }
      this.deleting = true
      this.deleteError = ''
      try {
        await this.$api.account.remove(this.deletePassword)
        clearSession()
        this.$router.push({ name: 'index' })
      } catch (e) {
        this.deleteError = errorMessage(e, 'Nie udało się usunąć konta')
      } finally {
        this.deleting = false
      }
    }
  }
}
</script>

<style scoped>
.avatar-title {
  display: flex;
  align-items: center;
  overflow: visible;
}

.avatar-title .user-avatar {
  flex-shrink: 0;
}

.avatar-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(46px, 1fr));
  gap: 6px;
}

.avatar-option {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 3px;
  border-radius: 50%;
  border: 2px solid transparent;
  cursor: pointer;
  outline: none;
  -webkit-tap-highlight-color: transparent;
}

.avatar-option.selected {
  border-color: var(--v-primary-base, #1976d2);
}

.color-dot {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  margin: 0 8px 8px 0;
  border: 2px solid transparent;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  outline: none;
  overflow: hidden;
  -webkit-tap-highlight-color: transparent;
}

.color-dot.selected {
  box-shadow: 0 0 0 2px var(--v-primary-base);
}
</style>
