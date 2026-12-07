import type { Capability } from './types';

/**
 * Engineering capabilities shown on /engineering. Each capability lists the
 * technologies that are really used. Projects reference these by matching the
 * strings in their `technologies` / `dataSources` fields, so a capability is
 * only ever linked to projects that name one of its `evidence` terms.
 */
export interface CapabilityDef extends Capability {
  /** Terms (case-insensitive) that, if found in a project's technologies, link it here. */
  evidence: string[];
}

export const CAPABILITIES: CapabilityDef[] = [
  { id: 'ai-ml', group: 'Intelligence', name: 'AI and Machine Learning', description: 'Gemini-powered analysts that answer only from retrieved records, and statistical modelling on user data.', evidence: ['gemini', 'scikit-learn', 'machine learning'] },
  { id: 'full-stack', group: 'Build', name: 'Full-Stack Development', description: 'Front ends in React and TypeScript with server-side logic, validation and storage behind them.', evidence: ['react', 'fastapi', 'pages functions', 'cloudflare d1'] },
  { id: 'data-science', group: 'Intelligence', name: 'Data Science', description: 'Cleaning, cross-checking and reconciling datasets from several publishers, keeping every reading.', evidence: ['pandas', 'numpy', 'scipy', 'open datasets'] },
  { id: 'scientific-computing', group: 'Intelligence', name: 'Scientific Computing', description: 'Trend statistics, projections and unit-aware scientific data with stated baselines.', evidence: ['nasa', 'noaa', 'copernicus', 'cmip6', 'era5'] },
  { id: 'geospatial', group: 'Build', name: 'Geospatial Technology', description: 'Interactive maps, bubble and choropleth layers and globe views built on open map data.', evidence: ['leaflet', 'openstreetmap', 'maplibre', 'webgl globe'] },
  { id: 'cloud', group: 'Platform', name: 'Cloud Infrastructure', description: 'Static front ends on Cloudflare Pages, Pages Functions for the server side, D1 for storage.', evidence: ['cloudflare pages', 'cloudflare d1', 'pages functions', 'render', 'turso'] },
  { id: 'embedded', group: 'Platform', name: 'IoT and Embedded Systems', description: 'Solar power, microcontrollers and a camera module working together outdoors.', evidence: ['arduino', 'esp32-cam', 'solar'] },
  { id: 'three-d', group: 'Experience', name: 'Interactive 3D Experiences', description: 'Real-time 3D in the browser: the scale of the universe, a DNA double helix, a trade globe.', evidence: ['three.js', 'webgl', '3d'] },
  { id: 'document-intelligence', group: 'Intelligence', name: 'Document Intelligence', description: 'Reading PDFs and spreadsheets, extracting values with page references and dropping anything that cannot be quoted.', evidence: ['document extraction', 'pdf', 'ocr'] },
  { id: 'dataviz', group: 'Experience', name: 'Data Visualisation', description: 'Charts, maps and knowledge graphs where the visual form follows what the data says.', evidence: ['knowledge graph', 'charts', 'maps', 'leaflet', 'webgl globe', 'three.js'] },
];
