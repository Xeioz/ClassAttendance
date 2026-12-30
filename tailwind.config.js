export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: 'var(--ink)',
        forest: 'var(--ink)',
        paper: 'var(--bg-cream)',
        surface: 'var(--bg-surface)',
        accent: 'var(--accent)',
        'accent-ink': 'var(--accent-ink)',
        slateblue: 'var(--slate-blue)',
      },
    },
  },
  plugins: [],
};
