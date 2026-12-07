import { useEffect, useState } from 'react';

/** Hash routes are plain names (#studio) so links survive static hosting and sandboxed previews. */
export type Route =
  | 'dashboard' | 'projects' | 'studio' | 'library' | 'calculators' | 'mcu-lab' | 'templates' | 'assistant'
  | 'code-studio' | 'sensor-lab' | 'robotics-lab' | 'drone-lab' | 'pcb-studio' | 'iot-cloud' | 'academy' | 'hardware';

const ROUTES: Route[] = ['dashboard', 'projects', 'studio', 'library', 'calculators', 'mcu-lab', 'templates', 'assistant', 'code-studio', 'sensor-lab', 'robotics-lab', 'drone-lab', 'pcb-studio', 'iot-cloud', 'academy', 'hardware'];

const read = (): Route => {
  const h = location.hash.replace(/^#/, '') as Route;
  return ROUTES.includes(h) ? h : 'dashboard';
};

export function useRoute(): Route {
  const [r, setR] = useState<Route>(read);
  useEffect(() => {
    const on = () => setR(read());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return r;
}

export const go = (r: Route) => { if (location.hash !== `#${r}`) location.hash = r; };
