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
        googleGreen: '#34a853',
        purple: {
          deep: '#3B1E7A',
          mid: '#5B35B5',
          soft: '#7B52D4'
        },
        violet: '#9B6FE8',
        magenta: '#9B3FA0',
        pink: '#E040A0',
        gold: '#F5A623',
        teal: '#00BFA5',
        'blue-chart': '#4A90D9',
        orange: '#FF7043'
      },
      boxShadow: {
        panel: '0 16px 45px rgba(0, 0, 0, 0.22)',
        card: '0 4px 20px rgba(59, 30, 122, 0.08)',
        sm: '0 2px 8px rgba(0, 0, 0, 0.06)'
      }
    }
  },
  plugins: []
};
