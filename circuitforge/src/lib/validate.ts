import { z } from 'zod';
import { PROJECT_CATEGORIES, PROJECT_SCHEMA_VERSION, type Project } from '../types/project';
import { getDef } from '../registry';
import { uid } from './id';

const propValue = z.union([z.string().max(500), z.number(), z.boolean()]);
const pinRef = z.object({ inst: z.string().max(64), pin: z.string().max(64) });

const circuitSchema = z.object({
  components: z.array(z.object({
    id: z.string().max(64), type: z.string().max(64), ref: z.string().max(16),
    x: z.number().finite(), y: z.number().finite(),
    rotation: z.union([z.literal(0), z.literal(90), z.literal(180), z.literal(270)]),
    props: z.record(z.string(), propValue),
  })).max(2000),
  wires: z.array(z.object({ id: z.string().max(64), from: pinRef, to: pinRef, color: z.string().max(20).optional(), label: z.string().max(60).optional() })).max(5000),
});

export const projectSchema = z.object({
  schemaVersion: z.number().int().min(1).max(PROJECT_SCHEMA_VERSION),
  id: z.string().max(64),
  name: z.string().min(1).max(120),
  description: z.string().max(4000).default(''),
  category: z.enum(PROJECT_CATEGORIES as [string, ...string[]]),
  createdAt: z.number(), updatedAt: z.number(),
  circuit: circuitSchema,
  board: z.object({ primaryBoard: z.string().optional(), pinModes: z.record(z.string(), z.string()), serialBaud: z.number() }).passthrough(),
  code: z.array(z.object({ id: z.string(), name: z.string().max(120), language: z.string(), content: z.string().max(500_000), updatedAt: z.number() })).max(50),
  simulations: z.array(z.any()).max(500).default([]),
  sensorReadings: z.array(z.any()).max(5000).default([]),
  iot: z.array(z.any()).max(100).default([]),
  pcb: z.object({ widthMm: z.number(), heightMm: z.number(), layers: z.number(), status: z.string() }).passthrough(),
  docs: z.object({ overview: z.string().max(20000), notes: z.string().max(50000) }),
  templateId: z.string().optional(),
});

export interface ImportResult { project?: Project; error?: string; warnings: string[] }

/** Parse an exported project file. Unknown component types are dropped with a warning, dangling wires removed. */
export function parseProjectFile(text: string, maxBytes = 5_000_000): ImportResult {
  const warnings: string[] = [];
  if (text.length > maxBytes) return { error: 'File is larger than 5 MB.', warnings };
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { return { error: 'This file is not valid JSON.', warnings }; }
  const data = (raw as { project?: unknown })?.project ?? raw;
  const res = projectSchema.safeParse(data);
  if (!res.success) {
    const first = res.error.issues[0];
    return { error: `Not a CircuitForge project: ${first.path.join('.') || 'root'} — ${first.message}`, warnings };
  }
  const p = res.data as unknown as Project;
  const known = p.circuit.components.filter((c) => {
    if (getDef(c.type)) return true;
    warnings.push(`Unknown component type "${c.type}" (${c.ref}) was skipped.`);
    return false;
  });
  const ids = new Set(known.map((c) => c.id));
  const wires = p.circuit.wires.filter((w) => ids.has(w.from.inst) && ids.has(w.to.inst));
  if (wires.length < p.circuit.wires.length) warnings.push(`${p.circuit.wires.length - wires.length} wire(s) referenced missing parts and were removed.`);
  return { project: { ...p, id: uid(), circuit: { components: known, wires }, updatedAt: Date.now() }, warnings };
}
