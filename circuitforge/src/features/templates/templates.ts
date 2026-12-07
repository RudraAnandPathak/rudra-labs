import type { Circuit, ComponentInstance, ProjectCategory, PropValue } from '../../types/project';
import { getDef } from '../../registry';

export interface Template {
  id: string;
  name: string;
  category: ProjectCategory;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  summary: string;
  principle: string;
  simStatus: 'Fully simulated' | 'Partially simulated' | 'Visual + ERC only';
  tryThis: string[];
  build: () => Circuit;
}

function builder() {
  const c: Circuit = { components: [], wires: [] };
  let w = 0;
  const place = (type: string, ref: string, x: number, y: number, props: Record<string, PropValue> = {}, rotation: ComponentInstance['rotation'] = 0) => {
    if (!getDef(type)) throw new Error(`template uses unknown part ${type}`);
    c.components.push({ id: ref.toLowerCase(), type, ref, x, y, rotation, props: { ...getDef(type)!.defaults, ...props } });
  };
  const wire = (a: string, b: string, color?: string) => {
    const [ai, ap] = a.split('.'); const [bi, bp] = b.split('.');
    c.wires.push({ id: `w${w++}`, from: { inst: ai.toLowerCase(), pin: ap }, to: { inst: bi.toLowerCase(), pin: bp }, color });
  };
  return { c, place, wire };
}
const RED = '#f87171', BLK = '#64748b', YEL = '#fbbf24', BLU = '#60a5fa', GRN = '#34d399';

export const TEMPLATES: Template[] = [
  {
    id: 'uno-led', name: 'Arduino LED with series resistor', category: 'Arduino', difficulty: 'Beginner',
    summary: 'An Uno GPIO drives a red LED through 220 Ω. The solver checks the LED current and the pin\'s 20 mA limit.',
    principle: 'With D13 HIGH the pin is ≈5 V. The LED drops ≈2 V, so the resistor (plus the pin\'s ≈25 Ω output resistance) sets I = (5 − 2) / 255 ≈ 11.8 mA.',
    simStatus: 'Partially simulated', tryThis: ['Run DC simulation, then set R1 to 22 Ω and watch the warnings.', 'Select U1 and set D13 to LOW in Properties.'],
    build: () => {
      const { c, place, wire } = builder();
      place('arduino-uno-r3', 'U1', 80, 60, { 'gpio:D13': 'HIGH' });
      place('resistor', 'R1', 340, 400, { resistance: 220 });
      place('led', 'D1', 480, 400, { color: 'red' });
      wire('U1.D13', 'R1.A', YEL); wire('R1.B', 'D1.A', YEL); wire('D1.K', 'U1.GND3', BLK);
      return c;
    },
  },
  {
    id: 'divider', name: 'Voltage divider with voltmeter', category: 'Electronics', difficulty: 'Beginner',
    summary: 'A 9 V battery across 10 kΩ and 4.7 kΩ; a voltmeter reads the midpoint.',
    principle: 'Vout = Vin · R2 / (R1 + R2) = 9 × 4.7 / 14.7 ≈ 2.88 V (slightly less because of the battery\'s internal resistance).',
    simStatus: 'Fully simulated', tryThis: ['Change R2 and re-run.', 'Compare with the Voltage divider calculator.'],
    build: () => {
      const { c, place, wire } = builder();
      place('battery-9v', 'BT1', 100, 140);
      place('resistor', 'R1', 220, 80, { resistance: 10000 });
      place('resistor', 'R2', 380, 160, { resistance: 4700 }, 90);
      place('voltmeter', 'VM1', 500, 160, {}, 90);
      place('ground', 'GND1', 100, 300);
      wire('BT1.+', 'R1.A', RED); wire('R1.B', 'R2.A'); wire('R1.B', 'VM1.+'); wire('R2.B', 'GND1.G', BLK); wire('VM1.-', 'GND1.G', BLK); wire('BT1.-', 'GND1.G', BLK);
      return c;
    },
  },
  {
    id: 'rc-charge', name: 'RC charging curve', category: 'Electronics', difficulty: 'Beginner',
    summary: '5 V through 10 kΩ into 100 µF: τ = 1 s. Run a transient simulation to plot the exponential charge.',
    principle: 'V(t) = 5 · (1 − e^(−t/τ)). After 1 τ the capacitor reaches ≈63 % (3.16 V); after 5 τ it is ≈99 % charged.',
    simStatus: 'Fully simulated', tryThis: ['Run Transient with 5 s stop time.', 'Halve R1 and see τ halve.'],
    build: () => {
      const { c, place, wire } = builder();
      place('dc-supply', 'V1', 100, 120, { voltage: 5 });
      place('resistor', 'R1', 220, 80, { resistance: 10000 });
      place('capacitor', 'C1', 380, 160, { capacitance: 100e-6 }, 90);
      place('ground', 'GND1', 240, 300);
      wire('V1.+', 'R1.A', RED); wire('R1.B', 'C1.A'); wire('C1.B', 'GND1.G', BLK); wire('V1.-', 'GND1.G', BLK);
      return c;
    },
  },
  {
    id: 'logic-lab', name: 'Logic gate lab (AND + XOR)', category: 'Electronics', difficulty: 'Beginner',
    summary: 'Two toggle inputs feed AND and XOR gates; LEDs show the outputs. Click the inputs in simulation mode.',
    principle: 'AND is HIGH only when both inputs are HIGH; XOR is HIGH when the inputs differ — together they form a half adder (carry and sum).',
    simStatus: 'Fully simulated', tryThis: ['Enter simulation mode and click IN1 / IN2.', 'Swap the XOR for a NAND.'],
    build: () => {
      const { c, place, wire } = builder();
      place('logic-input', 'IN1', 60, 80, { high: true });
      place('logic-input', 'IN2', 60, 220, { high: false });
      place('gate-and', 'U1', 260, 60); place('gate-xor', 'U2', 260, 200);
      place('resistor', 'R1', 400, 70, { resistance: 330 }); place('resistor', 'R2', 400, 210, { resistance: 330 });
      place('led', 'D1', 520, 70, { color: 'green' }); place('led', 'D2', 520, 210, { color: 'blue' });
      place('ground', 'GND1', 640, 320);
      wire('IN1.OUT', 'U1.A', BLU); wire('IN1.OUT', 'U2.A', BLU); wire('IN2.OUT', 'U1.B', GRN); wire('IN2.OUT', 'U2.B', GRN);
      wire('U1.Y', 'R1.A'); wire('R1.B', 'D1.A'); wire('U2.Y', 'R2.A'); wire('R2.B', 'D2.A');
      wire('D1.K', 'GND1.G', BLK); wire('D2.K', 'GND1.G', BLK); wire('IN1.GND', 'GND1.G', BLK); wire('IN2.GND', 'GND1.G', BLK);
      return c;
    },
  },
  {
    id: 'env-monitor', name: 'Smart Environmental Monitoring System', category: 'IoT', difficulty: 'Intermediate',
    summary: 'ESP32 with DHT22 (temperature/humidity), a rain sensor and an HC-SR04 water-level/distance sensor, with a 1 k/2 k divider protecting the 3.3 V input from the 5 V ECHO line.',
    principle: 'The DHT22 runs from 3.3 V on GPIO4; rain AO goes to ADC1 (GPIO34, safe with Wi-Fi on); HC-SR04 needs 5 V, so ECHO is divided to 3.33 V before GPIO18.',
    simStatus: 'Partially simulated', tryThis: ['Delete R2 and watch the ERC flag the 5 V ECHO line.', 'Run DC simulation to see module supply currents.'],
    build: () => {
      const { c, place, wire } = builder();
      place('esp32-devkit', 'U1', 60, 40);
      place('dht22', 'M1', 460, 40); place('rain-sensor', 'M2', 460, 180); place('hc-sr04', 'M3', 460, 340);
      place('resistor', 'R1', 300, 520, { resistance: 1000 }); place('resistor', 'R2', 300, 600, { resistance: 2000 }, 0);
      wire('M1.VCC', 'U1.3V3', RED); wire('M1.DATA', 'U1.GPIO4', YEL); wire('M1.GND', 'U1.GND', BLK);
      wire('M2.VCC', 'U1.3V3', RED); wire('M2.AO', 'U1.GPIO34', GRN); wire('M2.GND', 'U1.GND2', BLK);
      wire('M3.VCC', 'U1.5V', RED); wire('M3.TRIG', 'U1.GPIO5', BLU); wire('M3.GND', 'U1.GND3', BLK);
      wire('M3.ECHO', 'R1.B', YEL); wire('R1.A', 'U1.GPIO18', YEL); wire('R1.A', 'R2.B'); wire('R2.A', 'U1.GND', BLK);
      return c;
    },
  },
  {
    id: 'ldo-rail', name: 'Regulated 3.3 V rail from a 9 V battery', category: 'Embedded Systems', difficulty: 'Intermediate',
    summary: 'An AMS1117-3.3 LDO powers a BME280 and an indicator LED. The solver shows regulator heat and catches dropout as the battery sags.',
    principle: 'A linear regulator burns (Vin − Vout) × I as heat. At 9 V in and ≈13 mA out that is ≈75 mW — fine; at 500 mA it would be 2.9 W.',
    simStatus: 'Partially simulated', tryThis: ['Set BT1 to 4 V to see dropout.', 'Reduce R1 to 10 Ω to see the LED and regulator warnings.'],
    build: () => {
      const { c, place, wire } = builder();
      place('battery-9v', 'BT1', 60, 120);
      place('ams1117', 'U1', 180, 60);
      place('bme280', 'M1', 460, 40);
      place('resistor', 'R1', 420, 260, { resistance: 100 }); place('led', 'D1', 540, 260, { color: 'green' });
      place('ground', 'GND1', 260, 360);
      wire('BT1.+', 'U1.VIN', RED); wire('BT1.-', 'GND1.G', BLK); wire('U1.GND', 'GND1.G', BLK);
      wire('U1.VOUT', 'M1.VIN', RED); wire('M1.GND', 'GND1.G', BLK); wire('U1.VOUT', 'R1.A', RED); wire('R1.B', 'D1.A'); wire('D1.K', 'GND1.G', BLK);
      return c;
    },
  },
];

export const getTemplate = (id: string) => TEMPLATES.find((t) => t.id === id);
