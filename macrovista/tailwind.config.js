/** @type {import('tailwindcss').Config} */
const c = (v) => `rgb(var(--${v}) / <alpha-value>)`;
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: c('ink'), panel: c('panel'), ground: c('ground'), rule: c('rule'), muted: c('muted'),
        cobalt: { DEFAULT: c('cyan'), deep: c('cyan-text'), wash: c('cyan-wash') },
        violet: c('violet'), gain: c('gain'), loss: c('loss'), amber: c('amber'),
      },
      fontFamily: { sans: ['"IBM Plex Sans"', 'system-ui', 'sans-serif'], display: ['"Familjen Grotesk"', 'system-ui', 'sans-serif'], serif: ['"Source Serif 4"', 'Georgia', 'serif'] },
    },
  },
  plugins: [],
};
