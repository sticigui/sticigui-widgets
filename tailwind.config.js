/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./src/**/*.{js,mjs,ts,jsx,tsx}",
    "./widgets/**/*.{js,mjs,ts,jsx,tsx}",
    // Built bundles embed the previous CSS; scanning them keeps dead classes alive.
    "!./widgets/*/dist/**",
  ],
  prefix: 'sg-',
  important: '.sg-widget-root',
  corePlugins: {
    preflight: false,
  },
  darkMode: 'class',
  theme: {
    extend: {},
  },
  plugins: [],
}
