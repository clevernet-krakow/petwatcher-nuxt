<template>
  <div
    class="user-avatar"
    :class="`user-avatar--${a.style}`"
    :style="circleStyle"
    :title="title"
  >
    <v-icon v-if="a.style === 'icon' || a.style === 'gradient'" color="white" :size="Math.round(size * 0.6)">
      {{ $icons[avatarIcon(a.value)] }}
    </v-icon>
    <v-icon v-else-if="a.style === 'outline'" :color="a.color" :size="Math.round(size * 0.55)">
      {{ $icons[avatarIcon(a.value)] }}
    </v-icon>
    <span v-else-if="a.style === 'emoji'" class="emoji" :style="{ fontSize: `${Math.round(size * 0.58)}px` }">{{ a.value }}</span>
    <svg
      v-else-if="a.style === 'pixel'"
      :width="Math.round(size * 0.72)"
      :height="Math.round(size * 0.72)"
      viewBox="0 0 12 12"
      shape-rendering="crispEdges"
      aria-hidden="true"
    >
      <rect
        v-for="(px, i) in pixels"
        :key="i"
        :x="px.x"
        :y="px.y"
        width="1"
        height="1"
        :fill="px.fill"
      />
    </svg>
    <span v-else class="initials" :style="{ fontSize: `${Math.round(size * 0.45)}px` }">{{ initial }}</span>
  </div>
</template>

<script>
import { AVATAR_SPRITES, avatarIcon, gradientCss, normalizeAvatar } from '~/utils/avatars'

// The user's avatar in one of the styles from utils/avatars.js
export default {
  name: 'UserAvatar',
  props: {
    avatar: {
      type: Object,
      default: null
    },
    // used by the "initials" style
    login: {
      type: String,
      default: ''
    },
    size: {
      type: Number,
      default: 32
    },
    title: {
      type: String,
      default: ''
    }
  },
  computed: {
    a () {
      return normalizeAvatar(this.avatar)
    },
    circleStyle () {
      const base = { width: `${this.size}px`, height: `${this.size}px` }
      if (this.a.style === 'gradient') {
        return { ...base, background: gradientCss(this.a.color) }
      }
      if (this.a.style === 'outline') {
        return { ...base, border: `${Math.max(2, Math.round(this.size / 16))}px solid ${this.a.color}` }
      }
      return { ...base, background: this.a.color }
    },
    pixels () {
      const sprite = AVATAR_SPRITES[this.a.value]
      if (!sprite) {
        return []
      }
      const out = []
      sprite.rows.forEach((row, y) => {
        [...row].forEach((ch, x) => {
          if (ch !== '.') {
            out.push({ x, y, fill: sprite.colors[ch] })
          }
        })
      })
      return out
    },
    initial () {
      return (this.login || '?').charAt(0).toUpperCase()
    }
  },
  methods: {
    avatarIcon
  }
}
</script>

<style scoped>
.user-avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  flex-shrink: 0;
  overflow: hidden;
  vertical-align: middle;
}

.emoji {
  line-height: 1;
  font-family: "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif;
}

.initials {
  color: #fff;
  font-weight: 500;
  line-height: 1;
}
</style>
