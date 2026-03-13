/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{js,jsx,ts,tsx}', './components/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        obsidian: '#0B0C10',
        gold: '#D4AF37',
        sage: '#8A9A86',
        frost: '#F8F9FA',
        error: '#CF6679',
      },
    },
  },
  plugins: [],
};
