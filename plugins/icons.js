// SVG icons used in templates as $icons.mdiXxx - only these paths end up in the bundle
// (instead of the whole Material Design Icons webfont)
import {
  mdiAccount,
  mdiAccountHeart,
  mdiArrowLeft,
  mdiCamera,
  mdiCardAccountDetails,
  mdiCash,
  mdiChevronLeft,
  mdiChevronRight,
  mdiContentCut,
  mdiDelete,
  mdiEmail,
  mdiEye,
  mdiEyeOff,
  mdiFileDocumentOutline,
  mdiHomeVariant,
  mdiLogout,
  mdiMagnify,
  mdiMapMarker,
  mdiPaw,
  mdiPencil,
  mdiPhone,
  mdiPlus,
  mdiPrinter,
  mdiStethoscope
} from '@mdi/js'

export default (context, inject) => {
  inject('icons', {
    mdiAccount,
    mdiAccountHeart,
    mdiArrowLeft,
    mdiCamera,
    mdiCardAccountDetails,
    mdiCash,
    mdiChevronLeft,
    mdiChevronRight,
    mdiContentCut,
    mdiDelete,
    mdiEmail,
    mdiEye,
    mdiEyeOff,
    mdiFileDocumentOutline,
    mdiHomeVariant,
    mdiLogout,
    mdiMagnify,
    mdiMapMarker,
    mdiPaw,
    mdiPencil,
    mdiPhone,
    mdiPlus,
    mdiPrinter,
    mdiStethoscope
  })
}
