import type { ComponentDef, PinDef } from './types';
import { module } from './helpers';

const L = 'left' as const, R = 'right' as const;
const pin = (id: string, kind: PinDef['kind'], side: PinDef['side'], functions?: string[], note?: string, name?: string): PinDef =>
  ({ id, name: name ?? id, kind, side, functions, note });

/* ---------- AVR / Arduino 5 V family ---------- */
const avrPwm = new Set([3, 5, 6, 9, 10, 11]);
function unoDigital(pwm: Set<number>, extra: Record<number, string[]> = {}): PinDef[] {
  return Array.from({ length: 14 }, (_, n) => {
    const f: string[] = [];
    if (pwm.has(n)) f.push('PWM');
    f.push(...(extra[n] ?? []));
    return pin(`D${n}`, pwm.has(n) ? 'pwm' : 'digital', R, f.length ? f : undefined);
  });
}
const unoPower = (): PinDef[] => [
  pin('IOREF', 'power', L), pin('RESET', 'control', L), pin('3V3', 'power', L, undefined, '50 mA max from on-board regulator', '3.3V'),
  pin('5V', 'power', L), pin('GND', 'ground', L), pin('GND2', 'ground', L, undefined, undefined, 'GND'), pin('VIN', 'power', L, undefined, '7–12 V recommended'),
];
const unoAnalog = (n = 6, extra: Record<number, string[]> = { 4: ['I2C SDA'], 5: ['I2C SCL'] }): PinDef[] =>
  Array.from({ length: n }, (_, i) => pin(`A${i}`, 'analog', L, ['ADC 10-bit', ...(extra[i] ?? [])]));
const unoExtra: Record<number, string[]> = {
  0: ['UART RX'], 1: ['UART TX'], 2: ['INT0'], 3: ['INT1'], 10: ['SPI SS'], 11: ['SPI MOSI'], 12: ['SPI MISO'], 13: ['SPI SCK', 'LED_BUILTIN'],
};
const avrBoard = (rails: Record<string, number> = { '5V': 5, '3V3': 3.3, IOREF: 5 }) =>
  ({ kind: 'board' as const, logicV: 5, gpioMaxmA: 20, gpioAbsMaxmA: 40, fiveVTolerant: true, rails, grounds: ['GND', 'GND2', 'GND3'] });

const uno: ComponentDef = module({
  id: 'arduino-uno-r3', name: 'Arduino Uno R3', category: 'Development Boards',
  description: 'ATmega328P board, 16 MHz, 5 V logic. 14 digital I/O (6 PWM), 6 analog inputs, USB via ATmega16U2.',
  pins: [...unoPower(), ...unoAnalog(), pin('AREF', 'power', R), pin('GND3', 'ground', R, undefined, undefined, 'GND'), ...unoDigital(avrPwm, unoExtra)],
  operatingV: [7, 12],
  electrical: { MCU: 'ATmega328P @ 16 MHz', Logic: '5 V', 'Flash / SRAM': '32 KB / 2 KB', 'I/O current': '20 mA recommended, 40 mA absolute max per pin', 'VIN': '7–12 V recommended', '3.3 V out': '50 mA' },
  compatibility: ['Arduino IDE / arduino-cli (avr core)', '5 V shields', 'Most 5 V and 3.3 V-tolerant sensors (check logic levels)'],
  simSupport: 'partial', simNote: 'Power rails and GPIO outputs are modelled as sources (25 Ω output resistance). Firmware execution arrives with the Phase 3 emulator.',
  sim: avrBoard(), model3d: 'board', color: '#0f6e8c', refPrefix: 'U', tags: ['avr', 'arduino', 'uno', '5v'],
  defaults: {}, datasheetQuery: 'Arduino Uno Rev3 datasheet',
});

const unoR4: ComponentDef = {
  ...uno, id: 'arduino-uno-r4', name: 'Arduino Uno R4 Minima',
  description: 'Renesas RA4M1 (Arm Cortex-M4, 48 MHz), 5 V logic, Uno form factor. 12-bit DAC on A0, CAN, native USB-C.',
  electrical: { MCU: 'Renesas RA4M1 @ 48 MHz', Logic: '5 V', 'Flash / SRAM': '256 KB / 32 KB', 'I/O current': '8 mA per pin', VIN: '6–24 V' },
  operatingV: [6, 24],
  sim: { ...avrBoard(), gpioMaxmA: 8, gpioAbsMaxmA: 8 },
  tags: ['renesas', 'arduino', 'uno', 'r4', '5v'], datasheetQuery: 'Arduino Uno R4 Minima datasheet',
  pinDataNote: 'Pin layout shown is the Uno R3 header (R4 is header-compatible). A0 also provides the 12-bit DAC.',
};

const nano: ComponentDef = module({
  id: 'arduino-nano', name: 'Arduino Nano', category: 'Development Boards',
  description: 'Compact ATmega328P board, breadboard-friendly. 14 digital I/O (6 PWM), 8 analog inputs (A6/A7 analog-only).',
  pins: [
    ...unoDigital(avrPwm, unoExtra), pin('VIN', 'power', L), pin('GND', 'ground', L), pin('RESET', 'control', L), pin('5V', 'power', L), pin('3V3', 'power', L, undefined, undefined, '3.3V'), pin('AREF', 'power', L),
    ...unoAnalog(8, { 4: ['I2C SDA'], 5: ['I2C SCL'], 6: ['analog input only'], 7: ['analog input only'] }), pin('GND2', 'ground', L, undefined, undefined, 'GND'),
  ],
  operatingV: [7, 12],
  electrical: { MCU: 'ATmega328P @ 16 MHz', Logic: '5 V', 'I/O current': '20 mA recommended, 40 mA absolute max', VIN: '7–12 V' },
  compatibility: ['Arduino IDE (avr core)', 'Breadboards'], simSupport: 'partial', simNote: uno.simNote,
  sim: avrBoard(), model3d: 'board', color: '#0f6e8c', refPrefix: 'U', tags: ['avr', 'arduino', 'nano', '5v'], datasheetQuery: 'Arduino Nano datasheet',
});

function megaPins(): PinDef[] {
  const pwm = new Set([2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 44, 45, 46]);
  const ex: Record<number, string[]> = {
    0: ['RX0'], 1: ['TX0'], 2: ['INT4'], 3: ['INT5'], 13: ['LED_BUILTIN'], 14: ['TX3'], 15: ['RX3'], 16: ['TX2'], 17: ['RX2'],
    18: ['TX1', 'INT3'], 19: ['RX1', 'INT2'], 20: ['I2C SDA', 'INT1'], 21: ['I2C SCL', 'INT0'], 50: ['SPI MISO'], 51: ['SPI MOSI'], 52: ['SPI SCK'], 53: ['SPI SS'],
  };
  const d = Array.from({ length: 54 }, (_, n) => pin(`D${n}`, pwm.has(n) ? 'pwm' : 'digital', R, [...(pwm.has(n) ? ['PWM'] : []), ...(ex[n] ?? [])].filter(Boolean)));
  return [...unoPower(), ...unoAnalog(16, {}), pin('AREF', 'power', L), pin('GND3', 'ground', R, undefined, undefined, 'GND'), ...d];
}
const mega: ComponentDef = module({
  id: 'arduino-mega-2560', name: 'Arduino Mega 2560', category: 'Development Boards',
  description: 'ATmega2560 board: 54 digital I/O (15 PWM), 16 analog inputs, 4 hardware UARTs.',
  pins: megaPins(), operatingV: [7, 12],
  electrical: { MCU: 'ATmega2560 @ 16 MHz', Logic: '5 V', 'Flash / SRAM': '256 KB / 8 KB', 'I/O current': '20 mA recommended, 40 mA absolute max' },
  compatibility: ['Arduino IDE (avr core)', 'Uno-layout shields'], simSupport: 'partial', simNote: uno.simNote,
  sim: avrBoard(), model3d: 'board', color: '#0f6e8c', refPrefix: 'U', tags: ['avr', 'mega', '5v'], datasheetQuery: 'Arduino Mega 2560 Rev3 datasheet',
});

const leonardo: ComponentDef = module({
  ...uno, id: 'arduino-leonardo', name: 'Arduino Leonardo',
  description: 'ATmega32U4 with native USB (can act as keyboard/mouse). 20 digital I/O, 7 PWM, 12 analog inputs.',
  pins: [...unoPower(), ...unoAnalog(6, {}), pin('AREF', 'power', R), pin('GND3', 'ground', R, undefined, undefined, 'GND'),
    ...unoDigital(new Set([3, 5, 6, 9, 10, 11, 13]), { 0: ['RX1', 'INT2'], 1: ['TX1', 'INT3'], 2: ['I2C SDA', 'INT1'], 3: ['I2C SCL', 'INT0'], 7: ['INT6'], 13: ['LED_BUILTIN'] })],
  electrical: { MCU: 'ATmega32U4 @ 16 MHz', Logic: '5 V', 'I/O current': '20 mA recommended, 40 mA absolute max', USB: 'Native (HID capable)' },
  tags: ['avr', 'leonardo', 'hid', '5v'], datasheetQuery: 'Arduino Leonardo datasheet',
  pinDataNote: 'SPI is only on the ICSP header on the Leonardo.',
});

/* ---------- ESP32 family (3.3 V, not 5 V tolerant) ---------- */
const espBoard = (gpioMax = 20, abs = 40, rails: Record<string, number> = { '3V3': 3.3, '5V': 5 }) =>
  ({ kind: 'board' as const, logicV: 3.3, gpioMaxmA: gpioMax, gpioAbsMaxmA: abs, fiveVTolerant: false, rails, grounds: ['GND', 'GND2', 'GND3', 'GND4'] });
const esp = (id: string, kind: PinDef['kind'], side: PinDef['side'], f?: string[], note?: string) => pin(id, kind, side, f, note);
const ADC2 = 'ADC2 (unavailable while Wi-Fi is active)';

const esp32: ComponentDef = module({
  id: 'esp32-devkit', name: 'ESP32 DevKitC (38-pin)', category: 'Development Boards',
  description: 'Dual-core Xtensa LX6 @ 240 MHz with Wi-Fi and Bluetooth Classic/BLE. 3.3 V logic — GPIOs are NOT 5 V tolerant.',
  pins: [
    esp('3V3', 'power', L), esp('EN', 'control', L), esp('GPIO36', 'input', L, ['ADC1_CH0', 'SENSOR_VP'], 'Input only, no pull-ups'), esp('GPIO39', 'input', L, ['ADC1_CH3', 'SENSOR_VN'], 'Input only, no pull-ups'),
    esp('GPIO34', 'input', L, ['ADC1_CH6'], 'Input only, no pull-ups'), esp('GPIO35', 'input', L, ['ADC1_CH7'], 'Input only, no pull-ups'),
    esp('GPIO32', 'digital', L, ['ADC1_CH4', 'Touch9', 'PWM']), esp('GPIO33', 'digital', L, ['ADC1_CH5', 'Touch8', 'PWM']),
    esp('GPIO25', 'digital', L, ['DAC1', ADC2, 'PWM']), esp('GPIO26', 'digital', L, ['DAC2', ADC2, 'PWM']), esp('GPIO27', 'digital', L, [ADC2, 'Touch7', 'PWM']),
    esp('GPIO14', 'digital', L, [ADC2, 'HSPI SCK', 'PWM'], 'Outputs PWM at boot'), esp('GPIO12', 'digital', L, [ADC2, 'HSPI MISO', 'PWM'], 'Strapping pin: must be LOW at boot (flash voltage)'),
    esp('GND', 'ground', L), esp('GPIO13', 'digital', L, [ADC2, 'HSPI MOSI', 'PWM']), esp('5V', 'power', L),
    esp('GND2', 'ground', R), esp('GPIO23', 'digital', R, ['VSPI MOSI', 'PWM']), esp('GPIO22', 'digital', R, ['I2C SCL', 'PWM']),
    esp('GPIO1', 'uart', R, ['UART0 TX'], 'USB serial TX — avoid'), esp('GPIO3', 'uart', R, ['UART0 RX'], 'USB serial RX — avoid'),
    esp('GPIO21', 'digital', R, ['I2C SDA', 'PWM']), esp('GND3', 'ground', R), esp('GPIO19', 'digital', R, ['VSPI MISO', 'PWM']), esp('GPIO18', 'digital', R, ['VSPI SCK', 'PWM']),
    esp('GPIO5', 'digital', R, ['VSPI SS', 'PWM'], 'Strapping pin'), esp('GPIO17', 'digital', R, ['UART2 TX', 'PWM'], 'Used by PSRAM on WROVER modules'), esp('GPIO16', 'digital', R, ['UART2 RX', 'PWM'], 'Used by PSRAM on WROVER modules'),
    esp('GPIO4', 'digital', R, [ADC2, 'Touch0', 'PWM']), esp('GPIO0', 'digital', R, [ADC2, 'Touch1'], 'Strapping pin: LOW at boot enters flash mode'),
    esp('GPIO2', 'digital', R, [ADC2, 'Touch2', 'PWM'], 'Strapping pin; on-board LED on many DevKits'), esp('GPIO15', 'digital', R, [ADC2, 'Touch3', 'PWM'], 'Strapping pin'),
  ].map((p) => ({ ...p, name: p.kind === 'ground' ? 'GND' : p.id.replace('GPIO', 'IO') })),
  operatingV: [4.75, 5.25],
  electrical: { SoC: 'ESP32-D0WD (Xtensa LX6 dual-core @ 240 MHz)', Logic: '3.3 V (not 5 V tolerant)', 'I/O current': '≈20 mA recommended, 40 mA max source', 'Supply': '5 V via USB / 5V pin, or 3.3 V regulated', Radio: 'Wi-Fi 802.11 b/g/n, BT 4.2 + BLE', ADC: '12-bit; ADC2 unusable with Wi-Fi' },
  compatibility: ['Arduino-ESP32 core', 'ESP-IDF', 'MicroPython'], simSupport: 'partial', simNote: 'Rails and GPIO outputs are modelled as 3.3 V sources (25 Ω). GPIO6–11 (SPI flash) are not exposed.',
  sim: espBoard(), model3d: 'board', color: '#1a1d22', refPrefix: 'U', tags: ['esp32', 'wifi', 'bluetooth', '3.3v'], datasheetQuery: 'ESP32-DevKitC V4 pin layout',
  logicInMaxV: 3.6, pinDataNote: 'Header order follows the ESP32-DevKitC V4 (38-pin, with flash pins 6–11 and CLK omitted). Other 30/36-pin clones differ.',
});

const s3Pins = (): PinDef[] => {
  const left = ['3V3', '3V3B', 'RST', 'GPIO4', 'GPIO5', 'GPIO6', 'GPIO7', 'GPIO15', 'GPIO16', 'GPIO17', 'GPIO18', 'GPIO8', 'GPIO3', 'GPIO46', 'GPIO9', 'GPIO10', 'GPIO11', 'GPIO12', 'GPIO13', 'GPIO14', '5V', 'GND'];
  const right = ['GND2', 'GPIO43', 'GPIO44', 'GPIO1', 'GPIO2', 'GPIO42', 'GPIO41', 'GPIO40', 'GPIO39', 'GPIO38', 'GPIO37', 'GPIO36', 'GPIO35', 'GPIO0', 'GPIO45', 'GPIO48', 'GPIO47', 'GPIO21', 'GPIO20', 'GPIO19', 'GND3', 'GND4'];
  const notes: Record<string, string> = { GPIO0: 'Strapping pin (boot mode)', GPIO3: 'Strapping pin (JTAG)', GPIO45: 'Strapping pin (VDD_SPI)', GPIO46: 'Strapping pin; input-only during boot', GPIO35: 'Used by octal PSRAM on N8R8/N16R8 modules', GPIO36: 'Used by octal PSRAM on N8R8/N16R8 modules', GPIO37: 'Used by octal PSRAM on N8R8/N16R8 modules', GPIO19: 'USB D−', GPIO20: 'USB D+', GPIO43: 'UART0 TX', GPIO44: 'UART0 RX', GPIO48: 'RGB LED on some DevKitC-1 revisions' };
  const mk = (id: string, side: PinDef['side']): PinDef => {
    if (id.startsWith('GND')) return pin(id, 'ground', side, undefined, undefined, 'GND');
    if (id.startsWith('3V3')) return pin(id, 'power', side, undefined, undefined, '3V3');
    if (id === '5V') return pin(id, 'power', side);
    if (id === 'RST') return pin(id, 'control', side);
    const n = Number(id.slice(4));
    const f: string[] = ['PWM'];
    if (n >= 1 && n <= 10) f.unshift(`ADC1_CH${n - 1}`, `Touch${n}`);
    if (n >= 11 && n <= 20) f.unshift(`ADC2_CH${n - 11}`);
    if (n >= 11 && n <= 14) f.push(`Touch${n}`);
    return pin(id, 'digital', side, f, notes[id], id.replace('GPIO', 'IO'));
  };
  return [...left.map((i) => mk(i, L)), ...right.map((i) => mk(i, R))];
};
const esp32s3: ComponentDef = {
  ...esp32, id: 'esp32-s3', name: 'ESP32-S3 DevKitC-1',
  description: 'Dual-core Xtensa LX7 @ 240 MHz, Wi-Fi + BLE 5, native USB-OTG, vector instructions for edge AI. 3.3 V logic.',
  pins: s3Pins(), electrical: { SoC: 'ESP32-S3 (LX7 dual-core @ 240 MHz)', Logic: '3.3 V (not 5 V tolerant)', 'I/O current': '≈20 mA recommended, 40 mA max', Radio: 'Wi-Fi 4 + BLE 5', USB: 'Native USB-OTG (GPIO19/20)' },
  tags: ['esp32', 's3', 'wifi', 'ble', 'usb', '3.3v'], datasheetQuery: 'ESP32-S3-DevKitC-1 pin layout',
  pinDataNote: 'Header order follows ESP32-S3-DevKitC-1 v1.1. I2C/SPI/UART are routable to most GPIOs via the GPIO matrix.',
};

const esp32c3: ComponentDef = {
  ...esp32, id: 'esp32-c3', name: 'ESP32-C3 (SuperMini style)',
  description: 'Single-core RISC-V @ 160 MHz, Wi-Fi + BLE 5, very small. 3.3 V logic.',
  pins: [
    pin('5V', 'power', L), pin('GND', 'ground', L), pin('3V3', 'power', L),
    ...[4, 3, 2, 1, 0].map((n) => pin(`GPIO${n}`, 'digital', L, [`ADC1_CH${n}`, 'PWM'], n === 2 ? 'Strapping pin' : undefined, `IO${n}`)),
    ...[5, 6, 7, 8, 9, 10, 20, 21].map((n) => pin(`GPIO${n}`, 'digital', R, [n === 5 ? 'ADC2_CH0' : '', 'PWM', n === 20 ? 'UART RX' : '', n === 21 ? 'UART TX' : ''].filter(Boolean), n === 8 || n === 9 ? 'Strapping pin (GPIO9 = BOOT button)' : undefined, `IO${n}`)),
  ],
  electrical: { SoC: 'ESP32-C3 (RISC-V @ 160 MHz)', Logic: '3.3 V', 'I/O current': '≈20 mA recommended, 40 mA max', Radio: 'Wi-Fi 4 + BLE 5' },
  tags: ['esp32', 'c3', 'riscv', 'wifi', 'ble', '3.3v'], datasheetQuery: 'ESP32-C3 SuperMini pinout',
  pinDataNote: 'C3 boards vary (DevKitM-1, SuperMini, XIAO-C3). This header follows the common SuperMini layout.',
};

const esp32cam: ComponentDef = {
  ...esp32, id: 'esp32-cam', name: 'ESP32-CAM (AI-Thinker)',
  description: 'ESP32 with OV2640 camera and microSD slot. No USB — program through a USB-UART adapter (IO0 to GND to flash).',
  pins: [
    pin('5V', 'power', L), pin('GND', 'ground', L), pin('GPIO12', 'digital', L, ['SD DATA2'], 'Strapping pin; used by microSD', 'IO12'), pin('GPIO13', 'digital', L, ['SD DATA3'], 'Used by microSD', 'IO13'),
    pin('GPIO15', 'digital', L, ['SD CMD'], 'Used by microSD', 'IO15'), pin('GPIO14', 'digital', L, ['SD CLK'], 'Used by microSD', 'IO14'), pin('GPIO2', 'digital', L, ['SD DATA0'], 'Used by microSD', 'IO2'), pin('GPIO4', 'digital', L, ['Flash LED', 'SD DATA1'], 'Drives the bright flash LED', 'IO4'),
    pin('3V3', 'power', R), pin('GPIO16', 'digital', R, [], 'Used by PSRAM', 'IO16'), pin('GPIO0', 'digital', R, ['Camera XCLK'], 'Pull LOW at reset to flash firmware', 'IO0'), pin('GND2', 'ground', R, undefined, undefined, 'GND'),
    pin('VCC', 'power', R, undefined, 'Output, 3.3 V or 5 V by solder jumper'), pin('GPIO3', 'uart', R, ['U0RXD'], undefined, 'U0R'), pin('GPIO1', 'uart', R, ['U0TXD'], undefined, 'U0T'), pin('GND3', 'ground', R, undefined, undefined, 'GND'),
  ],
  electrical: { SoC: 'ESP32 + 4 MB PSRAM', Camera: 'OV2640 2 MP', Supply: '5 V; use a supply good for ≥ 2 A peaks to avoid brown-outs', Logic: '3.3 V' },
  tags: ['esp32', 'camera', 'vision', '3.3v'], datasheetQuery: 'AI-Thinker ESP32-CAM pinout',
};

const esp8266: ComponentDef = module({
  id: 'esp8266-nodemcu', name: 'ESP8266 NodeMCU v3', category: 'Development Boards',
  description: 'ESP8266 (Tensilica L106 @ 80/160 MHz) with Wi-Fi. One ADC (A0, 0–3.3 V on NodeMCU), 3.3 V logic.',
  pins: [
    pin('A0', 'analog', L, ['ADC 10-bit (0–3.3 V via on-board divider)']), pin('RSV', 'nc', L), pin('RSV2', 'nc', L, undefined, undefined, 'RSV'),
    pin('3V3', 'power', L), pin('EN', 'control', L), pin('RST', 'control', L), pin('GND', 'ground', L), pin('VIN', 'power', L, undefined, '5 V input'),
    pin('D0', 'digital', R, ['GPIO16', 'Wake'], 'No PWM / interrupt / I2C'), pin('D1', 'digital', R, ['GPIO5', 'I2C SCL', 'PWM']), pin('D2', 'digital', R, ['GPIO4', 'I2C SDA', 'PWM']),
    pin('D3', 'digital', R, ['GPIO0', 'PWM'], 'Boot fails if pulled LOW'), pin('D4', 'digital', R, ['GPIO2', 'PWM', 'LED_BUILTIN'], 'Boot fails if pulled LOW'),
    pin('3V3B', 'power', R, undefined, undefined, '3V3'), pin('GND2', 'ground', R, undefined, undefined, 'GND'),
    pin('D5', 'digital', R, ['GPIO14', 'SPI SCK', 'PWM']), pin('D6', 'digital', R, ['GPIO12', 'SPI MISO', 'PWM']), pin('D7', 'digital', R, ['GPIO13', 'SPI MOSI', 'PWM']),
    pin('D8', 'digital', R, ['GPIO15', 'SPI SS', 'PWM'], 'Must be LOW at boot'), pin('RX', 'uart', R, ['GPIO3']), pin('TX', 'uart', R, ['GPIO1']),
  ],
  operatingV: [4.5, 9],
  electrical: { SoC: 'ESP8266EX', Logic: '3.3 V (not 5 V tolerant)', 'I/O current': '12 mA max per pin', Radio: 'Wi-Fi 802.11 b/g/n' },
  compatibility: ['Arduino ESP8266 core', 'MicroPython'], simSupport: 'partial', simNote: 'Rails and GPIO outputs modelled as 3.3 V sources.',
  sim: { ...espBoard(12, 12, { '3V3': 3.3, '3V3B': 3.3 }), grounds: ['GND', 'GND2'] }, model3d: 'board', color: '#1a1d22', refPrefix: 'U', tags: ['esp8266', 'wifi', 'nodemcu', '3.3v'],
  logicInMaxV: 3.6, datasheetQuery: 'NodeMCU v3 ESP8266 pinout',
});

function picoPins(): PinDef[] {
  const left = ['GP0', 'GP1', 'GND', 'GP2', 'GP3', 'GP4', 'GP5', 'GND2', 'GP6', 'GP7', 'GP8', 'GP9', 'GND3', 'GP10', 'GP11', 'GP12', 'GP13', 'GND4', 'GP14', 'GP15'];
  const right = ['VBUS', 'VSYS', 'GND5', '3V3_EN', '3V3', 'ADC_VREF', 'GP28', 'AGND', 'GP27', 'GP26', 'RUN', 'GP22', 'GND6', 'GP21', 'GP20', 'GP19', 'GP18', 'GND7', 'GP17', 'GP16'];
  const mk = (id: string, side: PinDef['side']): PinDef => {
    if (id.startsWith('GND') || id === 'AGND') return pin(id, 'ground', side, undefined, undefined, id === 'AGND' ? 'AGND' : 'GND');
    if (['VBUS', 'VSYS', '3V3', 'ADC_VREF'].includes(id)) return pin(id, 'power', side, undefined, id === '3V3' ? '3.3 V out, keep load under ~300 mA' : undefined);
    if (id === '3V3_EN' || id === 'RUN') return pin(id, 'control', side);
    const n = Number(id.slice(2));
    const f = ['PWM'];
    if (n >= 26) f.unshift(`ADC${n - 26}`);
    if (n === 0 || n === 1) f.push(n === 0 ? 'UART0 TX' : 'UART0 RX');
    if (n === 4 || n === 5) f.push(n === 4 ? 'I2C0 SDA' : 'I2C0 SCL');
    if (n >= 16 && n <= 19) f.push(['SPI0 RX', 'SPI0 CSn', 'SPI0 SCK', 'SPI0 TX'][n - 16]);
    return pin(id, n >= 26 ? 'analog' : 'digital', side, f);
  };
  return [...left.map((i) => mk(i, L)), ...right.map((i) => mk(i, R))];
}
const pico: ComponentDef = module({
  id: 'rpi-pico', name: 'Raspberry Pi Pico', category: 'Development Boards',
  description: 'RP2040 dual-core Cortex-M0+ @ 133 MHz, 264 KB SRAM, 26 GPIO, 3 ADC inputs, programmable I/O (PIO).',
  pins: picoPins(), operatingV: [1.8, 5.5],
  electrical: { MCU: 'RP2040', Logic: '3.3 V (not 5 V tolerant)', 'I/O current': '4 mA default drive, 12 mA max setting', VSYS: '1.8–5.5 V' },
  compatibility: ['MicroPython', 'CircuitPython', 'Pico SDK (C/C++)', 'Arduino-Pico core'], simSupport: 'partial', simNote: 'Rails and GPIO outputs modelled as 3.3 V sources.',
  sim: { kind: 'board', logicV: 3.3, gpioMaxmA: 12, gpioAbsMaxmA: 12, fiveVTolerant: false, rails: { '3V3': 3.3, VBUS: 5 }, grounds: ['GND', 'GND2', 'GND3', 'GND4', 'GND5', 'GND6', 'GND7', 'AGND'] },
  model3d: 'board', color: '#1f7a3e', refPrefix: 'U', tags: ['rp2040', 'pico', 'micropython', '3.3v'], logicInMaxV: 3.6, datasheetQuery: 'Raspberry Pi Pico datasheet',
});
const picoW: ComponentDef = { ...pico, id: 'rpi-pico-w', name: 'Raspberry Pi Pico W', description: 'Pico with Infineon CYW43439 Wi-Fi (and BLE). Same pinout; GP23–25 and GP29 are used internally; on-board LED is on the wireless chip.', tags: [...pico.tags, 'wifi'], electrical: { ...pico.electrical, Radio: 'Wi-Fi 4 + Bluetooth 5.2 (CYW43439)' }, datasheetQuery: 'Raspberry Pi Pico W datasheet' };

const bluePill: ComponentDef = module({
  id: 'stm32-bluepill', name: 'STM32 Blue Pill (F103C8)', category: 'Development Boards',
  description: 'STM32F103C8 Cortex-M3 @ 72 MHz. Most pins 5 V tolerant (FT) when not in analog mode. Programmed via ST-Link or serial bootloader.',
  pins: [
    ...['PB12', 'PB13', 'PB14', 'PB15', 'PA8', 'PA9', 'PA10', 'PA11', 'PA12', 'PA15', 'PB3', 'PB4', 'PB5', 'PB6', 'PB7', 'PB8', 'PB9'].map((id) => pin(id, 'digital', L, { PA9: ['USART1 TX'], PA10: ['USART1 RX'], PA11: ['USB D−'], PA12: ['USB D+'], PB6: ['I2C1 SCL'], PB7: ['I2C1 SDA'], PB13: ['SPI2 SCK'], PB14: ['SPI2 MISO'], PB15: ['SPI2 MOSI'] }[id])),
    pin('5V', 'power', L), pin('GND', 'ground', L), pin('3V3', 'power', L),
    pin('VBAT', 'power', R), pin('PC13', 'digital', R, ['LED_BUILTIN'], 'Weak drive (3 mA), on-board LED active LOW'), pin('PC14', 'digital', R, [], 'Weak drive (3 mA)'), pin('PC15', 'digital', R, [], 'Weak drive (3 mA)'),
    ...['PA0', 'PA1', 'PA2', 'PA3', 'PA4', 'PA5', 'PA6', 'PA7', 'PB0', 'PB1'].map((id) => pin(id, 'analog', R, ['ADC 12-bit', ...({ PA2: ['USART2 TX'], PA3: ['USART2 RX'], PA5: ['SPI1 SCK'], PA6: ['SPI1 MISO'], PA7: ['SPI1 MOSI'] }[id] ?? [])], 'Not 5 V tolerant')),
    pin('PB10', 'digital', R, ['I2C2 SCL', 'USART3 TX']), pin('PB11', 'digital', R, ['I2C2 SDA', 'USART3 RX']), pin('R', 'control', R, undefined, undefined, 'RST'), pin('3V3B', 'power', R, undefined, undefined, '3V3'), pin('GND2', 'ground', R, undefined, undefined, 'GND'), pin('GND3', 'ground', R, undefined, undefined, 'GND'),
  ],
  operatingV: [3.3, 5],
  electrical: { MCU: 'STM32F103C8T6 @ 72 MHz', Logic: '3.3 V (FT pins tolerate 5 V)', 'I/O current': '±8 mA standard, ±25 mA absolute max', 'Flash / SRAM': '64 KB / 20 KB' },
  compatibility: ['STM32duino', 'STM32CubeIDE', 'libopencm3'], simSupport: 'partial', simNote: 'Rails and GPIO outputs modelled as 3.3 V sources.',
  sim: { kind: 'board', logicV: 3.3, gpioMaxmA: 8, gpioAbsMaxmA: 25, fiveVTolerant: true, rails: { '3V3': 3.3, '3V3B': 3.3, '5V': 5 }, grounds: ['GND', 'GND2', 'GND3'] },
  model3d: 'board', color: '#1d3f9e', refPrefix: 'U', tags: ['stm32', 'arm', 'bluepill', '3.3v'], datasheetQuery: 'STM32F103C8 datasheet', pinDataNote: 'Many "Blue Pill" boards carry clone MCUs (CKS32/GD32) with small differences.',
});

/* Boards with header data only — simulation not modelled yet (honestly labelled visual). */
const visualBoard = (id: string, name: string, description: string, pins: PinDef[], electrical: Record<string, string>, tags: string[], color: string, q: string): ComponentDef =>
  module({ id, name, category: 'Development Boards', description, pins, electrical, compatibility: [], simSupport: 'visual', simNote: 'Header data only; electrical model not added yet.', model3d: 'board', color, refPrefix: 'U', tags, datasheetQuery: q, pinDataNote: 'Simplified header — verify against the vendor pinout before wiring hardware.' });

const nucleo = visualBoard('stm32-nucleo-f401re', 'STM32 Nucleo-64 (F401RE)', 'STM32F401RE Cortex-M4F @ 84 MHz with on-board ST-LINK and Arduino Uno-compatible headers (shown).',
  [...unoPower(), ...unoAnalog(6, {}), ...unoDigital(new Set([3, 5, 6, 9, 10, 11]), { 0: ['USART2 RX'], 1: ['USART2 TX'], 13: ['SPI SCK', 'LED (LD2)'] }), pin('D14', 'digital', R, ['I2C SDA']), pin('D15', 'digital', R, ['I2C SCL'])],
  { MCU: 'STM32F401RE @ 84 MHz', Logic: '3.3 V (most pins 5 V tolerant)', Debugger: 'ST-LINK/V2-1' }, ['stm32', 'nucleo', 'arm'], '#e6e6e6', 'NUCLEO-F401RE user manual');
const teensy = visualBoard('teensy-40', 'Teensy 4.0', 'NXP i.MX RT1062 Cortex-M7 @ 600 MHz. 3.3 V logic, not 5 V tolerant.',
  [pin('GND', 'ground', L), ...Array.from({ length: 13 }, (_, n) => pin(`${n}`, 'digital', L, ['PWM'], undefined, `${n}`)), pin('VIN', 'power', R), pin('GND2', 'ground', R, undefined, undefined, 'GND'), pin('3V3', 'power', R), ...Array.from({ length: 10 }, (_, i) => pin(`${23 - i}`, 'analog', R, [`A${9 - i}`], undefined, `${23 - i}`)), pin('13', 'digital', R, ['LED_BUILTIN', 'SPI SCK'])],
  { MCU: 'i.MX RT1062 @ 600 MHz', Logic: '3.3 V (not 5 V tolerant)', 'Flash / RAM': '2 MB / 1 MB' }, ['teensy', 'arm', 'fast'], '#2f6b2f', 'Teensy 4.0 pinout');
const xiao = visualBoard('seeed-xiao', 'Seeed XIAO (ESP32-C3)', 'Thumb-sized board. Pins D0–D10; 3.3 V logic. Variants exist for SAMD21, RP2040, nRF52840, ESP32-S3.',
  [...Array.from({ length: 7 }, (_, n) => pin(`D${n}`, n < 4 ? 'analog' : 'digital', L, [n < 4 ? `A${n}` : '', n === 4 ? 'I2C SDA' : '', n === 5 ? 'I2C SCL' : '', n === 6 ? 'UART TX' : ''].filter(Boolean))),
    pin('5V', 'power', R), pin('GND', 'ground', R), pin('3V3', 'power', R), pin('D10', 'digital', R, ['SPI MOSI']), pin('D9', 'digital', R, ['SPI MISO']), pin('D8', 'digital', R, ['SPI SCK']), pin('D7', 'digital', R, ['UART RX'])],
  { Logic: '3.3 V', Variants: 'SAMD21 / RP2040 / ESP32-C3 / ESP32-S3 / nRF52840' }, ['xiao', 'seeed', 'tiny'], '#1b1b1b', 'Seeed Studio XIAO ESP32C3 pinout');

export const boards: ComponentDef[] = [uno, unoR4, nano, mega, leonardo, esp32, esp32s3, esp32c3, esp32cam, esp8266, pico, picoW, bluePill, nucleo, teensy, xiao];
