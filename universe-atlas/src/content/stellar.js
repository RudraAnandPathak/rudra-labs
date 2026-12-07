// Stellar classification and example stars. Temperatures and luminosities are rounded literature values.
export const SPECTRAL = [
  { cls: 'O', teff: '> 30,000 K', teffMid: 40000, color: '#9bb0ff', colorName: 'Blue', mass: '≳ 16 M☉', lum: '≳ 30,000 L☉', life: 'A few million years', example: 'Alnitak (Zeta Orionis A, supergiant)', share: 'About 0.00003% of main-sequence stars' },
  { cls: 'B', teff: '10,000–30,000 K', teffMid: 20000, color: '#aabfff', colorName: 'Blue-white', mass: '≈ 2–16 M☉', lum: '≈ 25–30,000 L☉', life: 'Tens to hundreds of millions of years', example: 'Rigel (supergiant)', share: '≈ 0.13%' },
  { cls: 'A', teff: '7,500–10,000 K', teffMid: 8700, color: '#cad7ff', colorName: 'White', mass: '≈ 1.4–2.1 M☉', lum: '≈ 5–25 L☉', life: 'Roughly a billion years', example: 'Sirius A, Vega', share: '≈ 0.6%' },
  { cls: 'F', teff: '6,000–7,500 K', teffMid: 6700, color: '#f8f7ff', colorName: 'Yellow-white', mass: '≈ 1.04–1.4 M☉', lum: '≈ 1.5–5 L☉', life: 'A few billion years', example: 'Procyon A', share: '≈ 3%' },
  { cls: 'G', teff: '5,200–6,000 K', teffMid: 5700, color: '#fff4ea', colorName: 'Yellow', mass: '≈ 0.8–1.04 M☉', lum: '≈ 0.6–1.5 L☉', life: '≈ 10 billion years for the Sun', example: 'The Sun, Alpha Centauri A', share: '≈ 7.6%' },
  { cls: 'K', teff: '3,700–5,200 K', teffMid: 4500, color: '#ffd2a1', colorName: 'Orange', mass: '≈ 0.45–0.8 M☉', lum: '≈ 0.08–0.6 L☉', life: '≈ 15–70 billion years (model)', example: 'Alpha Centauri B, Arcturus (giant)', share: '≈ 12%' },
  { cls: 'M', teff: '2,400–3,700 K', teffMid: 3200, color: '#ffcc6f', colorName: 'Red-orange', mass: '≈ 0.08–0.45 M☉', lum: '< 0.08 L☉', life: 'Trillions of years (model)', example: 'Proxima Centauri, Barnard\'s Star', share: '≈ 76%' },
];
// Example stars for the Hertzsprung–Russell diagram: [name, Teff K, L in solar units, type, note]
export const HR_STARS = [
  ['The Sun', 5772, 1, 'Main sequence', 'IAU nominal values'],
  ['Alpha Centauri A', 5790, 1.5, 'Main sequence', ''],
  ['Alpha Centauri B', 5260, 0.5, 'Main sequence', ''],
  ['Sirius A', 9940, 25.4, 'Main sequence', ''],
  ['Vega', 9602, 40, 'Main sequence', ''],
  ['Proxima Centauri', 3042, 0.0017, 'Main sequence', 'Red dwarf'],
  ['Barnard\'s Star', 3200, 0.0035, 'Main sequence', 'Red dwarf'],
  ['Sirius B', 25200, 0.056, 'White dwarf', ''],
  ['Arcturus', 4286, 170, 'Giant', 'Orange giant'],
  ['Aldebaran', 3900, 440, 'Giant', 'Approximate'],
  ['Rigel', 12100, 120000, 'Supergiant', 'Approximate'],
  ['Betelgeuse', 3600, 120000, 'Supergiant', 'Highly uncertain; variable'],
];
