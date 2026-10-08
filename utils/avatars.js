import OPTIONS from '~/utils/avatarOptions.json'

// User avatars in several styles. The option lists live in avatarOptions.json,
// shared with the API (api/users.js) which validates the choice.
// Avatar = { style, value, color }:
//   icon / outline - value: icon key, color: one of colors
//   gradient       - value: icon key, color: gradient key
//   emoji          - value: emoji, color: background
//   pixel          - value: sprite key, color: background
//   initials       - value: '' (first letter of the login), color: background

export const AVATAR_STYLES = OPTIONS.styles
export const AVATAR_ICONS = OPTIONS.icons
export const AVATAR_EMOJI = OPTIONS.emoji
export const AVATAR_SPRITES = OPTIONS.sprites
export const AVATAR_COLORS = OPTIONS.colors
export const AVATAR_GRADIENTS = OPTIONS.gradients

export const DEFAULT_AVATAR = { style: 'icon', value: 'paw', color: OPTIONS.colors[0] }

// avatars saved before styles existed were { icon, color }
export function normalizeAvatar (avatar) {
  if (!avatar) {
    return DEFAULT_AVATAR
  }
  if (!avatar.style && avatar.icon) {
    return { style: 'icon', value: avatar.icon, color: avatar.color }
  }
  return avatar
}

export const avatarIcon = value => (AVATAR_ICONS.find(a => a.value === value) || AVATAR_ICONS[0]).icon

export const gradientCss = (key) => {
  const [from, to] = AVATAR_GRADIENTS[key] || AVATAR_GRADIENTS.sunset
  return `linear-gradient(135deg, ${from}, ${to})`
}

// first value / color that fits a style - used when switching styles in the picker
export function defaultsFor (style) {
  return {
    icon: { value: 'paw', color: AVATAR_COLORS[0] },
    outline: { value: 'paw', color: AVATAR_COLORS[0] },
    gradient: { value: 'paw', color: Object.keys(AVATAR_GRADIENTS)[0] },
    emoji: { value: AVATAR_EMOJI[0], color: AVATAR_COLORS[3] },
    pixel: { value: Object.keys(AVATAR_SPRITES)[0], color: AVATAR_COLORS[0] },
    initials: { value: '', color: AVATAR_COLORS[0] }
  }[style]
}
