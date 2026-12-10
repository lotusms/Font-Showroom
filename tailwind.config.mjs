/** @type {import('tailwindcss').Config} */
export default {
  content: ['./pages/**/*.{js,jsx}', './components/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#171717',
        paper: '#f5f1e9',
        cobalt: '#1648d8',
        coral: '#ef6948',
      },
    },
  },
  plugins: [],
};
