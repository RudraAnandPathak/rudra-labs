import '@testing-library/jest-dom/vitest';

// jsdom has no layout, so Recharts warns about 0×0 containers. Silence only that known message.
const warn = console.warn, err = console.error;
const noisy = (a: unknown[]) => typeof a[0] === 'string' && a[0].includes('width(0) and height(0)');
console.warn = (...a) => { if (!noisy(a)) warn(...a); };
console.error = (...a) => { if (!noisy(a)) err(...a); };

// jsdom has no canvas. The globe checks for a null context and renders its text alternative only.
if (typeof HTMLCanvasElement !== 'undefined') HTMLCanvasElement.prototype.getContext = (() => null) as never;
