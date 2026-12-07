import type { ComponentDef } from './types';
import { autoSides } from './helpers';
import { boards } from './boards';
import { peripherals } from './modules';
import { basicParts } from './basic';

/**
 * Component registry. New parts are added by calling registerComponent() (or appending to one
 * of the category files) — nothing else in the app needs to change.
 */
const registry = new Map<string, ComponentDef>();

export function registerComponent(def: ComponentDef): void {
  if (registry.has(def.id)) throw new Error(`Duplicate component id: ${def.id}`);
  const ids = new Set<string>();
  for (const p of def.pins) {
    if (ids.has(p.id)) throw new Error(`Duplicate pin id ${p.id} on ${def.id}`);
    ids.add(p.id);
  }
  registry.set(def.id, { ...def, pins: autoSides(def.pins) });
}

[...boards, ...peripherals, ...basicParts].forEach(registerComponent);

export const getDef = (id: string): ComponentDef | undefined => registry.get(id);
export const allDefs = (): ComponentDef[] => [...registry.values()];

export const CATEGORY_ORDER = [
  'Development Boards', 'Basic Electronics', 'Sources & Instruments', 'Power Electronics', 'Environmental Sensors',
  'Motion Sensors', 'Identification & Location', 'Actuators', 'Displays', 'Communication', 'Robotics & Drone',
];

export function searchDefs(query: string, category?: string, sim?: string): ComponentDef[] {
  const q = query.trim().toLowerCase();
  return allDefs().filter((d) => {
    if (category && category !== 'All' && d.category !== category) return false;
    if (sim && sim !== 'all' && d.simSupport !== sim) return false;
    if (!q) return true;
    return [d.name, d.id, d.description, d.category, ...d.tags].join(' ').toLowerCase().includes(q);
  });
}

export const SIM_LABEL: Record<ComponentDef['simSupport'], string> = {
  full: 'Fully simulated',
  partial: 'Partially simulated',
  visual: 'Visual only',
};

export type { ComponentDef } from './types';
