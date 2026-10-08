// User avatars to pick from: an animal icon on a colored circle.
// keep in sync with AVATAR_ICONS / AVATAR_COLORS in api/users.js
export const AVATAR_ICONS = [
  { value: 'paw', icon: 'mdiPaw', text: 'Łapa' },
  { value: 'dog', icon: 'mdiDog', text: 'Pies' },
  { value: 'cat', icon: 'mdiCat', text: 'Kot' },
  { value: 'rabbit', icon: 'mdiRabbit', text: 'Królik' },
  { value: 'rodent', icon: 'mdiRodent', text: 'Gryzoń' },
  { value: 'horse', icon: 'mdiHorseVariant', text: 'Koń' },
  { value: 'bird', icon: 'mdiBird', text: 'Ptak' },
  { value: 'owl', icon: 'mdiOwl', text: 'Sowa' },
  { value: 'duck', icon: 'mdiDuck', text: 'Kaczka' },
  { value: 'penguin', icon: 'mdiPenguin', text: 'Pingwin' },
  { value: 'fish', icon: 'mdiFish', text: 'Ryba' },
  { value: 'dolphin', icon: 'mdiDolphin', text: 'Delfin' },
  { value: 'turtle', icon: 'mdiTurtle', text: 'Żółw' },
  { value: 'snake', icon: 'mdiSnake', text: 'Wąż' },
  { value: 'panda', icon: 'mdiPanda', text: 'Panda' },
  { value: 'koala', icon: 'mdiKoala', text: 'Koala' },
  { value: 'elephant', icon: 'mdiElephant', text: 'Słoń' },
  { value: 'pig', icon: 'mdiPig', text: 'Świnka' },
  { value: 'cow', icon: 'mdiCow', text: 'Krowa' },
  { value: 'bee', icon: 'mdiBee', text: 'Pszczoła' },
  { value: 'butterfly', icon: 'mdiButterfly', text: 'Motyl' },
  { value: 'ladybug', icon: 'mdiLadybug', text: 'Biedronka' }
]

export const AVATAR_COLORS = ['#1976D2', '#00897B', '#43A047', '#F9A825', '#EF6C00', '#E53935', '#D81B60', '#8E24AA', '#5E35B1', '#6D4C41', '#546E7A']

export const DEFAULT_AVATAR = { icon: 'paw', color: AVATAR_COLORS[0] }

export const avatarIcon = value => (AVATAR_ICONS.find(a => a.value === value) || AVATAR_ICONS[0]).icon
