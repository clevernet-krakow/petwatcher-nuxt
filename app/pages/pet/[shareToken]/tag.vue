<template>
  <div class="tag-page">
    <div v-if="card" class="tag">
      <img v-if="qrDataUrl" :src="qrDataUrl" alt="Kod QR" class="qr">
      <div class="name">
        {{ card.petname }}
      </div>
      <div class="hint">
        Zeskanuj - karta ratunkowa
      </div>
    </div>
    <button class="no-print print-btn" @click="print">
      Drukuj
    </button>
  </div>
</template>

<script>
import { ref } from 'vue'
import QRCode from 'qrcode'

definePageMeta({ layout: 'print' })

export default {
  name: 'RescueTagPage',
  setup () {
    const pageTitle = ref('Zawieszka')
    useHead({ title: () => pageTitle.value })
    return { pageTitle }
  },
  data () {
    return {
      card: null,
      qrDataUrl: ''
    }
  },
  async mounted () {
    const token = this.$route.params.shareToken
    try {
      this.card = await this.$api.rescueCard.get(token)
      this.pageTitle = `Zawieszka – ${this.card.petname}`
      const url = `${window.location.origin}/pet/${token}`
      this.qrDataUrl = await QRCode.toDataURL(url, { width: 400, margin: 1 })
    } catch (e) {
      this.card = null
    }
  },
  methods: {
    print () {
      window.print()
    }
  }
}
</script>

<style scoped>
.tag-page {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 24px;
}

.tag {
  width: 240px;
  border: 2px dashed #999;
  border-radius: 16px;
  padding: 16px;
  text-align: center;
}

.qr {
  width: 200px;
  height: 200px;
}

.name {
  font-size: 20px;
  font-weight: 700;
  margin-top: 8px;
}

.hint {
  font-size: 12px;
  color: #666;
}

.print-btn {
  margin-top: 24px;
  padding: 8px 20px;
  font-size: 14px;
}

@media print {
  .no-print {
    display: none;
  }
}
</style>
