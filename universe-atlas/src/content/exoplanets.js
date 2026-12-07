// Curated exoplanet set (bundled so the Lab always works offline).
// Values are rounded literature values (NASA Exoplanet Archive and discovery papers). null = not measured.
// mMin = true when the mass is a minimum mass (M sin i). status: confirmed | candidate | theoretical.
// R in Earth radii, M in Earth masses, P in days, a in AU, Teq in K (equilibrium temperature, not a measured surface temperature).
export const EARTH = { name: 'Earth', rE: 1, mE: 1, P: 365.25, a: 1, teq: 255, hostTeff: 5772, hostL: 1 };
const E = (o) => ({ status: 'confirmed', mMin: false, ...o });
export const EXOPLANETS = [
  E({ id: '51-peg-b', name: '51 Pegasi b', host: '51 Pegasi', year: 1995, method: 'Radial velocity', distLy: 50.9, rE: null, mE: 146, mMin: true, P: 4.23, a: 0.0527, teq: null, hostTeff: 5790, hostL: 1.3,
    note: 'The first exoplanet found around a Sun-like star. Its discovery earned Michel Mayor and Didier Queloz the 2019 Nobel Prize in Physics. A "hot Jupiter": Jupiter-like but orbiting in about four days.', refs: ['exoArchive', 'simbad'] }),
  E({ id: 'psr-b1257-c', name: 'PSR B1257+12 c', host: 'PSR B1257+12 (pulsar)', year: 1992, method: 'Pulsar timing', distLy: 2300, rE: null, mE: 4.3, mMin: true, P: 66.5, a: 0.36, teq: null, hostTeff: null, hostL: null,
    note: 'Among the first confirmed exoplanets (1992), found through tiny timing variations in a millisecond pulsar. Harsh radiation from the pulsar makes it a very different world from Earth.', refs: ['exoArchive'] }),
  E({ id: 'hd-209458-b', name: 'HD 209458 b', host: 'HD 209458', year: 1999, method: 'Transit', distLy: 159, rE: 15.2, mE: 219, P: 3.52, a: 0.0475, teq: 1450, hostTeff: 6065, hostL: 1.65,
    note: 'The first exoplanet seen to transit its star, and the first with a detected atmosphere (sodium, 2001).', refs: ['exoArchive'] }),
  E({ id: 'hd-189733-b', name: 'HD 189733 b', host: 'HD 189733', year: 2005, method: 'Transit', distLy: 64.5, rE: 12.7, mE: 362, P: 2.22, a: 0.0312, teq: 1200, hostTeff: 5050, hostL: 0.35,
    note: 'A hot Jupiter whose colour was measured by Hubble: deep blue, probably from silicate cloud particles rather than water.', refs: ['exoArchive'] }),
  E({ id: '55-cnc-e', name: '55 Cancri e', host: '55 Cancri', year: 2004, method: 'Radial velocity (transit seen 2011)', distLy: 41, rE: 1.88, mE: 8.0, P: 0.737, a: 0.0154, teq: 1950, hostTeff: 5196, hostL: 0.6,
    note: 'A super-Earth orbiting in 17 hours, so close that its day side is hot enough for molten rock. Often called a "lava world" candidate.', refs: ['exoArchive'] }),
  E({ id: 'gj-1214-b', name: 'GJ 1214 b', host: 'GJ 1214', year: 2009, method: 'Transit', distLy: 48, rE: 2.7, mE: 8.2, P: 1.58, a: 0.0143, teq: 550, hostTeff: 3250, hostL: 0.003,
    note: 'A sub-Neptune. JWST thermal measurements (2023) point to a thick, hazy atmosphere rich in heavy elements.', refs: ['exoArchive'] }),
  E({ id: 'kepler-16-b', name: 'Kepler-16 b', host: 'Kepler-16 (binary star)', year: 2011, method: 'Transit', distLy: 245, rE: 8.45, mE: 105, P: 228.8, a: 0.705, teq: null, hostTeff: null, hostL: null,
    note: 'The first confirmed circumbinary planet: it orbits two stars at once, so its sky has two suns. Habitable-zone calculation is skipped because the host is a binary.', refs: ['exoArchive'] }),
  E({ id: 'kepler-22-b', name: 'Kepler-22 b', host: 'Kepler-22', year: 2011, method: 'Transit', distLy: 640, rE: 2.4, mE: null, P: 289.9, a: 0.849, teq: 262, hostTeff: 5518, hostL: 0.8,
    note: 'The first Kepler planet found inside a habitable zone. Its mass has not been measured, so we do not know if it is rocky, watery or gaseous.', refs: ['exoArchive'] }),
  E({ id: 'proxima-b', name: 'Proxima Centauri b', host: 'Proxima Centauri', year: 2016, method: 'Radial velocity', distLy: 4.25, rE: null, mE: 1.07, mMin: true, P: 11.19, a: 0.0485, teq: 234, hostTeff: 3042, hostL: 0.0017,
    note: 'The closest known exoplanet. It lies in the star\'s habitable zone, but Proxima is a flaring red dwarf, and whether this planet has any atmosphere is unknown.', refs: ['exoArchive', 'simbad'] }),
  E({ id: 'trappist-1-b', name: 'TRAPPIST-1 b', host: 'TRAPPIST-1', year: 2016, method: 'Transit', distLy: 40.7, rE: 1.116, mE: 1.374, P: 1.511, a: 0.01154, teq: 400, hostTeff: 2566, hostL: 0.000553,
    note: 'Innermost of seven Earth-size planets. JWST thermal measurements (2023) suggest it has little or no thick atmosphere.', refs: ['exoArchive'] }),
  E({ id: 'trappist-1-e', name: 'TRAPPIST-1 e', host: 'TRAPPIST-1', year: 2017, method: 'Transit', distLy: 40.7, rE: 0.92, mE: 0.692, P: 6.10, a: 0.02925, teq: 251, hostTeff: 2566, hostL: 0.000553,
    note: 'One of the TRAPPIST-1 planets with an orbit in the habitable zone. Atmosphere studies with JWST are ongoing; no conclusion about habitability can be drawn yet.', refs: ['exoArchive'] }),
  E({ id: 'lhs-3844-b', name: 'LHS 3844 b', host: 'LHS 3844', year: 2018, method: 'Transit', distLy: 49, rE: 1.30, mE: 2.25, P: 0.463, a: 0.00622, teq: 805, hostTeff: 3036, hostL: 0.0015,
    note: 'A hot rocky planet. Spitzer thermal data indicate a bare rock with no substantial atmosphere.', refs: ['exoArchive'] }),
  E({ id: 'kepler-186-f', name: 'Kepler-186 f', host: 'Kepler-186', year: 2014, method: 'Transit', distLy: 580, rE: 1.17, mE: null, P: 129.9, a: 0.432, teq: 188, hostTeff: 3788, hostL: 0.041,
    note: 'The first Earth-size planet found in the habitable zone of another star. Its mass and composition are unmeasured.', refs: ['exoArchive'] }),
  E({ id: 'kepler-452-b', name: 'Kepler-452 b', host: 'Kepler-452', year: 2015, method: 'Transit', distLy: 1400, rE: 1.63, mE: null, P: 384.8, a: 1.046, teq: 265, hostTeff: 5757, hostL: 1.2,
    note: 'Orbits a Sun-like star in about 385 days, which made headlines as an "Earth cousin". Its size suggests it may be a mini-Neptune rather than rocky; its mass has not been measured.', refs: ['exoArchive'] }),
  E({ id: 'toi-700-d', name: 'TOI-700 d', host: 'TOI-700', year: 2020, method: 'Transit', distLy: 101, rE: 1.14, mE: null, P: 37.4, a: 0.163, teq: 269, hostTeff: 3480, hostL: 0.0233,
    note: 'The first Earth-size habitable-zone planet found by TESS.', refs: ['exoArchive'] }),
  E({ id: 'k2-18-b', name: 'K2-18 b', host: 'K2-18', year: 2015, method: 'Transit', distLy: 124, rE: 2.61, mE: 8.6, P: 32.9, a: 0.143, teq: 255, hostTeff: 3457, hostL: 0.0233,
    note: 'A sub-Neptune. JWST detected methane and carbon dioxide (2023). A later claim of a dimethyl-sulfide signal is disputed by other teams; there is no confirmed evidence of life, and whether it has a liquid-water ocean is debated.', refs: ['exoArchive'] }),
  E({ id: 'wasp-76-b', name: 'WASP-76 b', host: 'WASP-76', year: 2016, method: 'Transit', distLy: 640, rE: 20.5, mE: 292, P: 1.81, a: 0.033, teq: 2160, hostTeff: 6329, hostL: null,
    note: 'An ultra-hot Jupiter. Spectra show iron vapour on its day side; interpretations of what happens on its night side are still debated.', refs: ['exoArchive'] }),
  E({ id: 'wasp-121-b', name: 'WASP-121 b', host: 'WASP-121', year: 2015, method: 'Transit', distLy: 880, rE: 19.6, mE: 369, P: 1.275, a: 0.0254, teq: 2360, hostTeff: 6460, hostL: 3.3,
    note: 'An ultra-hot Jupiter so close to its star that tides stretch it into a rugby-ball shape.', refs: ['exoArchive'] }),
  E({ id: 'hr-8799-b', name: 'HR 8799 b', host: 'HR 8799', year: 2008, method: 'Direct imaging', distLy: 133, rE: null, mE: 1900, P: 168000, a: 68, teq: null, hostTeff: 7430, hostL: 4.9,
    note: 'One of four giant planets in the first directly imaged multi-planet system. Mass (≈ 6 Jupiter masses) is model-dependent. The orbital period is on the order of 460 years.', refs: ['exoArchive'] }),
  // ----- candidates (not confirmed)
  { id: 'proxima-c', status: 'candidate', name: 'Proxima Centauri c', host: 'Proxima Centauri', year: 2020, method: 'Radial velocity (+ astrometry)', distLy: 4.25, rE: null, mE: 7, mMin: false, P: 1928, a: 1.49, teq: null, hostTeff: 3042, hostL: 0.0017,
    note: 'A candidate, not a confirmed planet: signal reported in 2020 and not independently settled. Treat these numbers as provisional.', refs: ['exoArchive'] },
  { id: 'alpha-cen-a-s1', status: 'candidate', name: 'Alpha Centauri A candidate "S1"', host: 'Alpha Centauri A', year: 2025, method: 'Direct imaging (JWST/MIRI)', distLy: 4.37, rE: 11.5, mE: 120, mMin: false, P: null, a: 1.5, teq: 225, hostTeff: 5790, hostL: 1.5,
    note: 'Seen once, in August 2024. Two follow-up JWST visits in 2025 did not re-detect it, consistent with orbital motion toward the star\'s glare, so it remains unconfirmed. Radius ≈ 1–1.1 Jupiter radii, mass ≈ 90–150 Earth masses, orbit very uncertain. The team planned another JWST attempt in August 2026; check official sources for the outcome.', refs: ['sanghi'] },
  // ----- theoretical / hypothetical
  { id: 'planet-nine', status: 'theoretical', name: 'Planet Nine', host: 'The Sun', year: 2016, method: 'Inferred from orbits of distant Kuiper-belt objects', distLy: null, rE: null, mE: 7.5, mMin: false, P: null, a: 500, teq: null, hostTeff: null, hostL: null,
    note: 'A hypothesised planet, proposed in 2016 by Konstantin Batygin and Mike Brown to explain the clustering of some distant objects. It has never been observed, other explanations exist, and the numbers here (≈ 5–10 Earth masses, a few hundred AU) are model-dependent ranges.', refs: ['nasaSolar'] },
  { id: 'vulcan', status: 'theoretical', name: 'Vulcan (disproved)', host: 'The Sun', year: 1859, method: 'Predicted to explain Mercury\'s orbit', distLy: null, rE: null, mE: null, P: null, a: 0.2, teq: null, hostTeff: null, hostL: null,
    note: 'A planet proposed by Urbain Le Verrier in 1859 to explain the way Mercury\'s orbit precesses. It does not exist: Einstein\'s general relativity (1915) explained the effect without it. A good reminder of how hypotheses are tested.', refs: ['nasaSolar'] },
  { id: 'theia', status: 'theoretical', name: 'Theia (hypothesised impactor)', host: 'The Sun', year: 1976, method: 'Giant-impact hypothesis for the Moon\'s origin', distLy: null, rE: 0.5, mE: null, P: null, a: 1, teq: null, hostTeff: null, hostL: null,
    note: 'In the leading model, a Mars-sized body struck the early Earth about 4.5 billion years ago and the debris formed the Moon. Theia would have been destroyed in the event, so it cannot be observed; its size here is a rough model assumption.', refs: ['nasaSolar'] },
];
export const exById = new Map(EXOPLANETS.map((p) => [p.id, p]));
