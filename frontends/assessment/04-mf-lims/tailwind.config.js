/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        background: '#f8fafc',
        surface: '#ffffff',
        border: '#e2e8f0',
        brand: {
          DEFAULT: '#1e40af',
          hover: '#1d4ed8',
          foreground: '#ffffff',
        },
        sidebar: {
          DEFAULT: '#0f172a',
          accent: '#1e3a8a',
        },
        muted: '#64748b',
        foreground: '#0f172a',
        status: {
          'safe-bg': '#dcfce7',
          'safe-fg': '#15803d',
          'warning-bg': '#fef3c7',
          'warning-fg': '#b45309',
          'danger-bg': '#fee2e2',
          'danger-fg': '#b91c1c',
          'draft-bg': '#e0f2fe',
          'draft-fg': '#0369a1',
        },
      },
      fontFamily: {
        sans: ['Vazirmatn', 'Tahoma', 'Segoe UI', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
