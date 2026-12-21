<template>
  <div class="card-page">
    <div class="toolbar no-print">
      <NuxtLink :to="`/pets/${petId}`" class="back">
        ← Wróć do zwierzaka
      </NuxtLink>
      <button type="button" class="print-btn" :disabled="loading || !pet" @click="print">
        Drukuj / zapisz PDF
      </button>
    </div>
    <p class="hint no-print">
      Żeby zapisać PDF, wybierz w oknie drukowania „Zapisz jako PDF” (albo „Microsoft Print to PDF”).
    </p>

    <p v-if="loading" class="status">
      Wczytywanie…
    </p>
    <p v-else-if="!pet" class="status">
      Nie znaleziono zwierzaka.
    </p>

    <article v-else class="sheet">
      <header class="sheet-header">
        <img v-if="imageUrl" :src="imageUrl" alt="" class="photo">
        <div>
          <div class="doc-title">
            Karta zdrowia
          </div>
          <h1>{{ pet.petname }}</h1>
          <div class="subtitle">
            {{ [pet.petkind, pet.petbreed].filter(Boolean).join(' · ') }}
          </div>
        </div>
      </header>

      <section>
        <h2>Dane</h2>
        <dl class="facts">
          <template v-for="f in facts" :key="f.label">
            <dt>
              {{ f.label }}
            </dt>
            <dd>
              {{ f.value }}
            </dd>
          </template>
        </dl>
      </section>

      <section class="allergies" :class="{ 'allergies--none': !pet.allergies }">
        <h2>Alergie i nietolerancje</h2>
        <p>{{ pet.allergies || 'Brak znanych alergii.' }}</p>
      </section>

      <section>
        <h2>Aktualne leki</h2>
        <table v-if="currentMedications.length">
          <thead>
            <tr><th>Lek</th><th>Dawka</th><th>Jak często</th><th>Okres</th></tr>
          </thead>
          <tbody>
            <tr v-for="m in currentMedications" :key="m._id">
              <td>
                {{ m.medication.name }}
                <div v-if="m.medication.notes" class="small">
                  {{ m.medication.notes }}
                </div>
              </td>
              <td>{{ m.medication.dose || '—' }}</td>
              <td>{{ scheduleText(m.medication.schedule) }}</td>
              <td>{{ periodText(m.medication) }}</td>
            </tr>
          </tbody>
        </table>
        <p v-else>
          Brak.
        </p>
      </section>

      <section>
        <h2>Szczepienia i odrobaczanie</h2>
        <table v-if="treatments.length">
          <thead>
            <tr><th>Zabieg</th><th>Podano</th><th>Następna dawka</th></tr>
          </thead>
          <tbody>
            <tr v-for="t in treatments" :key="t._id" :class="{ muted: t.status === 'done' }">
              <td>
                {{ t.treatment.name }}
                <div class="small">
                  {{ treatmentCaption(t.treatment) }}
                </div>
              </td>
              <td>{{ formatDate(t.treatment.date) }}</td>
              <td>
                {{ t.treatment.nextDate ? formatDate(t.treatment.nextDate) : '—' }}
                <strong v-if="t.status === 'overdue'" class="overdue"> (zaległe)</strong>
                <span v-else-if="t.status === 'done'" class="small"> (podano kolejną)</span>
              </td>
            </tr>
          </tbody>
        </table>
        <p v-else>
          Brak wpisów.
        </p>
      </section>

      <section v-if="medicalNotes.length">
        <h2>Ostatnie notatki medyczne</h2>
        <ul class="notes">
          <li v-for="n in medicalNotes" :key="n._id">
            <span class="small">{{ noteDate(n) }}</span> {{ n.note.content }}
          </li>
        </ul>
      </section>

      <section class="two-col">
        <div>
          <h2>Weterynarz</h2>
          <div v-if="vets.length">
            <div v-for="c in vets" :key="c._id" class="contact">
              <strong>{{ c.contact.name }}</strong>
              <div v-if="c.contact.phone">
                tel. {{ c.contact.phone }}
              </div>
              <div v-if="c.contact.email">
                {{ c.contact.email }}
              </div>
              <div v-if="c.contact.address">
                {{ c.contact.address }}
              </div>
              <div v-if="c.contact.notes" class="small">
                {{ c.contact.notes }}
              </div>
            </div>
          </div>
          <p v-else>
            Nie dodano.
          </p>
        </div>
        <div>
          <h2>Właściciel</h2>
          <div class="contact">
            <strong>{{ owner.login }}</strong>
            <div v-if="owner.email">
              {{ owner.email }}
            </div>
          </div>
        </div>
      </section>

      <section v-if="pet.petinfo">
        <h2>Uwagi</h2>
        <p class="pre-line">
          {{ pet.petinfo }}
        </p>
      </section>

      <footer class="small">
        Wygenerowano {{ generatedAt }} w aplikacji Petwatcher.
      </footer>
    </article>
  </div>
</template>

<script>
import { ref } from 'vue'
import { formatAge, formatDate, toIsoDate } from '~/utils/date'
import { medicationStatus, periodText, scheduleText } from '~/utils/medications'
import { treatmentTypeLabel, withStatus } from '~/utils/treatments'

const MEDICAL_NOTES = 5

definePageMeta({ layout: 'print', middleware: 'auth' })

export default {
  name: 'HealthCardPage',
  setup () {
    const pageTitle = ref('Karta zdrowia')
    useHead({ title: () => pageTitle.value })
    return { pageTitle }
  },
  data () {
    return {
      petId: this.$route.params.id,
      pet: null,
      imageUrl: null,
      weights: [],
      treatments: [],
      medications: [],
      contacts: [],
      notes: [],
      owner: {},
      loading: true,
      generatedAt: new Date().toLocaleString('pl-PL', { dateStyle: 'long', timeStyle: 'short' })
    }
  },
  computed: {
    facts () {
      const p = this.pet
      const latestWeight = this.weights[this.weights.length - 1]
      const facts = [
        { label: 'Gatunek', value: p.petkind || '—' },
        { label: 'Rasa', value: p.petbreed || '—' },
        { label: 'Płeć', value: p.sex === 'male' ? 'samiec' : p.sex === 'female' ? 'samica' : '—' },
        { label: 'Data urodzenia', value: p.birthdate ? `${formatDate(p.birthdate)} (${formatAge(p.birthdate) || '—'})` : '—' },
        {
          label: 'Waga',
          value: latestWeight
            ? `${this.kg(latestWeight.weight.kg)} kg (${formatDate(latestWeight.weight.date)})`
            : p.weight ? `${this.kg(p.weight)} kg` : '—'
        },
        { label: 'Kastracja / sterylizacja', value: p.neutered === undefined ? '—' : p.neutered ? 'tak' : 'nie' },
        { label: 'Numer chipa', value: p.chip || '—' }
      ]
      return facts
    },
    currentMedications () {
      const today = toIsoDate()
      return this.medications.filter(m => medicationStatus(m.medication, today) !== 'finished')
    },
    vets () {
      return this.contacts.filter(c => c.contact.type === 'vet')
    },
    medicalNotes () {
      return this.notes.filter(n => n.note.type === 'medical').slice(0, MEDICAL_NOTES)
    }
  },
  async created () {
    try {
      const [doc, weights, treatments, medications, contacts, notes, owner] = await Promise.all([
        this.$api.pets.get(this.petId),
        this.$api.weights.list(this.petId),
        this.$api.treatments.list(this.petId),
        this.$api.medications.list(this.petId),
        this.$api.contacts.list(this.petId),
        this.$api.notes.list(this.petId),
        this.$api.auth.me()
      ])
      this.pet = doc.pet
      this.imageUrl = doc.imageUrl
      Object.assign(this, { weights, medications, contacts, notes, owner, treatments: withStatus(treatments) })
      this.pageTitle = `Karta zdrowia – ${this.pet.petname}`
    } catch (e) {
      this.pet = null
    } finally {
      this.loading = false
    }
  },
  methods: {
    formatDate,
    scheduleText,
    periodText,
    // "Szczepienie · Nobivac" - the type is left out when the name already says it
    treatmentCaption (t) {
      const type = treatmentTypeLabel(t.type)
      return [t.name.toLowerCase() === type.toLowerCase() ? '' : type, t.notes].filter(Boolean).join(' · ')
    },
    kg (value) {
      return Number(value).toLocaleString('pl-PL', { maximumFractionDigits: 2 })
    },
    noteDate (n) {
      return n.note.createdAt ? new Date(n.note.createdAt).toLocaleDateString('pl-PL') : ''
    },
    print () {
      window.print()
    }
  }
}
</script>

<style scoped>
.card-page {
  max-width: 820px;
  margin: 0 auto;
  padding: 24px 16px 48px;
  font-family: Roboto, Arial, sans-serif;
  font-size: 14px;
  line-height: 1.45;
}

.toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 8px;
}

.back {
  color: #1565c0;
  text-decoration: none;
}

.print-btn {
  background: #1976d2;
  color: #fff;
  border: 0;
  border-radius: 4px;
  padding: 10px 18px;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
}

.print-btn:disabled {
  opacity: 0.5;
  cursor: default;
}

.hint {
  color: #757575;
  font-size: 12px;
  margin-bottom: 24px;
}

.status {
  color: #616161;
}

.sheet-header {
  display: flex;
  align-items: center;
  gap: 20px;
  border-bottom: 2px solid #212121;
  padding-bottom: 12px;
  margin-bottom: 16px;
}

.photo {
  width: 96px;
  height: 96px;
  object-fit: cover;
  border-radius: 8px;
}

.doc-title {
  text-transform: uppercase;
  letter-spacing: 0.08em;
  font-size: 12px;
  color: #616161;
}

h1 {
  font-size: 30px;
  font-weight: 500;
  margin: 0;
}

.subtitle {
  color: #424242;
}

h2 {
  font-size: 15px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  border-bottom: 1px solid #bdbdbd;
  padding-bottom: 3px;
  margin: 0 0 8px;
}

section {
  margin-bottom: 18px;
  break-inside: avoid;
}

.facts {
  display: grid;
  grid-template-columns: max-content 1fr;
  column-gap: 16px;
  row-gap: 3px;
  margin: 0;
}

.facts dt {
  color: #616161;
}

.facts dd {
  margin: 0;
}

.allergies {
  border: 2px solid #e65100;
  border-radius: 6px;
  padding: 8px 12px;
}

.allergies h2 {
  color: #e65100;
  border-bottom-color: #ffcc80;
}

.allergies p {
  margin: 0;
  font-weight: 500;
}

.allergies--none {
  border-color: #bdbdbd;
}

.allergies--none h2 {
  color: inherit;
  border-bottom-color: #bdbdbd;
}

.allergies--none p {
  font-weight: normal;
}

table {
  width: 100%;
  border-collapse: collapse;
}

th,
td {
  text-align: left;
  vertical-align: top;
  padding: 4px 8px 4px 0;
  border-bottom: 1px solid #e0e0e0;
}

th {
  font-size: 12px;
  color: #616161;
  font-weight: 500;
}

.muted {
  color: #9e9e9e;
}

.overdue {
  color: #c62828;
}

.small {
  font-size: 12px;
  color: #757575;
}

.notes {
  margin: 0;
  padding-left: 18px;
}

.two-col {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 24px;
}

.contact {
  margin-bottom: 8px;
}

.pre-line {
  white-space: pre-line;
  margin: 0;
}

footer {
  border-top: 1px solid #bdbdbd;
  padding-top: 6px;
  margin-top: 24px;
}

@media (max-width: 600px) {
  .two-col {
    grid-template-columns: 1fr;
  }

  th:nth-child(4),
  td:nth-child(4) {
    display: none;
  }
}

@media print {
  .no-print {
    display: none !important;
  }

  .card-page {
    max-width: none;
    padding: 0;
    font-size: 11pt;
  }

  .photo {
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
}
</style>

<style>
@media print {
  @page {
    size: A4;
    margin: 14mm;
  }

  html,
  body {
    background: #fff !important;
  }
}
</style>
