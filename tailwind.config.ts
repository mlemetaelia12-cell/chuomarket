import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  // Follow the app's AppearanceProvider data-theme attribute instead of OS-only dark mode.
  darkMode: ['selector', '[data-theme="dark"]'],

  theme: {
    extend: {
      // =====================================================
      // CHUOBASKET™ — BLUE, WHITE, GREEN AND AMBER DESIGN TOKENS
      // =====================================================

      colors: {
        navy: { 950: '#11152E', 900: '#191E3D', 800: '#252B50' },
        royal: { DEFAULT: '#6D28D9', dark: '#5B21B6', soft: '#F3E8FF', subtle: '#FAF5FF' },
        electric: { DEFAULT: '#C5F946', dark: '#A7D92D', light: '#E9FDBA', soft: '#F5FFE0' },
        brand: {
          950: '#172B3A',
          900: '#123B5B',
          800: '#155487',
          700: '#1769AA',
          600: '#247DBB',
          500: '#398FC8',
          400: '#70AED7',
          300: '#A7CDE7',
          200: '#D3E6F3',
          100: '#EFF6FB',
          button: '#FFFFFF',
          buttonStart: '#1769AA',
          buttonEnd: '#12558C',
        },
        surface: {
          DEFAULT: '#FFFFFF',
          muted: '#F5F7FA',
          elevated: '#FFFFFF',
        },
        canvas: {
          DEFAULT: '#F8F7FC',
          subtle: '#F1EEF8',
        },
        ink: {
          DEFAULT: '#20243A',
          secondary: '#334155',
          muted: '#64748B',
          subtle: '#94A3B8',
        },
        violet: {
          DEFAULT: '#6D28D9',
          dark: '#5B21B6',
          soft: '#F3E8FF',
          subtle: '#FAF5FF',
        },
        lime: {
          DEFAULT: '#239B62',
          light: '#D9F2E5',
          dark: '#187A4B',
          soft: '#EAF7EF',
        },
        orange: {
          DEFAULT: '#F39A32',
          soft: '#FFF3E3',
          dark: '#B96B12',
        },
        divider: {
          DEFAULT: '#E9E6F1',
          dark: '#D8D2E5',
        },
      },

      // =====================================================
      // TYPOGRAPHY
      // =====================================================

      fontFamily: {
        sans: ['var(--font-plus-jakarta-sans)', 'sans-serif'],
      },

      // =====================================================
      // CINEMATIC SHADOWS
      // =====================================================

      boxShadow: {
        glow: '0 8px 32px rgba(23, 105, 170, 0.12)',

        'nav-glow': '0 12px 42px rgba(23, 43, 58, 0.25)',

        card: '0 8px 30px rgba(17, 24, 39, 0.06)',

        'card-hover': '0 14px 32px rgba(23, 43, 58, 0.10)',

        cinematic: '0 24px 80px rgba(23, 43, 58, 0.25)',

        'violet-glow': '0 8px 35px rgba(109, 40, 217, 0.18)',

        'lime-glow': '0 8px 28px rgba(197, 249, 70, 0.18)',
      },

      // =====================================================
      // BORDER RADIUS
      // =====================================================

      borderRadius: {
        card: '20px',
        panel: '28px',
      },

      // =====================================================
      // BACKGROUND GRADIENTS
      // =====================================================

      backgroundImage: {
        // Original cinematic brand background.
        'brand-gradient': 'linear-gradient(135deg, #173B70 0%, #49378C 58%, #713B83 100%)',

        // Main lime CTA gradient.
        'button-gradient': 'linear-gradient(120deg, #2369A8 0%, #6542B5 68%, #A63C78 100%)',

        // Premium cinematic hero.
        'cinematic-gradient': 'linear-gradient(125deg, #15376A 0%, #403580 52%, #843D79 100%)',

        // Primary blue action gradient.
        'violet-gradient': 'linear-gradient(135deg, #6D28D9 0%, #A33C91 100%)',

        // Light shopping surface.
        'surface-gradient': 'linear-gradient(180deg, #FFFFFF 0%, #F5F7FA 100%)',

        // Restrained blue and green page accents.
        'hero-glow':
          'radial-gradient(ellipse at 80% 18%, rgba(109,40,217,0.16) 0%, transparent 44%), radial-gradient(ellipse at 12% 84%, rgba(219,39,119,0.09) 0%, transparent 38%), radial-gradient(ellipse at 92% 90%, rgba(245,158,11,0.08) 0%, transparent 30%)',
      },

      // =====================================================
      // SUBTLE CINEMATIC ANIMATIONS
      // =====================================================

      keyframes: {
        'fade-up': {
          '0%': {
            opacity: '0',
            transform: 'translateY(14px)',
          },
          '100%': {
            opacity: '1',
            transform: 'translateY(0)',
          },
        },

        'soft-pulse': {
          '0%, 100%': {
            opacity: '1',
          },
          '50%': {
            opacity: '0.75',
          },
        },
      },

      animation: {
        'fade-up': 'fade-up 0.55s ease-out both',
        'soft-pulse': 'soft-pulse 2.8s ease-in-out infinite',
      },
    },
  },

  plugins: [],
};

export default config;
