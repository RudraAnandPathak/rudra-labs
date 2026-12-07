/**
 * Unified project model.
 * Every CircuitForge module reads and writes this one structure, so a change made in the
 * Circuit Studio is immediately visible to the Microcontroller Lab, the simulator, docs export, etc.
 * Bump PROJECT_SCHEMA_VERSION and add a migration in lib/migrate.ts whenever the shape changes.
 */
export const PROJECT_SCHEMA_VERSION = 1;

export type ProjectCategory =
  | 'Arduino' | 'ESP32' | 'IoT' | 'Robotics' | 'Automation' | 'Renewable Energy'
  | 'Embedded Systems' | 'Electronics' | 'Drones' | 'Smart Agriculture';

export const PROJECT_CATEGORIES: ProjectCategory[] = [
  'Electronics', 'Arduino', 'ESP32', 'IoT', 'Robotics', 'Automation',
  'Renewable Energy', 'Embedded Systems', 'Drones', 'Smart Agriculture',
];

export type PropValue = string | number | boolean;

/** A placed instance of a registry component. */
export interface ComponentInstance {
  id: string;
  /** Registry id, e.g. "resistor", "esp32-devkit". */
  type: string;
  /** Reference designator, e.g. R1, U2. */
  ref: string;
  x: number;
  y: number;
  /** Degrees, multiples of 90. */
  rotation: 0 | 90 | 180 | 270;
  /** User-editable electrical/config values (resistance, gpio states, switch state…). */
  props: Record<string, PropValue>;
}

export interface PinRef { inst: string; pin: string }

export interface Wire {
  id: string;
  from: PinRef;
  to: PinRef;
  color?: string;
  label?: string;
}

export interface Circuit {
  components: ComponentInstance[];
  wires: Wire[];
}

/** Board-level configuration consumed by the Microcontroller Lab and Code Studio (Phase 3). */
export interface BoardConfig {
  /** Instance id of the primary microcontroller board in the circuit, if any. */
  primaryBoard?: string;
  /** Per-pin intended mode, keyed by pin id. */
  pinModes: Record<string, 'INPUT' | 'OUTPUT' | 'INPUT_PULLUP' | 'ANALOG' | 'PWM' | 'UNUSED'>;
  serialBaud: number;
}

export interface CodeFile {
  id: string;
  name: string;
  language: 'arduino-cpp' | 'embedded-c' | 'micropython' | 'circuitpython';
  content: string;
  updatedAt: number;
}

export interface SimulationSession {
  id: string;
  kind: 'dc' | 'transient';
  at: number;
  ok: boolean;
  summary: string;
  warnings: number;
  errors: number;
}

export interface SensorReading { sensorInst: string; quantity: string; value: number; unit: string; at: number }

/** IoT, PCB and documentation are part of the model now so later phases add no restructuring. */
export interface IoTDevice { id: string; name: string; boardInst?: string; topics: string[]; createdAt: number }
export interface PcbLayout { widthMm: number; heightMm: number; layers: 1 | 2 | 4; status: 'not-started' }
export interface ProjectDoc { overview: string; notes: string }

export interface Project {
  schemaVersion: number;
  id: string;
  name: string;
  description: string;
  category: ProjectCategory;
  createdAt: number;
  updatedAt: number;
  circuit: Circuit;
  board: BoardConfig;
  code: CodeFile[];
  simulations: SimulationSession[];
  sensorReadings: SensorReading[];
  iot: IoTDevice[];
  pcb: PcbLayout;
  docs: ProjectDoc;
  /** If the project was started from a library template. */
  templateId?: string;
}
