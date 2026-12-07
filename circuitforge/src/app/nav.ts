import { LayoutDashboard, FolderKanban, CircuitBoard, Boxes, Cpu, Calculator, Library, Sparkles, Code2, Thermometer, Bot, Plane, Layers, Cloud, GraduationCap, Usb, type LucideIcon } from 'lucide-react';
import type { Route } from './router';

export interface NavItem { route: Route; label: string; icon: LucideIcon; phase?: number; group: 'Workspace' | 'Engineering' | 'Coming next' }

export const NAV: NavItem[] = [
  { route: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, group: 'Workspace' },
  { route: 'projects', label: 'Projects', icon: FolderKanban, group: 'Workspace' },
  { route: 'templates', label: 'Project Library', icon: Library, group: 'Workspace' },
  { route: 'studio', label: 'Circuit Studio', icon: CircuitBoard, group: 'Engineering' },
  { route: 'library', label: 'Component Library', icon: Boxes, group: 'Engineering' },
  { route: 'mcu-lab', label: 'Microcontroller Lab', icon: Cpu, group: 'Engineering' },
  { route: 'calculators', label: 'Calculators', icon: Calculator, group: 'Engineering' },
  { route: 'assistant', label: 'CircuitForge Intelligence', icon: Sparkles, group: 'Engineering' },
  { route: 'code-studio', label: 'Code Studio', icon: Code2, phase: 3, group: 'Coming next' },
  { route: 'sensor-lab', label: 'Sensor Lab', icon: Thermometer, phase: 4, group: 'Coming next' },
  { route: 'robotics-lab', label: 'Robotics Lab', icon: Bot, phase: 5, group: 'Coming next' },
  { route: 'drone-lab', label: 'Drone Lab', icon: Plane, phase: 5, group: 'Coming next' },
  { route: 'iot-cloud', label: 'IoT Cloud', icon: Cloud, phase: 6, group: 'Coming next' },
  { route: 'pcb-studio', label: 'PCB Studio', icon: Layers, phase: 7, group: 'Coming next' },
  { route: 'academy', label: 'Academy', icon: GraduationCap, phase: 9, group: 'Coming next' },
  { route: 'hardware', label: 'Hardware Bridge', icon: Usb, phase: 10, group: 'Coming next' },
];
