/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        'cluster-family': '#4CAF50',
        'cluster-living': '#2196F3',
        'cluster-single': '#9C27B0',
        'cluster-office': '#FF9800',
        'cluster-mixed': '#607D8B',
      }
    },
  },
  plugins: [],
}
