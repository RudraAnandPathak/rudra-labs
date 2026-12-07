import { CheckCircle2, Circle, ArrowRight } from 'lucide-react';
import type { Route } from '../../app/router';
import { go } from '../../app/router';
import { NAV } from '../../app/nav';
import { Button, Panel, Tag } from '../../components/ui';
import { useActiveProject } from '../../store/projects';

/** Honest foundation pages: what exists today, what the module will do, and which project data it will use. */
const INFO: Partial<Record<Route, { pitch: string; ready: string[]; planned: string[]; data: string[]; nextStep: { label: string; route: Route } }>> = {
  'code-studio': {
    pitch: 'A Monaco-based editor for Arduino C/C++, Embedded C, MicroPython and CircuitPython, wired to the project\'s board and pin map.',
    ready: ['Every project already stores code files (a starter main.ino is created)', 'Board selection is derived from the circuit (primary board)', 'Intended pin modes are saved from the Microcontroller Lab'],
    planned: ['Monaco editor with syntax highlighting, autocomplete and diagnostics', 'Board-aware templates and pin-name completion from the circuit', 'Compilation through an isolated arduino-cli / MicroPython build service — status shown only from real build output', 'Serial monitor and plotter (virtual first, Web Serial for real boards in Phase 10)', 'AI code review and explanation through the Gemini server function'],
    data: ['project.code[]', 'project.board', 'project.circuit'], nextStep: { label: 'Set pin modes in the Microcontroller Lab', route: 'mcu-lab' },
  },
  'sensor-lab': {
    pitch: 'Change temperature, humidity, distance, light, soil moisture, rainfall and gas concentration, and watch the connected circuit respond.',
    ready: ['LDR is already simulated from an illuminance value (lux) in Circuit Studio', 'Sensor modules have supply-current and supply-range checks in the solver', 'project.sensorReadings exists in the data model'],
    planned: ['Behavioural output models for DHT22, BME280, HC-SR04, soil moisture, rain, MQ-series and more', 'Realistic ranges, configurable noise and sample rates', 'Sliders and time-series scenarios feeding the simulator and the IoT dashboard'],
    data: ['project.sensorReadings[]', 'circuit component props'], nextStep: { label: 'Try the LDR in Circuit Studio', route: 'studio' },
  },
  'robotics-lab': {
    pitch: 'Assemble two- and four-wheel robots, arms, line followers and obstacle avoiders, then drive them in a physics simulation.',
    ready: ['Motor drivers (L298N, TB6612FNG), DC motors, servos, encoders, IMUs, ultrasonic and IR sensors are in the registry', 'DC motors are modelled electrically (winding resistance)'],
    planned: ['Robot assembly on a 3D chassis with Rapier physics (WASM)', 'Differential-drive kinematics, encoder feedback, sensor ray-casts', 'Behaviour scripts and code integration with the Code Studio emulator'],
    data: ['project.circuit', 'project.code[]'], nextStep: { label: 'Browse robotics parts', route: 'library' },
  },
  'drone-lab': {
    pitch: 'Educational drone modelling: flight-controller, ESCs, motors, GPS, IMU and battery compatibility with a virtual telemetry dashboard.',
    ready: ['Flight controller, ESC, BLDC motor, GPS, IMU, barometer, telemetry and LiPo parts are in the registry'],
    planned: ['Thrust-to-weight and flight-time estimates from motor/prop/battery data', 'Compatibility checks (cell count vs ESC/motor ratings)', 'Simulated telemetry and a virtual flight dashboard — no real flight control or weapons payloads'],
    data: ['project.circuit'], nextStep: { label: 'Battery life calculator', route: 'calculators' },
  },
  'pcb-studio': {
    pitch: 'Footprints, trace routing, layers, design-rule checks, 3D board preview, BOM and Gerber export.',
    ready: ['PCB-oriented preview of any circuit in Circuit Studio (press 3)', 'BOM CSV export', 'project.pcb in the data model (board size, layer count)'],
    planned: ['Footprint library and placement on a board outline', 'Interactive routing and DRC — designs are never reported as passing unless the check ran', 'Gerber/drill export generated from real geometry, or hand-off to KiCad'],
    data: ['project.pcb', 'project.circuit'], nextStep: { label: 'Open the PCB-style view', route: 'studio' },
  },
  'iot-cloud': {
    pitch: 'Register virtual devices, stream sensor data over MQTT, build dashboards, history and automation rules.',
    ready: ['project.iot[] (devices, topics) exists in the data model', 'Server-side project sync via Cloudflare D1 is implemented'],
    planned: ['Device registry and live dashboards with real-time charts', 'MQTT over WebSockets to a broker you configure; webhooks and REST API', 'Automation rules and event logs'],
    data: ['project.iot[]', 'project.sensorReadings[]'], nextStep: { label: 'Open the Smart Environmental Monitor template', route: 'templates' },
  },
  academy: {
    pitch: 'Courses from electronics fundamentals to protocols, with lessons that open live circuits.',
    ready: ['Six guided starter projects with working principles and “try this” exercises', '16 calculators with formulas'],
    planned: ['Courses: Electronics, Digital, Arduino, ESP32, Embedded, Robotics, IoT, PCB, Power, Protocols', 'Interactive examples, knowledge checks and progress tracking'],
    data: ['templates', 'user progress (future auth)'], nextStep: { label: 'Open the Project Library', route: 'templates' },
  },
  hardware: {
    pitch: 'Connect a real Arduino or ESP32 over USB serial and compare physical and virtual measurements.',
    ready: ['Board pin maps and electrical limits are defined for every supported board'],
    planned: ['Web Serial (browser-native, user-granted per device) — no unrestricted computer access', 'Serial monitor, live sensor readings, device configuration', 'Physical vs simulated measurement comparison'],
    data: ['project.board', 'project.sensorReadings[]'], nextStep: { label: 'Explore board pinouts', route: 'mcu-lab' },
  },
};

export function Foundation({ route }: { route: Route }) {
  const nav = NAV.find((n) => n.route === route)!;
  const info = INFO[route]!;
  const project = useActiveProject();
  return (
    <div className="mx-auto max-w-[980px] space-y-5 p-6">
      <div className="rounded-2xl border border-line bg-panel p-7 grid-bg">
        <div className="flex items-center gap-2"><nav.icon size={20} className="text-cyan" /><Tag tone="warn">Planned · Phase {nav.phase}</Tag></div>
        <h2 className="mt-3 text-[28px] font-bold leading-tight">{nav.label}</h2>
        <p className="mt-2 max-w-[65ch] text-[15px] text-dim">{info.pitch}</p>
        <p className="mt-3 text-[13px] text-mute">This module is not functional yet. The page shows what is already in place so the module plugs into the same project data without restructuring.</p>
        <Button className="mt-4" onClick={() => go(info.nextStep.route)}>{info.nextStep.label} <ArrowRight size={14} /></Button>
      </div>
      <div className="grid gap-5 md:grid-cols-2">
        <Panel title="Already in place"><ul className="space-y-2 text-[13px]">{info.ready.map((x) => <li key={x} className="flex gap-2"><CheckCircle2 size={15} className="mt-0.5 shrink-0 text-ok" />{x}</li>)}</ul></Panel>
        <Panel title="Planned for this module"><ul className="space-y-2 text-[13px] text-dim">{info.planned.map((x) => <li key={x} className="flex gap-2"><Circle size={15} className="mt-0.5 shrink-0 text-mute" />{x}</li>)}</ul></Panel>
      </div>
      <Panel title="Unified project data it will use">
        <div className="flex flex-wrap gap-2">{info.data.map((d) => <span key={d} className="rounded-md border border-line bg-base px-2 py-1 font-mono text-[12px] text-cyan">{d}</span>)}</div>
        {project && <p className="mt-3 text-[13px] text-dim">Open project “{project.name}”: {project.circuit.components.length} parts, {project.code.length} code file(s), {project.iot.length} IoT device(s), {Object.keys(project.board.pinModes).length} pin mode(s) set.</p>}
      </Panel>
    </div>
  );
}
