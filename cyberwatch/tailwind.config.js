/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: { 950: '#05080f', 900: '#070c16', 850: '#0a111d', 800: '#0e1626', 700: '#141e32', 600: '#1b2740', line: '#1d2a42', mute: '#8a97b1', soft: '#b5c0d6' },
        soft: '#b5c0d6',
        char: { 900: '#101319', 800: '#161a22', 700: '#1d222c' },
        cy: { DEFAULT: '#22d3ee', soft: '#7fe6f6', deep: '#0e7490' },
        bl: { DEFAULT: '#3b82f6', soft: '#7aa9fb', deep: '#1d4ed8' },
        rd: { DEFAULT: '#f0555f', soft: '#f58a91', deep: '#9f1d28' },
        amber: { DEFAULT: '#f5b94b' },
        grn: { DEFAULT: '#34d399' },
        vio: { DEFAULT: '#a78bfa' },
      },
      fontFamily: {
        display: ['"Space Grotesk"', 'Inter', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      boxShadow: {
        panel: '0 1px 0 0 rgba(255,255,255,0.035) inset, 0 24px 48px -28px rgba(0,0,0,0.85)',
        glow: '0 0 0 1px rgba(34,211,238,0.35), 0 0 24px -4px rgba(34,211,238,0.35)',
      },
      keyframes: { pulseDot: { '0%,100%': { opacity: 1 }, '50%': { opacity: 0.35 } } },
      animation: { pulseDot: 'pulseDot 2s ease-in-out infinite' },
    },
  },
  plugins: [],
};
