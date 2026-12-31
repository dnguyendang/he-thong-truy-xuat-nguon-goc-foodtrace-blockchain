/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Segoe UI"', 'Roboto', 'system-ui', 'sans-serif'],
        display: ['"Segoe UI"', 'Roboto', 'system-ui', 'sans-serif'],
      },
      colors: {
        ink: '#14201b',
        paper: '#f4f1ea',
        gold: {
          400: '#c4a35a',
          500: '#9a7b3c',
          600: '#7d632e',
        },
        brand: {
          50: '#f3f7f4', 100: '#e3eee7', 200: '#c3d8cb', 300: '#96b8a4', 400: '#64927a',
          500: '#3d7358', 600: '#1f5c40', 700: '#174833', 800: '#123828', 900: '#0d2a1e', 950: '#081910',
        },
      },
      boxShadow: {
        card: '0 1px 2px rgba(20, 32, 27, 0.04), 0 8px 24px rgba(20, 32, 27, 0.04)',
      },
    },
  },
  plugins: [],
};
