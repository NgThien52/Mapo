/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        mapo: {
          primary: '#0EA5E9',
          primaryHover: '#0284C7',
          accent: '#FACC15',
          alert: '#FF5A36',
          bgLight: '#F0F9FF',
          surfaceLight: '#FFFFFF',
          bgDark: '#0F172A',
          surfaceDark: '#1E293B',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', '"Be Vietnam Pro"', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        glass: '0 8px 32px rgba(15, 23, 42, 0.16)',
        pin: '0 10px 24px -4px rgba(15, 23, 42, 0.35)',
      },
      keyframes: {
        radarPulse: {
          '0%': { transform: 'scale(0.8)', opacity: '0.85' },
          '70%': { transform: 'scale(2.4)', opacity: '0' },
          '100%': { transform: 'scale(2.4)', opacity: '0' },
        },
        slideUp: {
          '0%': { transform: 'translateY(100%)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        fadeIn: {
          '0%': { opacity: '0', transform: 'scale(0.96)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
      },
      animation: {
        radarPulse: 'radarPulse 2.1s cubic-bezier(0.24, 0, 0.38, 1) infinite',
        slideUp: 'slideUp 0.28s cubic-bezier(0.16, 1, 0.3, 1)',
        fadeIn: 'fadeIn 0.22s ease-out',
      },
    },
  },
  plugins: [],
};
