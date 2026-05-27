/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        surface: {
          950: '#0b0f17',
          900: '#111827',
          850: '#182033',
          800: '#202a3d',
          100: '#f4f7fb'
        },
        meta: '#1877f2',
        googleRed: '#ea4335',
        googleBlue: '#4285f4',
        googleYellow: '#fbbc05',
        googleGreen: '#34a853'
      },
      boxShadow: {
        panel: '0 16px 45px rgba(0, 0, 0, 0.22)'
      }
    }
  },
  plugins: []
};
