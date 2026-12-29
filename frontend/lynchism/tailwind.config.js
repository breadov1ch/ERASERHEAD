// Цвета заданы переменными: значения для светлой и тёмной темы лежат в src/App.css
const v = (name) => `rgb(var(${name}) / <alpha-value>)`;

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/**/*.{js,jsx,ts,tsx}", // МЫ ДОБАВИЛИ ЭТУ СТРОКУ
  ],
  theme: {
    extend: {},
  },
  plugins: [],
  theme: {
    extend: {
      colors: {
        white: v('--c-white'),
        stone: { 50: v('--c-stone-50'), 100: v('--c-stone-100'), 200: v('--c-stone-200'), 300: v('--c-stone-300'), 400: v('--c-stone-400'), 500: v('--c-stone-500'), 600: v('--c-stone-600'), 700: v('--c-stone-700'), 800: v('--c-stone-800'), 900: v('--c-stone-900') },
      },
      fontFamily: {
        // Теперь ты сможешь использовать font-display
        display: ['"Archivo Black"', 'sans-serif'],
      },
    },
  },
}