// Cosmic Time Machine epochs. t = seconds after the Big Bang (for log-scale placement).
// kind: 'observed' (we see evidence directly) | 'inferred' (indirect evidence, well supported) | 'theory' (reconstruction/hypothesis).
const S = 3.15576e7; // seconds per Julian year
export const EPOCHS = [
  { id: 'planck', label: 'Planck epoch', t: 1e-43, when: '~10⁻⁴³ s', temp: 'Above ≈ 10³² K (theory)', kind: 'theory',
    text: 'The earliest instant our theories can name. Gravity and quantum physics both matter, and we have no tested theory that describes it.', evidence: 'Purely theoretical; no observation reaches this far back.' },
  { id: 'early', label: 'Inflation and the first microsecond', t: 1e-6, when: '~10⁻³⁶ s to 10⁻⁶ s', temp: 'Trillions of kelvin (model)', kind: 'theory',
    text: 'Cosmic inflation, a brief burst of extremely rapid expansion, is a leading idea for why the universe looks so uniform. Afterwards the universe was a hot soup of quarks and gluons that cooled into protons and neutrons.', evidence: 'Inflation is consistent with the CMB\'s patterns but not directly confirmed. Particle-collider experiments recreate quark–gluon plasma on tiny scales.' },
  { id: 'bbn', label: 'Big Bang nucleosynthesis', t: 3 * 60, when: '~3 to 20 minutes', temp: '≈ 10⁹ K (model)', kind: 'inferred',
    text: 'Protons and neutrons fused into hydrogen, helium and traces of lithium. About 75% of ordinary matter was hydrogen and 25% helium by mass.', evidence: 'Measured primordial abundances of helium and deuterium match the calculation.' },
  { id: 'cmb', label: 'Recombination and the CMB', t: 380000 * S, when: '≈ 380,000 years', temp: '≈ 3,000 K then; 2.725 K today', kind: 'observed',
    text: 'The universe cooled enough for electrons and nuclei to form atoms. Light could finally travel freely. We still see that light today as the cosmic microwave background.', evidence: 'Observed directly by COBE, WMAP and Planck.' },
  { id: 'dark', label: 'The dark ages', t: 5e7 * S, when: '≈ 380,000 to ≈ 100 million years', temp: 'Cooling', kind: 'inferred',
    text: 'No stars yet. Gas and dark matter slowly clumped under gravity.', evidence: 'Inferred from structure growth; radio experiments are still trying to detect the 21 cm signal from this era.' },
  { id: 'dawn', label: 'Cosmic dawn: first stars and galaxies', t: 2.9e8 * S, when: '≈ 100 to 300 million years', temp: 'Stars ignite', kind: 'observed',
    text: 'The first stars lit up, and the first galaxies assembled. Their light reionised the surrounding hydrogen gas over the next few hundred million years.', evidence: 'JWST observes galaxies from ≈ 290 million years after the Big Bang. The very first stars have not been individually seen.' },
  { id: 'noon', label: 'Cosmic noon', t: 3.5e9 * S, when: '≈ 3 to 4 billion years', temp: '—', kind: 'observed',
    text: 'Galaxies formed stars at the fastest rate in cosmic history, about ten billion years ago.', evidence: 'Observed with Hubble, Webb and ground-based surveys.' },
  { id: 'de', label: 'Dark energy takes over', t: 9.8e9 * S, when: '≈ 9–10 billion years', temp: '—', kind: 'inferred',
    text: 'As matter spread thinner, dark energy began to dominate, and the expansion of the universe started to accelerate.', evidence: 'Inferred from supernova distances (1998) and combined cosmological data. What dark energy is remains unknown.' },
  { id: 'solar', label: 'The Solar System forms', t: 9.23e9 * S, when: '≈ 9.2 billion years (4.57 billion years ago)', temp: '—', kind: 'observed',
    text: 'A cloud of gas and dust collapsed to form the Sun and planets, enriched with elements made in earlier stars.', evidence: 'Radiometric dating of the oldest meteorite inclusions gives ≈ 4.567 billion years.' },
  { id: 'earth', label: 'Earth and the Moon', t: 9.27e9 * S, when: '≈ 4.5 billion years ago', temp: '—', kind: 'inferred',
    text: 'Earth formed and, in the leading hypothesis, was struck by a Mars-sized body whose debris formed the Moon.', evidence: 'Lunar and terrestrial rock dating; the giant-impact model fits isotope and orbital data. Visualisations of the impact are simulations.' },
  { id: 'life', label: 'Earliest evidence of life', t: 10.3e9 * S, when: 'At least ≈ 3.5 billion years ago', temp: '—', kind: 'observed',
    text: 'Fossil microbial mats (stromatolites) and chemical traces show life on Earth by at least about 3.5 billion years ago; some claims go back further and are debated.', evidence: 'Fossil and isotopic records. The exact start is uncertain.' },
  { id: 'now', label: 'Today', t: 13.787e9 * S, when: '≈ 13.8 billion years', temp: 'CMB 2.725 K', kind: 'observed',
    text: 'We live about 13.8 billion years after the Big Bang. The observable universe\'s present radius is about 46 billion light-years.', evidence: 'Age 13.787 ± 0.020 billion years from Planck 2018 (ΛCDM model).' },
];
// Aliases used by the Journey "history" tour.
export const EPOCH_ALIAS = { early: 'early', bbn: 'bbn', cmb: 'cmb', dawn: 'dawn', solar: 'solar', now: 'now' };
