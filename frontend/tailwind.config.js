/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#10131A', inksoft: '#586074', inkfaint: '#8992A3',
        line: '#E3E6EC', linesoft: '#EEF0F4',
        bg: '#F4F5F8', surface: '#FFFFFF', surface2: '#FAFBFD',
        primary: '#2954E3', primarydark: '#1B3AA8', primarysoft: '#EAF0FF',
        ai: '#7C5CFF', aisoft: '#F1EDFF',
        success: '#0C9B62', successsoft: '#E4F7EE',
        warning: '#D97706', warningsoft: '#FFF3DF',
        critical: '#DC2626', criticalsoft: '#FDEAEA',
        navbg: '#0D1424', navink: '#A9B3C9', navline: '#1D2740',
      },
      fontFamily: {
        display: ['"Space Grotesk"', 'sans-serif'],
        body: ['Inter', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(16,19,26,0.04), 0 1px 12px rgba(16,19,26,0.04)',
        pop: '0 8px 30px rgba(16,19,26,0.12)',
      },
    },
  },
  plugins: [],
}
