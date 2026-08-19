/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Map standard Tailwind colors to a deeper Sage Green & darker text palette
        slate: {
          50: '#EBF2E6',   // Deeper sage-white canvas
          100: '#D8E6CC',  // Soft off-white green (headers/dividers)
          200: '#C3D5B9',  // Border green
          300: '#A9C29D',  // Secondary borders
          405: '#97B59F',  // Accent border
          400: '#81A392',  // Accent green/muted text (increased contrast)
          500: '#4E655F',  // Secondary muted text
          600: '#3A4F4A',  // Secondary text
          700: '#243330',  // Regular text
          800: '#1F2E2A',  // Dark text / dark card element
          850: '#142521',  // Very dark charcoal-green
          900: '#0E1A17',  // Sidebar charcoal-green background
          950: '#060B0A',  // Backdrop black-sage
        },
        blue: {
          50: '#E6F2DD',   // Muted soft green highlight
          100: '#DDF0D2',
          200: '#B1D3B9',  // Highlight muted green from image
          300: '#9BC7A6',
          400: '#88BDA4',  // Accent green from image
          500: '#75AB91',
          600: '#659287',   // Primary sage green from image
          700: '#567D73',
          800: '#48675F',
          900: '#39524B',
        },
        banking: {
          navy: '#1E3530',
          charcoal: '#28443E',
          blue: '#659287',
          lightblue: '#E6F2DD',
          success: '#88BDA4',
          warning: '#D97706',
          critical: '#DC2626',
          lightgray: '#F4FAF0',
        }
      },
      boxShadow: {
        // Ultra-soft shadows for modern fintech elevation
        'sm': '0 1px 2px 0 rgba(10, 15, 30, 0.03)',
        'DEFAULT': '0 1px 3px 0 rgba(10, 15, 30, 0.05), 0 1px 2px -1px rgba(10, 15, 30, 0.05)',
        'md': '0 4px 6px -1px rgba(10, 15, 30, 0.08), 0 2px 4px -2px rgba(10, 15, 30, 0.08)',
        'lg': '0 10px 15px -3px rgba(10, 15, 30, 0.08), 0 4px 6px -4px rgba(10, 15, 30, 0.08)',
        'xl': '0 20px 25px -5px rgba(10, 15, 30, 0.1), 0 8px 10px -6px rgba(10, 15, 30, 0.1)',
      },
      borderRadius: {
        'premium': '8px', // Compact rounded corners
        'lg': '8px',
        'xl': '12px',
      }
    },
  },
  plugins: [],
}
