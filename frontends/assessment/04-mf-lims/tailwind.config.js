/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        background: 'var(--color-background)',
        surface: {
          DEFAULT: 'var(--color-surface)',
          2: 'var(--color-surface-2)',
        },
        border: 'var(--color-border)',
        brand: {
          DEFAULT: 'var(--color-brand)',
          hover: 'var(--color-brand-hover)',
          soft: 'var(--color-brand-soft)',
          foreground: 'var(--color-brand-foreground)',
        },
        action: 'var(--color-action)',
        sidebar: {
          DEFAULT: 'var(--color-sidebar)',
          end: 'var(--color-sidebar-end)',
          accent: 'var(--color-sidebar-accent)',
        },
        muted: 'var(--color-muted)',
        foreground: 'var(--color-foreground)',
        status: {
          'safe-bg': 'var(--color-status-safe-bg)',
          'safe-fg': 'var(--color-status-safe-fg)',
          'warning-bg': 'var(--color-status-warning-bg)',
          'warning-fg': 'var(--color-status-warning-fg)',
          'danger-bg': 'var(--color-status-danger-bg)',
          'danger-fg': 'var(--color-status-danger-fg)',
          'draft-bg': 'var(--color-status-draft-bg)',
          'draft-fg': 'var(--color-status-draft-fg)',
          'neutral-bg': 'var(--color-status-neutral-bg)',
          'neutral-fg': 'var(--color-status-neutral-fg)',
        },
      },
      fontFamily: {
        sans: ['Vazirmatn', 'Tahoma', 'Segoe UI', 'sans-serif'],
      },
      borderRadius: {
        card: '16px',
        control: '12px',
      },
      boxShadow: {
        card: 'var(--elevation-card-shadow)',
        'card-hover': 'var(--elevation-card-shadow-hover)',
      },
    },
  },
  plugins: [],
};
