/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./src/**/*.{js,mjs,ts,jsx,tsx}",
    "./widgets/**/*.{js,mjs,ts,jsx,tsx}",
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
