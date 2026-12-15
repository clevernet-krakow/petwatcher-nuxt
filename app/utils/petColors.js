// One color per pet (by position in the user's pet list); general items are grey
export const PET_COLORS = ['#42A5F5', '#66BB6A', '#FFA726', '#AB47BC', '#EF5350', '#26C6DA', '#D4E157', '#8D6E63']
export const GENERAL_COLOR = '#9E9E9E'

export function petColor (pets, petid) {
  const index = pets.findIndex(p => p._id === petid)
  return index === -1 ? GENERAL_COLOR : PET_COLORS[index % PET_COLORS.length]
}

export function petName (pets, petid) {
  const pet = pets.find(p => p._id === petid)
  return pet ? pet.pet.petname : ''
}
