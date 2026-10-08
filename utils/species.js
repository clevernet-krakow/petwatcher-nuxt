// Common pet species and horses. `value` (Polish name) is what gets stored in pet.petkind,
// so existing pets ("pies", "kot") keep working; `latin` is only displayed.
export const SPECIES_GROUPS = [
  {
    header: 'Psy i koty',
    items: [
      { value: 'pies', latin: 'Canis lupus familiaris' },
      { value: 'kot', latin: 'Felis catus' }
    ]
  },
  {
    header: 'Gryzonie i małe ssaki',
    items: [
      { value: 'królik', latin: 'Oryctolagus cuniculus' },
      { value: 'świnka morska', latin: 'Cavia porcellus' },
      { value: 'chomik syryjski', latin: 'Mesocricetus auratus' },
      { value: 'chomik dżungarski', latin: 'Phodopus sungorus' },
      { value: 'szczur', latin: 'Rattus norvegicus' },
      { value: 'mysz', latin: 'Mus musculus' },
      { value: 'myszoskoczek mongolski', latin: 'Meriones unguiculatus' },
      { value: 'szynszyla', latin: 'Chinchilla lanigera' },
      { value: 'koszatniczka', latin: 'Octodon degus' },
      { value: 'fretka', latin: 'Mustela furo' },
      { value: 'jeż pigmejski', latin: 'Atelerix albiventris' }
    ]
  },
  {
    header: 'Ptaki',
    items: [
      { value: 'papużka falista', latin: 'Melopsittacus undulatus' },
      { value: 'nimfa', latin: 'Nymphicus hollandicus' },
      { value: 'nierozłączka', latin: 'Agapornis roseicollis' },
      { value: 'kanarek', latin: 'Serinus canaria domestica' },
      { value: 'papuga żako', latin: 'Psittacus erithacus' },
      { value: 'kura', latin: 'Gallus gallus domesticus' }
    ]
  },
  {
    header: 'Gady i płazy',
    items: [
      { value: 'żółw stepowy', latin: 'Testudo horsfieldii' },
      { value: 'żółw czerwonolicy', latin: 'Trachemys scripta elegans' },
      { value: 'gekon lamparci', latin: 'Eublepharis macularius' },
      { value: 'agama brodata', latin: 'Pogona vitticeps' },
      { value: 'pyton królewski', latin: 'Python regius' },
      { value: 'wąż zbożowy', latin: 'Pantherophis guttatus' },
      { value: 'aksolotl', latin: 'Ambystoma mexicanum' }
    ]
  },
  {
    header: 'Ryby',
    items: [
      { value: 'złota rybka', latin: 'Carassius auratus' },
      { value: 'bojownik syjamski', latin: 'Betta splendens' },
      { value: 'gupik', latin: 'Poecilia reticulata' }
    ]
  },
  {
    header: 'Konie i osły',
    items: [
      { value: 'koń', latin: 'Equus ferus caballus' },
      { value: 'kuc', latin: 'Equus ferus caballus' },
      { value: 'osioł', latin: 'Equus asinus' },
      { value: 'muł', latin: 'Equus asinus × Equus caballus' }
    ]
  },
  {
    header: 'Inne',
    items: [
      { value: 'inny', latin: '' }
    ]
  }
]

const ALL = SPECIES_GROUPS.flatMap(g => g.items)

export const findSpecies = value => ALL.find(s => s.value === (value || '').toLowerCase()) || null

// Items for v-select: group headers + species; a kind that isn't on the list
// (typed in before the select existed) is kept as its own option so it isn't lost
export function speciesSelectItems (currentValue = '') {
  const items = []
  for (const group of SPECIES_GROUPS) {
    items.push({ header: group.header })
    items.push(...group.items.map(s => ({ ...s, text: capitalize(s.value) })))
  }
  if (currentValue && !findSpecies(currentValue)) {
    items.unshift({ value: currentValue, text: capitalize(currentValue), latin: '' })
  }
  return items
}

export const capitalize = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : s
