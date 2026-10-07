// SVG icons used in templates as $icons.mdiXxx - only these paths end up in the bundle
// (instead of the whole Material Design Icons webfont)
import {
  mdiAccount,
  mdiArrowLeft,
  mdiCamera,
  mdiDelete,
  mdiEmail,
  mdiEye,
  mdiEyeOff,
  mdiMagnify,
  mdiPaw,
  mdiPencil,
  mdiPlus
} from '@mdi/js'

export default (context, inject) => {
  inject('icons', {
    mdiAccount,
    mdiArrowLeft,
    mdiCamera,
    mdiDelete,
    mdiEmail,
    mdiEye,
    mdiEyeOff,
    mdiMagnify,
    mdiPaw,
    mdiPencil,
    mdiPlus
  })
}
