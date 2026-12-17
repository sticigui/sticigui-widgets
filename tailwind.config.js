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
  // Attribute selector, not '.dark': Tailwind would prefix the class to '.sg-dark'.
  darkMode: ['variant', '&:where([class~="dark"], [class~="dark"] *)'],
  theme: {
    extend: {},
  },
  plugins: [],
}
