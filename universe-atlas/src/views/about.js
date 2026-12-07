import { h, sourcesList, store, toast } from '../ui.js';
import { REFS } from '../content/refs.js';

export const FEEDBACK_EMAIL = ''; // set before release to enable mailto; empty = copy-to-clipboard fallback
export function mount(root, { replayTour } = {}) {
  const msg = h('textarea', { rows: 5, placeholder: 'What worked, what broke, what would you like to see?', 'aria-label': 'Feedback message' });
  const send = () => {
    const text = msg.value.trim();
    if (!text) { toast('Write a message first.'); return; }
    const body = `${text}\n\n— Universe Atlas v2 · ${navigator.userAgent}`;
    if (FEEDBACK_EMAIL) location.href = `mailto:${FEEDBACK_EMAIL}?subject=${encodeURIComponent('Universe Atlas feedback')}&body=${encodeURIComponent(body)}`;
    else if (navigator.clipboard) navigator.clipboard.writeText(body).then(() => toast('Feedback copied. Send it to Rudra Labs.'), () => toast('Could not copy. Select the text and copy it manually.'));
    else toast('Select the text and copy it to send to Rudra Labs.');
  };
  root.append(
    h('section', h('p', { class: 'kind' }, 'Rudra Labs · Project 01'), h('h2', 'Universe Atlas'), h('p', { class: 'tagline' }, 'Explore Beyond What You Know.'),
      h('p', 'Universe Atlas is an interactive guide to the cosmos: a 3D atlas from the Solar System to the Local Group, plus guided journeys, a sourced object database, an exoplanet lab, a computed sky chart, live NASA feeds, mission summaries, a cosmic time machine, quizzes and tools. Developed by Rudra Labs.'),
      h('button', { class: 'ghost-btn', type: 'button', onclick: replayTour }, 'Replay the introduction')),
    h('section', h('h3', 'How we handle data'), h('ul', { class: 'facts' },
      h('li', 'Reference facts are bundled, rounded published values, each with named sources. Estimates are labelled as estimates.'),
      h('li', 'Planet, Sun and Moon positions are computed on your device from JPL approximate orbital elements and a truncated lunar series. They are a model, accurate to arcminutes for the planets and about half a degree for the Moon. They are not live observations.'),
      h('li', 'The 3D views are compressed models: real distances and sizes cannot be drawn to scale. Galaxy images in 3D are procedurally generated illustrations.'),
      h('li', 'Live panels (Astronomy Picture of the Day, recent NASA images, near-Earth asteroid approaches, new exoplanets, the full exoplanet catalogue) fetch directly from NASA services when you open them, show when and where the data came from, and report "unavailable" if a service fails or returns placeholder content. Nothing is simulated or substituted.'),
      h('li', 'Mission statuses are dated snapshots verified against official pages. Use the links for the latest.'),
      h('li', 'A planet inside a "habitable zone" is not necessarily habitable. The zone is a starlight-only calculation.'),
      h('li', 'Your quiz progress, location (if you enter one) and last position are stored only in this browser. Nothing is sent to Rudra Labs.'))),
    h('section', h('h3', 'Technology stack'), h('ul', { class: 'facts' }, h('li', 'Three.js (WebGL) for 3D; Vite for building; plain JavaScript modules, CSS and HTML5 canvas/SVG for everything else.'), h('li', 'No tracking, no third-party scripts. Google Fonts are used for typography; the app works with system fonts if they are blocked.'), h('li', 'Hosted as a static site on Cloudflare Pages.'))),
    h('section', h('h3', 'Scientific references and credits'), h('ul', { class: 'facts' }, Object.values(REFS).map((r) => h('li', r.url ? h('a', { href: r.url, target: '_blank', rel: 'noopener noreferrer' }, r.label) : r.label))),
      h('p', { class: 'muted small' }, 'Images in the app come from the NASA Image and Video Library and NASA APIs with their credits; NASA content is generally not copyrighted, but individual items can carry other credits. APOD images may be copyrighted by their authors.')),
    h('section', h('h3', 'Project documentation'), h('p', 'The source distribution includes README.md plus docs/ARCHITECTURE.md, docs/DATA-SOURCES.md, docs/TESTING.md and docs/CHANGELOG.md.')),
    h('section', h('h3', 'Feedback'), h('p', FEEDBACK_EMAIL ? 'Your message opens in your email app.' : 'This build has no mailbox configured, so the button copies your message to the clipboard for you to send.'), msg, h('button', { class: 'primary-btn small', type: 'button', onclick: send }, FEEDBACK_EMAIL ? 'Open in email' : 'Copy feedback')),
    h('p', { class: 'muted small' }, 'Universe Atlas v2 · © Rudra Labs'));
}
