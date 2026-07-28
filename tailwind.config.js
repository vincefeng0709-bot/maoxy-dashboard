/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: [
          'Inter',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'sans-serif',
        ],
        mono: ['JetBrains Mono', 'Fira Code', 'monospace'],
      },
      colors: {
        claude: {
          50: '#fcf7f4',
          100: '#f8e9e2',
          200: '#f0cfc0',
          300: '#e5ab92',
          400: '#df8f6f',
          500: '#d97757',
          600: '#c25d3d',
          700: '#a24a30',
          800: '#853e2b',
          900: '#6e3526',
        },
      },
      backdropBlur: {
        xs: '2px',
      },
      // 动效时长 token（framer 侧对应 src/lib/motion.ts 的 DUR）
      transitionDuration: {
        DEFAULT: '150ms', // 未标注时长的 transition 统一走 fast 档
        fast: '150ms',
        base: '200ms',
        slow: '300ms',
      },
    },
  },
  plugins: [],
}
