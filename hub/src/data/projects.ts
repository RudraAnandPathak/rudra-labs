import type { ProjectInput } from './types';

/**
 * THE PROJECT REGISTRY
 * --------------------
 * Single source of truth for every project on the site. Order here is the
 * project number (01, 02, ...). To add a project, append one object and drop
 * images in public/images/projects/<slug>/ . Nothing else needs editing.
 * See docs/ADDING_A_PROJECT.md.
 *
 * Rules for this file:
 *  - Only state what is verifiably true of the live project.
 *  - Leave liveUrl / githubUrl out when there is no public link.
 *  - `technologies` lists things actually used; `dataSources` lists the
 *    public datasets the live site names.
 */
export const PROJECTS: ProjectInput[] = [
  {
    slug: 'predictai',
    name: 'PredictAI',
    tagline: 'Upload a document or spreadsheet. Get analysis and a report.',
    category: 'Artificial Intelligence & Predictive Analytics',
    domains: ['artificial-intelligence', 'machine-learning'],
    status: 'completed',
    featured: true,
    featuredOrder: 1,
    intro:
      'PredictAI turns uploaded documents and spreadsheets into analysis you can read and a report you can keep. A Gemini-powered analyst sits on top of the data, and the product keeps a full account system behind it.',
    problem:
      'Most people have spreadsheets and reports they cannot easily interrogate. Doing the analysis by hand is slow, and generic chatbots answer without looking at the actual numbers.',
    overview:
      'PredictAI began as a local Streamlit tool running a small model on a laptop. It was rebuilt as a public web product with a React front end and a FastAPI back end, so the analysis keeps working when the laptop is off. Accounts, API tokens and a notebook-style research workspace sit alongside the analyst.',
    features: [
      'Upload documents and spreadsheets for AI-assisted analysis',
      'Reports generated from the analysis',
      'A Gemini-powered analyst that works on your data',
      'Notebook-style research workspace',
      'User accounts with server-enforced permissions',
      'Personal API tokens so other tools can use an account',
    ],
    technologies: ['React', 'FastAPI', 'Python', 'Gemini', 'Turso (libSQL)', 'Render'],
    architecture: [
      { label: 'React front end', detail: 'The interface people use, served as a static site.' },
      { label: 'FastAPI service', detail: 'Authentication, uploads, analysis jobs and the API, hosted on Render.' },
      { label: 'Turso database', detail: 'The production database, with local SQLite kept for development.' },
      { label: 'Gemini', detail: 'Reasoning over the uploaded data and drafting the analyst’s answers.' },
    ],
    liveUrl: 'https://predictai-production.onrender.com',
    related: ['billsage', 'tenderlens', 'macrovista'],
    theme: { accent: '#8b6cff', identity: 'data', motif: 'signal' },
    note: 'Runs on free-tier hosting, so the first visit can take up to a minute while the server wakes up.',
  },
  {
    slug: 'cosmic-window',
    name: 'Cosmic Window',
    tagline: 'NASA’s open data, as a window onto the sky.',
    category: 'Astronomy & Space Exploration',
    domains: ['space-exploration'],
    status: 'completed',
    intro:
      'Cosmic Window brings NASA’s public data into one atmospheric site: the astronomy picture of the day, near-Earth asteroids, Earth photographed from space and the agency’s image library.',
    problem:
      'NASA publishes extraordinary open data, but it lives behind separate APIs and archives that are not designed for browsing.',
    overview:
      'The site is built around a star-field aesthetic with a near-3D feel. It also carries a small game, Asteroid Defender, built on the same theme.',
    features: [
      'Astronomy Picture of the Day',
      'Near-Earth asteroid data',
      'Earth from space (EPIC imagery)',
      'NASA image library search',
      'Asteroid Defender, a browser game',
    ],
    technologies: ['NASA open APIs', 'Cloudflare Pages'],
    dataSources: ['NASA APOD', 'NASA near-Earth object data', 'NASA EPIC', 'NASA Image and Video Library'],
    liveUrl: 'https://cosmicwindow1.pages.dev',
    related: ['universe-atlas'],
    theme: { accent: '#8fa6ff', identity: 'atmospheric', motif: 'orbit' },
  },
  {
    slug: 'universe-atlas',
    name: 'Universe Atlas',
    tagline: 'Start at the Sun. Zoom out to the Local Group.',
    category: 'Space Exploration',
    domains: ['space-exploration'],
    status: 'completed',
    intro:
      'Universe Atlas is an interactive journey from the Solar System through the Milky Way to the galaxies of the Local Group, with real facts and figures at every stop.',
    problem:
      'Numbers about the cosmos are so large that they stop meaning anything. A sense of scale has to be experienced, not read.',
    overview:
      'The atlas is organised as three zoom levels: Solar System, Milky Way and Local Group. A side panel lists the objects in view, and the site adds guided tours, an exoplanet lab and a live sky chart.',
    features: [
      'Three zoom levels, from planets to neighbouring galaxies',
      'An “objects in view” panel that follows the camera',
      'Guided tours',
      'Exoplanet lab',
      'Live sky chart',
    ],
    technologies: ['Three.js', 'WebGL', 'NASA data', 'Cloudflare Pages'],
    liveUrl: 'https://universe-atlas.pages.dev',
    related: ['cosmic-window'],
    theme: { accent: '#f2b45a', identity: 'atmospheric', motif: 'orbit' },
  },
  {
    slug: 'civiclens',
    name: 'CivicLens',
    tagline: 'Your city has a story. Check where every figure came from.',
    category: 'Civic Intelligence & Geospatial Technology',
    domains: ['civic-technology'],
    status: 'completed',
    featured: true,
    featuredOrder: 2,
    intro:
      'CivicLens turns public data into clear views of how Indian cities work, from census population to live air quality, and puts a status beside every figure so you can see how far to trust it.',
    problem:
      'City data in India is scattered, inconsistent and often contradictory. Sources disagree on basic facts such as a city’s population, and most tools quietly average the disagreement away.',
    overview:
      'Every figure carries one of four statuses: verified, corroborated, estimated or unavailable. When sources disagree, CivicLens keeps every reading, says which one it displays and why, and never averages them. A Source Intelligence section opens the evidence behind any number. Indicators that are simulated for demonstration are labelled as simulated on every row.',
    features: [
      'Profiles for hundreds of Indian cities across every state and union territory',
      'A bubble map explorer sized by Census population',
      'Status labels on every figure: verified, corroborated, estimated, unavailable',
      'Source Intelligence: readings from each source, with discrepancies shown',
      'City comparison and a data explorer',
      'Live modelled air quality for selected cities',
    ],
    technologies: ['Leaflet', 'OpenStreetMap'],
    dataSources: ['Census of India 2001 and 2011', 'Open-Meteo Air Quality API (CAMS)', 'OpenStreetMap'],
    liveUrl: 'https://civic-lens-2in.pages.dev',
    related: ['samvidhaan-setu', 'aegisgrid', 'terrapulse'],
    theme: { accent: '#35c9e8', identity: 'cartographic', motif: 'contour' },
  },
  {
    slug: 'cyberwatch',
    name: 'CyberWatch',
    tagline: 'Understand the threats. Protect the digital world.',
    category: 'Cybersecurity',
    domains: ['cybersecurity'],
    status: 'completed',
    intro:
      'CyberWatch is a defensive cybersecurity observatory that brings public vulnerability data, exploited-vulnerability intelligence, Indian advisories and plain-language lessons into one place.',
    problem:
      'Security information is spread across feeds written for specialists. Ordinary people and students have no single place that explains what a vulnerability is and how worried to be.',
    overview:
      'Every record shows where it came from, when, and how much to trust it. The site is deliberately defensive: it never scans systems, runs exploits or collects credentials, and its phishing examples are fictional and harmless.',
    features: [
      'Vulnerability explorer over the public NVD',
      'Known-exploited and exploit-probability intelligence',
      'Indian cybersecurity centre with CERT-In advisories',
      'Phishing lab with fictional examples',
      'Habit scorecard and a learning centre',
      'A data page explaining how each record is sourced and rated',
    ],
    technologies: ['Cloudflare Pages'],
    dataSources: ['NIST NVD', 'CISA KEV', 'FIRST EPSS', 'MITRE CWE', 'CERT-In', 'Have I Been Pwned breach list', 'Wikidata'],
    liveUrl: 'https://cyberwatch-8i5.pages.dev',
    related: ['civiclens', 'aegisgrid'],
    theme: { accent: '#3fd0e0', identity: 'data', motif: 'lattice' },
  },
  {
    slug: 'terrapulse',
    name: 'TerraPulse',
    tagline: 'Understand our planet. Track its changes. Examine its futures.',
    category: 'Environmental Intelligence',
    domains: ['environmental-technology', 'scientific-research'],
    status: 'completed',
    intro:
      'TerraPulse brings satellite observations, ground measurements and climate projections into one research workspace, with every number traced to its source and labelled observed, estimated, modelled or projected.',
    problem:
      'Climate and environmental data come from dozens of agencies in different formats, and charts routinely blur the line between what was measured and what was modelled.',
    overview:
      'Modules cover an Earth explorer, atmosphere, forests, oceans, wildfires, climate, water and environmental risk, plus historical analysis and a research assistant. Each chart states whether it shows observations, reanalysis or projections.',
    features: [
      'Earth explorer with satellite layers',
      'Atmosphere, forest, ocean, wildfire and water modules',
      'Climate observatory: warming trends and CMIP6 projections under four scenarios',
      'Every dataset validated and linked to its publisher',
      'A research assistant for questions about the data',
    ],
    technologies: ['WebGL maps', 'Cloudflare Pages'],
    dataSources: ['NASA GISS, GIBS, POWER, FIRMS', 'NOAA', 'Copernicus C3S and CAMS', 'NSIDC', 'FAO', 'Global Forest Watch', 'EM-DAT', 'World Bank'],
    liveUrl: 'https://terrapulse-67y.pages.dev',
    related: ['civiclens', 'universe-atlas', 'macrovista'],
    theme: { accent: '#9ccf5a', identity: 'scientific', motif: 'contour' },
  },
  {
    slug: 'aegisgrid',
    name: 'AegisGrid',
    tagline: 'The infrastructure that powers, connects and sustains the world.',
    category: 'Infrastructure & Security',
    domains: ['civic-technology'],
    status: 'completed',
    intro:
      'AegisGrid explores electricity, transport, water and digital connectivity across 217 economies, with a source on every figure.',
    problem:
      'Infrastructure data is spread across many publishers and rarely compared side by side.',
    overview:
      'The platform draws on dozens of open datasets and presents them on maps with sources attached.',
    technologies: ['Cloudflare Workers AI', 'Maps'],
    dataSources: ['53 open datasets'],
    related: ['civiclens', 'cyberwatch', 'terrapulse'],
    theme: { accent: '#7ab2ff', identity: 'engineering', motif: 'network' },
    note: 'A public link for AegisGrid has not been added to this site yet.',
  },
  {
    slug: 'avis',
    name: 'AVIS',
    tagline: 'A solar-powered station that gives birds clean water, and photographs its visitors.',
    category: 'Autonomous Visual & Environmental Monitoring',
    domains: ['autonomous-systems'],
    status: 'in-development',
    featured: true,
    featuredOrder: 3,
    intro:
      'AVIS, the Autonomous Vision-based Intelligent Station, is a solar-powered rooftop station that collects and filters rainwater for birds and photographs the birds that use it.',
    problem:
      'Urban birds struggle for clean water, and watching them without disturbing them takes a patient, always-on camera that does not depend on mains power.',
    overview:
      'AVIS is a personal engineering project documented as Prototype V1. The solar subsystem is built and running, the Arduino side works, and the ESP32-CAM has captured many test photographs that an AI analyst has used to identify visitors. The serial link between the Arduino and the camera module was still being debugged at the last engineering update.',
    features: [
      'Solar power subsystem, built and running',
      'Arduino Uno control side, working',
      'ESP32-CAM photo capture, tested outdoors',
      'AI-assisted identification of photographed visitors',
    ],
    technologies: ['Arduino Uno', 'ESP32-CAM', 'Solar power'],
    architecture: [
      { label: 'Solar subsystem', detail: 'Panel and storage that power the station without mains electricity.' },
      { label: 'Arduino Uno', detail: 'Controls the station’s hardware.' },
      { label: 'ESP32-CAM', detail: 'Captures photographs of visitors.' },
      { label: 'AI analysis', detail: 'Identifies the subject in captured photographs.' },
    ],
    related: ['terrapulse'],
    theme: { accent: '#e8935f', identity: 'engineering', motif: 'blueprint' },
    note: 'AVIS is a hardware project and has no website or public repository.',
  },
  {
    slug: 'eduroute',
    name: 'EduRoute',
    tagline: 'Plan your route to a university abroad.',
    category: 'Education Technology',
    domains: ['education-technology', 'artificial-intelligence'],
    status: 'completed',
    intro:
      'EduRoute helps students research universities and scholarships abroad. Every figure names its source and the date it was checked, and where a fact has not been verified it says so instead of guessing.',
    problem:
      'Tuition, test requirements and deadlines are scattered across university sites, often out of date, and shortlists get built on unverified numbers.',
    overview:
      'The platform pairs sourced university and scholarship records with planning tools: a profile analyser, application planner, cost calculator, eligibility checker, document checklist, a world map and country guides, plus an AI counsellor whose answers cite records or are labelled as general.',
    features: [
      'Hundreds of university, programme and scholarship records, each with source links',
      'Profile analyser and opportunity matching',
      'Application planner with deadline tracking',
      'Cost calculator, eligibility checker and document checklist',
      'Compare view, world map and country guides',
      'AI counsellor with cited answers',
    ],
    technologies: ['Cloudflare Pages', 'Pages Functions', 'Cloudflare D1', 'Gemini'],
    architecture: [
      { label: 'Static front end', detail: 'Served from Cloudflare Pages.' },
      { label: 'Pages Functions', detail: 'Server-side routes for search, records and the counsellor.' },
      { label: 'D1 database', detail: 'Universities, programmes, scholarships and their sources.' },
      { label: 'Gemini', detail: 'Powers the counsellor, answering from the stored records.' },
    ],
    liveUrl: 'https://eduroute-464.pages.dev',
    related: ['samvidhaan-setu', 'thinkforge'],
    theme: { accent: '#5b7bff', identity: 'editorial', motif: 'route' },
  },
  {
    slug: 'samvidhaan-setu',
    name: 'Samvidhaan Setu',
    tagline: 'A bridge between the Constitution and everyday life.',
    category: 'Legal & Civic Technology',
    domains: ['civic-technology', 'artificial-intelligence'],
    status: 'completed',
    intro:
      'Samvidhaan Setu helps people understand the Indian Constitution and their rights through plain-language explanations, real sources and honest labels on what is verified and what is not.',
    problem:
      'The Constitution is public but hard to read, and most people meet it only when something goes wrong.',
    overview:
      'Every Article appears with a plain-language explanation beside the original text. An assistant answers questions in Hindi and English by citing real Articles, amendments and judgments, or says it cannot answer. The site gives general information only and is not legal advice.',
    features: [
      'The Constitution, Article by Article, with plain-language explanations',
      'An assistant that cites Articles, amendments and judgments, in Hindi and English',
      'Know your rights: arrest, FIR, legal aid, privacy, RTI',
      'Judgment explorer linked to the Articles it interprets',
      'Document explainer that reads files in the browser and never uploads them',
      'Constitution visualiser, civic observatory and a quiz arena',
    ],
    technologies: ['Gemini', 'Cloudflare Pages'],
    liveUrl: 'https://samvidhaan-setu.pages.dev',
    related: ['civiclens', 'eduroute', 'tenderlens'],
    theme: { accent: '#d89b1d', surface: 'paper', identity: 'civic', motif: 'route' },
  },
  {
    slug: 'thinkforge',
    name: 'THINKFORGE',
    tagline: 'Think. Solve. Discover.',
    category: 'Technology & Problem Solving',
    domains: ['education-technology'],
    status: 'completed',
    intro:
      'THINKFORGE is a numbered archive of problems in mathematics, physics and computation. Each has a single answer checked on the server; commit to yours and the full solution opens.',
    problem:
      'Good problems are hard to find in one place, and answer keys that are visible up front remove the point of attempting them.',
    overview:
      'Problems are numbered, rated by difficulty and grouped into fields. A daily challenge, an anonymous leaderboard and platform statistics sit alongside a publisher dashboard for adding new problems.',
    features: [
      'Numbered problem archive across mathematics, physics, computer science and reasoning',
      'Server-checked answers; the solution opens after you commit',
      'Daily challenge',
      'Anonymous leaderboard and platform statistics',
      'Publisher dashboard',
    ],
    technologies: ['Cloudflare Workers', 'Cloudflare D1', 'Cloudflare R2'],
    liveUrl: 'https://thinkforge-1kr.pages.dev',
    related: ['eduroute'],
    theme: { accent: '#8c6a1f', surface: 'paper', identity: 'editorial', motif: 'ledger' },
    note: 'The official project list spells this name “ThinForge”; the live site is titled THINKFORGE.',
  },
  {
    slug: 'krishimitra',
    name: 'KrishiMitra',
    tagline: 'Grow smarter. Farm better.',
    category: 'Agricultural Technology',
    domains: ['agriculture', 'artificial-intelligence'],
    status: 'completed',
    intro:
      'KrishiMitra is an agricultural companion for Indian farmers in Hindi and English, starting with Uttar Pradesh, covering crop choice, soil, weather, irrigation, prices and government schemes.',
    problem:
      'Farming decisions depend on weather, soil, water and prices that change constantly, and advice that invents numbers can cost a season.',
    overview:
      'Every tool says where its numbers come from, shows its assumptions and says when it does not know. KrishiMitra does not predict yield or income, does not invent prices, weather or scheme amounts and does not give pesticide doses. No account is needed: farm details stay on the device.',
    features: [
      'Crop advisor, soil report reader and plant-health guidance',
      'Weather with source and time, and irrigation planning from ET0 (FAO-56)',
      'Fertiliser calculator and farm economics from your own numbers',
      'Market prices with date and source on every row',
      'Government schemes with an eligibility check',
      'Farming calendar and an assistant that answers in Hindi or English',
    ],
    technologies: ['Gemini', 'Cloudflare Pages'],
    liveUrl: 'https://krishimitra-e62.pages.dev',
    related: ['terrapulse', 'billsage'],
    theme: { accent: '#6fbf73', identity: 'atmospheric', motif: 'contour' },
  },
  {
    slug: 'billsage',
    name: 'BillSage',
    tagline: 'Understand every rupee you pay.',
    category: 'Financial Technology',
    domains: ['financial-technology', 'artificial-intelligence'],
    status: 'completed',
    intro:
      'BillSage explains electricity, water and gas bills: each charge in plain language, every sum recomputed, and an estimate of what comes next.',
    problem:
      'Utility bills mix slabs, fixed charges, duties and subsidies in ways that are hard to verify, and tools that guess at what is wrong make things worse.',
    overview:
      'The arithmetic is done by code and shown, not guessed by AI. BillSage says “missing” instead of filling in a number it cannot find, separates what is proven from what is only worth asking about, and never claims a provider overcharged you. Bills stay in the browser.',
    features: [
      'Reads PDF, JPG or PNG bills; you review every field',
      'Recomputes units, rates and totals and shows the working',
      'Explains energy, fixed, tax, duty and subsidy lines',
      'Consumption history and a forecast with a stated method and range',
      'Comparison with a tariff you provide, marked unverified',
      'Drafts a review request letter; exports PDF and CSV',
    ],
    technologies: ['Gemini', 'Cloudflare Pages'],
    architecture: [
      { label: 'Upload', detail: 'A PDF, image or manual entry.' },
      { label: 'Review', detail: 'You check and correct everything that was read.' },
      { label: 'Understand', detail: 'Each charge explained and every calculation checked.' },
      { label: 'Act', detail: 'Forecast, savings estimate, review letter or export.' },
    ],
    liveUrl: 'https://billsage.pages.dev',
    related: ['tenderlens', 'predictai', 'macrovista'],
    theme: { accent: '#3f86e0', identity: 'enterprise', motif: 'ledger' },
  },
  {
    slug: 'tenderlens',
    name: 'TenderLens',
    tagline: 'Understand every tender. Pursue every opportunity.',
    category: 'Government Procurement Intelligence',
    domains: ['procurement-intelligence', 'artificial-intelligence'],
    status: 'completed',
    featured: true,
    featuredOrder: 5,
    intro:
      'TenderLens reads government tender documents for Indian businesses and tells them what the tender requires, when it closes and what could go wrong, with the page number beside every answer.',
    problem:
      'Eligibility rules, security amounts, penalties and cut-off times are spread across dozens of pages and annexures. Reading them properly takes hours, and a missed clause is expensive.',
    overview:
      'Nothing is shown as extracted unless the words behind it exist in the document. If an AI suggestion cannot be matched to a quote, it is thrown away, and where the tender is silent the result reads “Not specified”. The bid and no-bid view is a decision aid and never predicts a win.',
    features: [
      'Extracts the details bidders look for, each with its source page',
      'Eligibility check against figures you enter',
      'Bid or no-bid view: strengths, weaknesses, gaps and risks',
      'Compliance checklist built from the tender’s own document list',
      'Side-by-side comparison of two to four tenders',
      'Deadline tracking from dates the tender actually states',
      'Question answering from the tender’s own passages',
      'PDF, Word and CSV reports',
    ],
    technologies: ['Gemini (optional)', 'Document extraction', 'Cloudflare Pages'],
    architecture: [
      { label: 'Add the tender', detail: 'Upload a PDF, Word or text file. It is read in the browser first.' },
      { label: 'See what it says', detail: 'Every extracted value carries a page tab that opens the original words.' },
      { label: 'Decide and prepare', detail: 'Check eligibility, weigh risks, work through the checklist, watch deadlines.' },
    ],
    liveUrl: 'https://tenderlens.pages.dev',
    related: ['billsage', 'predictai', 'samvidhaan-setu'],
    theme: { accent: '#f0b429', identity: 'enterprise', motif: 'ledger' },
  },
  {
    slug: 'synbiox',
    name: 'SynBioX',
    tagline: 'Explore the connections behind life.',
    category: 'Biomedical Research Intelligence',
    domains: ['scientific-research', 'artificial-intelligence'],
    status: 'completed',
    featured: true,
    featuredOrder: 6,
    intro:
      'SynBioX is a biomedical research platform that follows a question across literature, genes, proteins, drugs and clinical trials, and shows where every fact came from.',
    problem:
      'Biomedical knowledge is scattered across literature databases, gene and protein records, drug labels and trial registries, and the links between them are rarely visible.',
    overview:
      'SynBioX queries those sources directly through a Cloudflare back end, links what they say about each other and draws the result as a knowledge graph where every connection shows its evidence. Gemini explains papers and answers questions using only the retrieved text. It is built for learning and research, not for diagnosis or treatment decisions.',
    features: [
      'Research explorer over Europe PMC and PubMed',
      'Disease, gene, protein and drug intelligence pages',
      'Clinical trial search and comparison',
      'Knowledge graph with the evidence behind each edge',
      'AI research analyst with linked citations',
      'Global observatory, visual lab and exportable reports',
    ],
    technologies: ['Cloudflare Pages', 'Cloudflare back end', 'Gemini', 'WebGL 3D'],
    dataSources: ['Europe PMC', 'NCBI', 'UniProt', 'Ensembl', 'Open Targets', 'ClinicalTrials.gov', 'openFDA', 'WHO GHO'],
    architecture: [
      { label: 'Ask or search', detail: 'Start from a disease, gene, drug, trial, paper or a plain question.' },
      { label: 'Retrieve records', detail: 'A Cloudflare back end queries the public sources and caches results with timestamps.' },
      { label: 'Connect and explain', detail: 'Relationships are linked with their evidence; Gemini answers from the retrieved text.' },
      { label: 'Save and share', detail: 'Keep research in the browser workspace and export reports.' },
    ],
    liveUrl: 'https://synbiox-1jp.pages.dev',
    related: ['neuroscope', 'terrapulse'],
    theme: { accent: '#3fe0f0', identity: 'scientific', motif: 'lattice' },
  },
  {
    slug: 'neuroscope',
    name: 'NeuroScope',
    tagline: 'Discover knowledge. Connect ideas. Explore science.',
    category: 'Scientific Research & Discovery',
    domains: ['scientific-research', 'artificial-intelligence'],
    status: 'completed',
    featured: true,
    featuredOrder: 4,
    intro:
      'NeuroScope is a map of research. Each dot is a real paper placed by the words it uses and coloured by discipline, with search, citation tracing and trend detection on top.',
    problem:
      'Science is too large to browse, and citation counts and headlines tempt readers to treat attention as correctness.',
    overview:
      'A paper is treated as a claim, not a verdict. Findings are shown as what the authors report, with the study type and caveats beside them, and citation counts are never turned into a ranking of correctness. The index is a sample of open-access works, and the site says so.',
    features: [
      'Semantic map of papers coloured by discipline',
      'Keyword, semantic or hybrid search with a reason for each result',
      'Knowledge graph that draws citations and similarity differently',
      'Citation explorer, trend detection and a comparison lab',
      'Concept pages, a research timeline and a sourced report studio',
    ],
    technologies: ['Cloudflare Pages', 'Gemini'],
    dataSources: ['OpenAlex', 'arXiv', 'Europe PMC', 'Wikipedia'],
    liveUrl: 'https://neuroscope.pages.dev',
    related: ['synbiox', 'terrapulse'],
    theme: { accent: '#a78bfa', identity: 'scientific', motif: 'network' },
  },
  {
    slug: 'macrovista',
    name: 'MacroVista',
    tagline: 'Understand the world economy.',
    category: 'Economic Intelligence',
    domains: ['financial-technology', 'artificial-intelligence'],
    status: 'completed',
    intro:
      'MacroVista compares countries, follows prices and trade, tests scenarios and shows the evidence behind every number. Every value is a real World Bank observation, shown with its year.',
    problem:
      'Economic data is public but fragmented, and dashboards often smooth over missing values and mix years without saying so.',
    overview:
      'Where a country has no value the page says so instead of filling the gap. Rankings use one common year per indicator, trade views show goods only and name their source, and risk is shown by indicator with no single score.',
    features: [
      'Economy explorer across 21 indicators',
      'Country profiles and a comparison workspace',
      'Trade explorer and relationship map from reported trade values',
      'Scenario engine for oil, currency, rates, recession and disruption, not forecasts',
      'Risk monitor with indicators by category',
      'Economic analyst and reports',
    ],
    technologies: ['WebGL globe', 'Gemini', 'Cloudflare Pages'],
    dataSources: ['World Bank WDI', 'World Bank WITS (UN Comtrade)'],
    liveUrl: 'https://macrovista.pages.dev',
    related: ['billsage', 'predictai', 'terrapulse'],
    theme: { accent: '#4ad8ff', identity: 'data', motif: 'orbit' },
  },
  {
    slug: 'orbitwatch',
    name: 'OrbitWatch',
    tagline: 'Every active satellite on a live 3D Earth.',
    category: 'Orbital Tracking',
    domains: ['space-exploration', 'artificial-intelligence'],
    status: 'completed',
    intro:
      'OrbitWatch puts active satellites and major debris fields on a live 3D Earth and predicts passes over your city, with orbits propagated in your browser.',
    problem:
      'Thousands of objects circle the Earth, but public orbital data arrives as element sets that mean little until they are propagated and drawn.',
    overview:
      'Orbital elements come from CelesTrak and are propagated with SGP4 in the browser. Your location is used only on your device to predict passes.',
    features: [
      'Live 3D Earth with active satellites and major debris fields',
      'Search by satellite name or NORAD number',
      'Orbit layers: LEO, MEO, GEO and HEO',
      'Pass predictions for the ISS and other satellites over your city',
      'Recent launches',
      'Ask Orbit assistant',
    ],
    technologies: ['SGP4 in the browser', 'Cloudflare Pages'],
    dataSources: ['CelesTrak GP data'],
    liveUrl: 'https://orbitwatch-e4n.pages.dev',
    related: ['cosmic-window', 'universe-atlas'],
    theme: { accent: '#7fb8ff', identity: 'atmospheric', motif: 'orbit' },
  },
  {
    slug: 'circuitforge',
    name: 'CircuitForge',
    tagline: 'Design, connect, code, simulate, engineer.',
    category: 'Electronics Engineering',
    domains: ['electronics-engineering', 'education-technology', 'artificial-intelligence'],
    status: 'completed',
    intro:
      'CircuitForge is an electronics workbench in the browser: place parts, wire them, check the circuit for mistakes and simulate it before anything is soldered.',
    problem:
      'Beginners wire circuits by trial and error, and the first sign of a mistake is often a burnt part.',
    overview:
      'Circuits are solved with modified nodal analysis for DC and transient results, and an electrical rule check flags problems such as short circuits and unconnected supply pins. The assistant runs on Gemini through a server-side function, so no key reaches the browser.',
    features: [
      'Schematic editor with a library of 130 components',
      'DC and transient simulation (modified nodal analysis)',
      'Electrical rule check',
      '16 engineering calculators',
      'Pinout lab for boards and chips',
      '6 starter templates',
      'AI engineering assistant',
      'Project sync to the cloud',
    ],
    technologies: ['React', 'TypeScript', 'Gemini', 'Cloudflare Pages Functions', 'Cloudflare D1'],
    architecture: [
      { label: 'Editor', detail: 'Parts and wires are kept as a typed netlist in the browser.' },
      { label: 'Solver', detail: 'An MNA solver computes node voltages and branch currents for DC and transient runs.' },
      { label: 'Checks', detail: 'The rule check reads the same netlist before simulation.' },
      { label: 'Assistant', detail: 'A Pages Function sends the circuit context to Gemini and returns the answer.' },
    ],
    liveUrl: 'https://circuitforge-7j6.pages.dev',
    related: ['avis', 'aegisgrid'],
    theme: { accent: '#ffb547', identity: 'engineering', motif: 'blueprint' },
  },
  {
    slug: 'chronoverse',
    name: 'ChronoVerse',
    tagline: 'Human civilisation through geography, chronology and evidence.',
    category: 'History and Humanities',
    domains: ['history-humanities', 'education-technology', 'artificial-intelligence'],
    status: 'completed',
    intro:
      'ChronoVerse lets you move through human history on a timeline and an atlas, with 61 civilisations, 57 people and 69 events, each tied to its sources.',
    problem:
      'History is usually taught as separate lists of dates, places and names, and maps often draw borders more precisely than the evidence allows.',
    overview:
      'Civilisations are placed by region and period with no invented borders, and uncertain dates are shown as uncertain. The research assistant answers from the archive and cites the entries it used.',
    features: [
      'Profiles of 61 civilisations, 57 people and 69 events',
      'Interactive timeline',
      'Atlas of regions and periods, with no invented borders',
      'Research assistant with citations from the archive',
      'Today in History',
    ],
    technologies: ['React', 'TypeScript', 'd3-geo', 'Gemini', 'Cloudflare Pages Functions'],
    dataSources: ['Natural Earth', 'Wikipedia (Today in History)'],
    liveUrl: 'https://chronoverse-ct2.pages.dev',
    related: ['universe-atlas', 'eduroute'],
    theme: { accent: '#d9a86c', identity: 'editorial', motif: 'contour' },
  },
];
