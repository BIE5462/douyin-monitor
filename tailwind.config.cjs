module.exports = {
  darkMode: ['class'],
  content: ['./src/renderer/index.html', './src/renderer/src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        app: {
          bg: '#F6F4EF',
          panel: '#FFFFFF',
          text: '#1F2328',
          coral: '#FF5A4F',
          success: '#1F9D61',
          warning: '#D97706',
          danger: '#D64545',
          info: '#2563EB',
          line: '#E7E0D6',
          muted: '#6B7280'
        }
      },
      boxShadow: {
        panel: '0 8px 30px rgba(31, 35, 40, 0.06)'
      },
      fontFamily: {
        sans: ['"Noto Sans SC"', '"Segoe UI"', 'sans-serif'],
        display: ['Manrope', '"Noto Sans SC"', 'sans-serif']
      },
      borderRadius: {
        xl: '1rem',
        '2xl': '1.25rem'
      }
    }
  },
  plugins: []
};
