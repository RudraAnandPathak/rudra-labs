export const DIFFICULTY_LEVELS = [
  { level: 1, label: 'Foundational', points: 10 },
  { level: 2, label: 'Intermediate', points: 20 },
  { level: 3, label: 'Advanced', points: 40 },
  { level: 4, label: 'Expert', points: 70 },
  { level: 5, label: 'Formidable', points: 100 },
] as const;

/** SQL CASE expression mapping a difficulty column to points. Built from constants only. */
export function pointsCase(column: string): string {
  const whens = DIFFICULTY_LEVELS.map((d) => `WHEN ${d.level} THEN ${d.points}`).join(' ');
  return `(CASE ${column} ${whens} ELSE 0 END)`;
}

export const MIN_ATTEMPTS_FOR_RANKING = 3;
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
export const ADMIN_SESSION_HOURS = 12;

export const formatNumber = (n: number | null) => (n === null ? null : String(n).padStart(4, '0'));
