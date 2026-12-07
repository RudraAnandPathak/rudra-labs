import type { Domain } from './types';

/**
 * Domains describe what the work is about. A project lists domain ids; the
 * registry counts them. Adding a project with a new domain id needs no change
 * here: the registry synthesises a neutral domain until you add one.
 */
export const DOMAINS: Domain[] = [
  { id: 'artificial-intelligence', name: 'Artificial Intelligence', description: 'Assistants and analysts that answer from retrieved data, cite what they used and say when they do not know.', color: '#9b87ff' },
  { id: 'machine-learning', name: 'Machine Learning', description: 'Predictive modelling and forecasting on user data, with the assumptions and limits shown beside the result.', color: '#b7a8ff' },
  { id: 'scientific-research', name: 'Scientific Research', description: 'Literature, genes, drugs and trials connected to the evidence behind them.', color: '#e07fa6' },
  { id: 'space-exploration', name: 'Space Exploration', description: 'Open space data, from NASA imagery to live satellite orbits, made explorable.', color: '#8fa6ff' },
  { id: 'environmental-technology', name: 'Environmental Technology', description: 'Observed, modelled and projected environmental data, labelled as exactly that.', color: '#8fd19a' },
  { id: 'civic-technology', name: 'Civic Technology', description: 'Public information about cities, law and government, with a source beside every figure.', color: '#e6c36a' },
  { id: 'cybersecurity', name: 'Cybersecurity', description: 'Defensive education and public vulnerability intelligence. No scanning, no exploitation.', color: '#5fd6e6' },
  { id: 'agriculture', name: 'Agriculture', description: 'Decision support for farmers, in Hindi and English, that refuses to invent prices or weather.', color: '#9ccf6a' },
  { id: 'financial-technology', name: 'Financial Technology', description: 'Bills and economic data explained, with the arithmetic done by code and shown.', color: '#d8d3c4' },
  { id: 'education-technology', name: 'Education Technology', description: 'Tools for learning, comparing options and planning what comes next.', color: '#e8a76f' },
  { id: 'autonomous-systems', name: 'Autonomous Systems', description: 'Machines that sense, decide and act on their own: solar power, microcontrollers and cameras.', color: '#e0906a' },
  { id: 'electronics-engineering', name: 'Electronics Engineering', description: 'Circuits designed, checked and simulated before anything is built.', color: '#ffb547' },
  { id: 'history-humanities', name: 'History and Humanities', description: 'The human past on maps and timelines, with the evidence and its uncertainty shown.', color: '#d9a86c' },
  { id: 'procurement-intelligence', name: 'Procurement Intelligence', description: 'Reading long public documents so the clause that decides a bid is not missed.', color: '#7ab2ff' },
];
