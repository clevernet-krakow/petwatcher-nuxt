<template>
  <v-avatar :size="size" :color="current.color" :title="title">
    <v-icon dark :size="Math.round(size * 0.6)">
      {{ $icons[avatarIcon(current.icon)] }}
    </v-icon>
  </v-avatar>
</template>

<script>
import { DEFAULT_AVATAR, avatarIcon } from '~/utils/avatars'

// The user's avatar: an animal icon on a colored circle
export default {
  name: 'UserAvatar',
  props: {
    avatar: {
      type: Object,
      default: null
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
    current () {
      return this.avatar || DEFAULT_AVATAR
    }
  },
  methods: {
    avatarIcon
  }
}
</script>
