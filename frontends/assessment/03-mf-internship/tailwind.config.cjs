/** Tailwind config for the internship microfrontend (legacy prototype port) */
module.exports = {
  darkMode: 'class',
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}',
    // Scan the original prototype source so the JIT compiler emits every class
    // the prototype uses (the generated bundle in src/ is covered above too).
    './legacy-prototype/**/*.{js,jsx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        vazir: ['Vazirmatn', 'sans-serif'],
      },
    },
  },
  corePlugins: {
    // styles.css already provides a CSS reset / box-sizing; keep preflight on but
    // it coexists fine with the prototype tokens.
    preflight: true,
  },
  plugins: [],
};
