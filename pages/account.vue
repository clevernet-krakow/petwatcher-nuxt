<template>
  <div>
    <v-btn text class="mb-4 px-0" to="/main">
      <v-icon left>
        {{ $icons.mdiArrowLeft }}
      </v-icon>
      Wróć do listy
    </v-btn>

    <h1 class="text-h4 mb-4">
      Twoje konto
    </h1>

    <v-progress-linear v-if="loading" indeterminate />
    <v-alert v-else-if="loadError" type="error" dense>
      {{ loadError }}
    </v-alert>

    <v-row v-else>
      <v-col cols="12" md="6">
        <v-card class="mb-6">
          <v-card-title>Dane konta</v-card-title>
          <v-card-text>
            <v-form ref="emailForm" @submit.prevent="saveEmail">
              <v-text-field
                :value="user.login"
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
              <v-alert v-if="emailMessage" :type="emailMessage.type" dense>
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
              <v-alert v-if="passwordMessage" :type="passwordMessage.type" dense>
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
          <v-card-title>
            Avatar
            <v-spacer />
            <UserAvatar :avatar="avatarDraft" :size="56" />
          </v-card-title>
          <v-card-text>
            <div class="text-caption mb-1">
              Zwierzak
            </div>
            <div class="avatar-grid mb-3">
              <v-btn
                v-for="a in avatarIcons"
                :key="a.value"
                :title="a.text"
                :outlined="avatarDraft.icon === a.value"
                :color="avatarDraft.icon === a.value ? 'primary' : undefined"
                icon
                @click="avatarDraft = { ...avatarDraft, icon: a.value }"
              >
                <v-icon>{{ $icons[a.icon] }}</v-icon>
              </v-btn>
            </div>
            <div class="text-caption mb-1">
              Kolor
            </div>
            <div class="d-flex flex-wrap mb-3">
              <button
                v-for="c in avatarColors"
                :key="c"
                type="button"
                class="color-dot"
                :class="{ selected: avatarDraft.color === c }"
                :style="{ background: c }"
                :title="c"
                @click="avatarDraft = { ...avatarDraft, color: c }"
              >
                <v-icon v-if="avatarDraft.color === c" small dark>
                  {{ $icons.mdiCheck }}
                </v-icon>
              </button>
            </div>
            <v-alert v-if="avatarMessage" :type="avatarMessage.type" dense>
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

        <v-card outlined :style="{ borderColor: $vuetify.theme.currentTheme.error }">
          <v-card-title class="error--text">
            Usuń konto
          </v-card-title>
          <v-card-text>
            <p>
              Usunięcie konta jest nieodwracalne. Razem z kontem usuniemy wszystkie
              Twoje zwierzaki, ich zdjęcia, notatki i wydarzenia.
            </p>
            <v-btn color="error" outlined @click="deleteDialog = true">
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
          <v-alert v-if="deleteError" type="error" dense>
            {{ deleteError }}
          </v-alert>
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn text @click="deleteDialog = false">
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
import { AVATAR_COLORS, AVATAR_ICONS, DEFAULT_AVATAR } from '~/utils/avatars'

// keep in sync with api/users.js
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const MIN_PASSWORD_LENGTH = 6

const errorText = (e, fallback) => (e.response && e.response.data && e.response.data.error) || fallback

export default {
  name: 'AccountPage',
  layout: 'newlayout',
  middleware: 'auth',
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

      avatarIcons: AVATAR_ICONS,
      avatarColors: AVATAR_COLORS,
      avatarDraft: { ...DEFAULT_AVATAR },
      savingAvatar: false,
      avatarMessage: null,

      deleteDialog: false,
      deletePassword: '',
      deleting: false,
      deleteError: ''
    }
  },
  head: {
    title: 'Konto'
  },
  computed: {
    avatarUnchanged () {
      const saved = this.user.avatar || DEFAULT_AVATAR
      return saved.icon === this.avatarDraft.icon && saved.color === this.avatarDraft.color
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
      this.avatarDraft = { ...(this.user.avatar || DEFAULT_AVATAR) }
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
    async saveAvatar () {
      this.savingAvatar = true
      this.avatarMessage = null
      try {
        this.user = await this.$api.account.updateAvatar(this.avatarDraft)
        setSession(this.user) // the app bar shows it right away
        this.avatarMessage = { type: 'success', text: 'Zapisano avatar' }
      } catch (e) {
        this.avatarMessage = { type: 'error', text: errorText(e, 'Nie udało się zapisać avatara') }
      } finally {
        this.savingAvatar = false
      }
    },
    async saveEmail () {
      if (!this.$refs.emailForm.validate()) { return }
      this.savingEmail = true
      this.emailMessage = null
      try {
        this.user = await this.$api.account.updateEmail(this.email)
        this.email = this.user.email
        this.emailMessage = { type: 'success', text: 'Zapisano adres e-mail' }
      } catch (e) {
        this.emailMessage = { type: 'error', text: errorText(e, 'Nie udało się zapisać adresu e-mail') }
      } finally {
        this.savingEmail = false
      }
    },
    async changePassword () {
      if (!this.$refs.passwordForm.validate()) { return }
      this.savingPassword = true
      this.passwordMessage = null
      try {
        await this.$api.account.changePassword(this.currentPassword, this.newPassword)
        this.$refs.passwordForm.reset()
        this.passwordMessage = { type: 'success', text: 'Hasło zostało zmienione' }
      } catch (e) {
        this.passwordMessage = { type: 'error', text: errorText(e, 'Nie udało się zmienić hasła') }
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
        this.deleteError = errorText(e, 'Nie udało się usunąć konta')
      } finally {
        this.deleting = false
      }
    }
  }
}
</script>

<style scoped>
.avatar-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(44px, 1fr));
  gap: 4px;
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
}

.color-dot.selected {
  border-color: #fff;
}
</style>
