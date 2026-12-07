// Universe Atlas — object data.
// Figures are rounded, widely published reference values (NASA planetary fact sheets,
// ESA/NASA mission pages). Positions in the 3D views are illustrative, not to scale.

// Mean longitude at J2000 (deg) lets the Solar System view start near the real
// arrangement of the planets for today's date (circular-orbit approximation).
export const SUN = {
  id: 'sun',
  name: 'The Sun',
  kind: 'Star · G-type main sequence',
  color: '#ffcf6b',
  stats: [
    ['Diameter', '1.39 million km'],
    ['Surface temperature', '≈ 5,500 °C'],
    ['Age', '≈ 4.6 billion years'],
    ['Share of Solar System mass', '≈ 99.8%'],
  ],
  facts: [
    'About 109 Earths would fit side by side across its face.',
    'Its light takes about 8 minutes 20 seconds to reach Earth.',
    'It fuses roughly 600 million tonnes of hydrogen into helium every second.',
  ],
};

export const PLANETS = [
  {
    id: 'mercury', name: 'Mercury', kind: 'Rocky planet', a: 0.387, periodDays: 87.97, radiusKm: 2440, L0: 252.25,
    tilt: 0.03, texture: { type: 'rocky', base: '#8f8a85', accent: '#5f5a55', seed: 3 },
    stats: [['Distance from Sun', '0.39 AU'], ['Year', '88 Earth days'], ['Radius', '2,440 km'], ['Solar day', '176 Earth days']],
    facts: ['The smallest planet, only slightly larger than our Moon.', 'With almost no atmosphere, it swings from about 430 °C by day to −180 °C at night.'],
  },
  {
    id: 'venus', name: 'Venus', kind: 'Rocky planet', a: 0.723, periodDays: 224.7, radiusKm: 6052, L0: 181.98,
    tilt: 177.4, texture: { type: 'gas', colors: ['#e8cf9a', '#d9b77a', '#f0dcae', '#c9a56a'], seed: 5, turbulence: 0.6 },
    stats: [['Distance from Sun', '0.72 AU'], ['Year', '225 Earth days'], ['Radius', '6,052 km'], ['Surface temperature', '≈ 465 °C']],
    facts: ['The hottest planet: its thick CO₂ atmosphere traps heat in a runaway greenhouse effect.', 'It spins backwards, and a single rotation takes 243 Earth days, longer than its year.'],
  },
  {
    id: 'earth', name: 'Earth', kind: 'Rocky planet · home', a: 1.0, periodDays: 365.256, radiusKm: 6371, L0: 100.46,
    tilt: 23.4, texture: { type: 'earth', seed: 11 },
    stats: [['Distance from Sun', '1 AU (≈150 million km)'], ['Year', '365.25 days'], ['Radius', '6,371 km'], ['Axial tilt', '23.4°']],
    facts: ['The only world known to host life.', 'About 71% of its surface is covered by ocean.'],
  },
  {
    id: 'mars', name: 'Mars', kind: 'Rocky planet', a: 1.524, periodDays: 686.98, radiusKm: 3390, L0: 355.45,
    tilt: 25.2, texture: { type: 'rocky', base: '#c1440e', accent: '#7a2c0c', seed: 7, caps: true },
    stats: [['Distance from Sun', '1.52 AU'], ['Year', '687 Earth days'], ['Radius', '3,390 km'], ['Day', '24 h 37 min']],
    facts: ['Home to Olympus Mons, a volcano about 22 km high, nearly 2.5 times the height of Everest.', 'Its red colour comes from iron oxide (rust) in the dust.'],
  },
  {
    id: 'jupiter', name: 'Jupiter', kind: 'Gas giant', a: 5.203, periodDays: 4332.6, radiusKm: 69911, L0: 34.40,
    tilt: 3.1, texture: { type: 'gas', colors: ['#d8ca9d', '#b07f5a', '#e9dfc4', '#a0694a', '#c9a77f'], seed: 13, turbulence: 1, spot: true },
    stats: [['Distance from Sun', '5.2 AU'], ['Year', '11.9 Earth years'], ['Radius', '69,911 km'], ['Day', '≈ 9 h 56 min']],
    facts: ['More than twice as massive as all the other planets combined.', 'The Great Red Spot is a storm wider than Earth that has raged for centuries.'],
  },
  {
    id: 'saturn', name: 'Saturn', kind: 'Gas giant', a: 9.537, periodDays: 10759.2, radiusKm: 58232, L0: 49.94,
    tilt: 26.7, rings: true, texture: { type: 'gas', colors: ['#e3d3a3', '#cdb47e', '#f0e4c0', '#b99d68'], seed: 17, turbulence: 0.4 },
    stats: [['Distance from Sun', '9.5 AU'], ['Year', '29.5 Earth years'], ['Radius', '58,232 km'], ['Mean density', '0.69 g/cm³']],
    facts: ['Its average density is lower than water\'s.', 'The main rings span about 280,000 km yet are mostly only tens of metres thick.'],
  },
  {
    id: 'uranus', name: 'Uranus', kind: 'Ice giant', a: 19.19, periodDays: 30688.5, radiusKm: 25362, L0: 313.23,
    tilt: 97.8, texture: { type: 'gas', colors: ['#a6e1e8', '#93d3dc', '#b8ebef'], seed: 19, turbulence: 0.15 },
    stats: [['Distance from Sun', '19.2 AU'], ['Year', '84 Earth years'], ['Radius', '25,362 km'], ['Axial tilt', '97.8°']],
    facts: ['It rolls around the Sun on its side.', 'Methane in its atmosphere absorbs red light, giving it a blue-green colour.'],
  },
  {
    id: 'neptune', name: 'Neptune', kind: 'Ice giant', a: 30.07, periodDays: 60182, radiusKm: 24622, L0: 304.88,
    tilt: 28.3, texture: { type: 'gas', colors: ['#3f6fd8', '#2f56b8', '#5a86e6', '#27489c'], seed: 23, turbulence: 0.5 },
    stats: [['Distance from Sun', '30.1 AU'], ['Year', '165 Earth years'], ['Radius', '24,622 km'], ['Fastest winds', '≈ 2,000 km/h']],
    facts: ['It was found in 1846 by mathematics, predicted from wobbles in Uranus\'s orbit, before anyone saw it.', 'It has the strongest winds measured on any planet.'],
  },
  {
    id: 'pluto', name: 'Pluto', kind: 'Dwarf planet · Kuiper Belt', a: 39.48, periodDays: 90560, radiusKm: 1188, L0: 238.93, inclination: 17.2,
    tilt: 122.5, texture: { type: 'rocky', base: '#d9c3a5', accent: '#8a6e55', seed: 29 },
    stats: [['Distance from Sun', '39.5 AU (average)'], ['Year', '248 Earth years'], ['Radius', '1,188 km'], ['Status', 'Dwarf planet since 2006']],
    facts: ['NASA\'s New Horizons flew past in 2015 and revealed a heart-shaped nitrogen-ice plain.', 'Its orbit is tilted about 17° and at times brings it closer to the Sun than Neptune.'],
  },
];

export const MOON = {
  id: 'moon', name: 'The Moon', kind: 'Natural satellite of Earth', periodDays: 27.32, radiusKm: 1737,
  stats: [['Distance from Earth', '384,400 km'], ['Orbit', '27.3 days'], ['Radius', '1,737 km'], ['Surface gravity', '16% of Earth\'s']],
  facts: ['It always shows us the same face because it is tidally locked.', 'Twelve people walked on it between 1969 and 1972.'],
};

export const BELTS = [
  {
    id: 'asteroid-belt', name: 'Asteroid Belt', kind: 'Region of rocky bodies', inner: 2.2, outer: 3.3,
    stats: [['Location', 'Between Mars and Jupiter'], ['Distance from Sun', '≈ 2.2–3.3 AU'], ['Largest body', 'Ceres (≈ 940 km wide)']],
    facts: ['Despite the films, it is mostly empty space: spacecraft cross it without trouble.', 'All its asteroids together have less mass than our Moon.'],
  },
  {
    id: 'kuiper-belt', name: 'Kuiper Belt', kind: 'Region of icy bodies', inner: 30, outer: 50,
    stats: [['Location', 'Beyond Neptune'], ['Distance from Sun', '≈ 30–50 AU'], ['Notable members', 'Pluto, Eris, Makemake, Arrokoth']],
    facts: ['A reservoir of icy leftovers from the birth of the Solar System.', 'Many short-period comets are thought to come from here.'],
  },
];

export const MILKY_WAY_POIS = [
  {
    id: 'sgr-a', name: 'Sagittarius A*', kind: 'Supermassive black hole',
    stats: [['Mass', '≈ 4 million Suns'], ['Distance from us', '≈ 26,000 light-years'], ['First image', 'Event Horizon Telescope, 2022']],
    facts: ['It sits at the exact centre of our galaxy, hidden behind thick dust in visible light.', 'Astronomers proved it was there by tracking stars that whip around it in just years.'],
  },
  {
    id: 'sun-mw', name: 'The Sun (you are here)', kind: 'Our star, in the Orion Arm',
    stats: [['Distance from galactic centre', '≈ 26,000 light-years'], ['One galactic orbit', '≈ 230 million years'], ['Orbital speed', '≈ 230 km/s']],
    facts: ['We live in the Orion Arm (also called the Orion Spur), a minor arm between two larger ones.', 'The last time the Sun was at this point in its orbit, the earliest dinosaurs were appearing.'],
  },
  {
    id: 'perseus-arm', name: 'Perseus Arm', kind: 'Major spiral arm',
    stats: [['Position', 'Just outside the Sun\'s orbit'], ['Type', 'One of two major arms']],
    facts: ['Spiral arms are density waves: stars and gas crowd together as they pass through them.', 'Bright young blue stars and glowing nebulae make the arms stand out.'],
  },
  {
    id: 'sagittarius-arm', name: 'Sagittarius Arm', kind: 'Minor spiral arm',
    stats: [['Position', 'Just inside the Sun\'s orbit'], ['Type', 'Minor arm']],
    facts: ['It holds famous star-forming clouds such as the Lagoon and Eagle nebulae.', 'Looking toward it from Earth means looking toward the galactic centre.'],
  },
  {
    id: 'scutum-arm', name: 'Scutum–Centaurus Arm', kind: 'Major spiral arm',
    stats: [['Position', 'Inner galaxy, beyond the centre from us'], ['Type', 'One of two major arms']],
    facts: ['It starts at the near end of the central bar.', 'Infrared surveys by NASA\'s Spitzer helped confirm it as a major arm.'],
  },
  {
    id: 'norma-arm', name: 'Norma / Outer Arm', kind: 'Minor spiral arm',
    stats: [['Position', 'Wraps from the inner to the outer galaxy'], ['Type', 'Minor arm']],
    facts: ['Large parts of it lie on the far side of the galaxy, hidden behind the bright centre.', 'Mapping the far side is hard: we see our galaxy from the inside.'],
  },
];

export const MILKY_WAY_INFO = {
  id: 'milky-way-info', name: 'The Milky Way', kind: 'Barred spiral galaxy',
  stats: [['Diameter', '≈ 100,000 light-years'], ['Stars', '≈ 100–400 billion'], ['Age', '≈ 13.6 billion years']],
  facts: ['Every star you can see with your eyes at night belongs to it.', 'The view here is an artist-style model; we can\'t photograph our galaxy from outside.'],
};

export const LOCAL_GROUP = [
  {
    id: 'milky-way', name: 'Milky Way', kind: 'Barred spiral galaxy · home',
    stats: [['Diameter', '≈ 100,000 light-years'], ['Stars', '≈ 100–400 billion'], ['Rank in Local Group', '2nd largest']],
    facts: ['Our home galaxy and the second-largest member of the Local Group.', 'Dozens of small dwarf galaxies orbit it as satellites.'],
  },
  {
    id: 'andromeda', name: 'Andromeda (M31)', kind: 'Spiral galaxy',
    stats: [['Distance', '≈ 2.5 million light-years'], ['Stars', '≈ 1 trillion'], ['Rank in Local Group', 'Largest']],
    facts: ['Visible to the naked eye from a dark site: the light you see left it about 2.5 million years ago.', 'It is approaching us. A 2025 study puts the chance of a merger with the Milky Way within 10 billion years at about 50%.'],
  },
  {
    id: 'triangulum', name: 'Triangulum (M33)', kind: 'Spiral galaxy',
    stats: [['Distance', '≈ 2.7 million light-years'], ['Stars', '≈ 40 billion'], ['Rank in Local Group', '3rd largest']],
    facts: ['It holds NGC 604, one of the largest star-forming regions known nearby.', 'It may be a distant companion of Andromeda.'],
  },
  {
    id: 'lmc', name: 'Large Magellanic Cloud', kind: 'Satellite galaxy',
    stats: [['Distance', '≈ 160,000 light-years'], ['Diameter', '≈ 14,000 light-years'], ['Visible from', 'Southern Hemisphere']],
    facts: ['Home to the Tarantula Nebula, the most active star-forming region in the Local Group.', 'Supernova 1987A, the closest seen in centuries, exploded here.'],
  },
  {
    id: 'smc', name: 'Small Magellanic Cloud', kind: 'Satellite galaxy',
    stats: [['Distance', '≈ 200,000 light-years'], ['Diameter', '≈ 7,000 light-years'], ['Visible from', 'Southern Hemisphere']],
    facts: ['A dwarf galaxy being pulled apart by the Milky Way and its larger twin.', 'Named after Ferdinand Magellan, whose crew recorded both clouds.'],
  },
];

export const LOCAL_GROUP_INFO = {
  id: 'local-group-info', name: 'The Local Group', kind: 'Our galaxy group',
  stats: [['Width', '≈ 10 million light-years'], ['Members', 'Dozens of galaxies, mostly dwarfs'], ['Biggest members', 'Andromeda, Milky Way, Triangulum']],
  facts: ['Gravity binds these galaxies together while the wider universe expands away.', 'The Local Group is itself an outlying part of the Virgo Supercluster.'],
};

export const SCALES = [
  { id: 'solar-system', label: 'Solar System', key: '1', caption: 'Planet positions approximate today\'s sky · sizes and distances not to scale' },
  { id: 'milky-way', label: 'Milky Way', key: '2', caption: '≈ 100,000 light-years across · illustrative model' },
  { id: 'local-group', label: 'Local Group', key: '3', caption: '≈ 10 million light-years across · galaxy sizes exaggerated' },
];
