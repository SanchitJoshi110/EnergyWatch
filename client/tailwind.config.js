// Design tokens exported from the Stitch "Energy Watch" project (do not hand-edit)
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        'surface-dim': '#d2d9f4', 'on-secondary': '#ffffff', 'on-error': '#ffffff', tertiary: '#004e47',
        'on-surface-variant': '#434655', 'tertiary-fixed-dim': '#6bd8cb', 'on-primary-fixed-variant': '#0039b5',
        'outline-variant': '#c4c5d7', primary: '#0037b0', 'on-secondary-fixed': '#2f1500',
        'secondary-container': '#fe932c', outline: '#747686', 'surface-container-low': '#f2f3ff',
        'primary-fixed': '#dce1ff', 'on-secondary-fixed-variant': '#6e3900', 'on-secondary-container': '#663500',
        'surface-container-high': '#e2e7ff', 'surface-container': '#eaedff', 'on-background': '#131b2e',
        'surface-tint': '#2151da', 'on-tertiary-fixed-variant': '#005049', secondary: '#904d00',
        'secondary-fixed': '#ffdcc3', 'tertiary-fixed': '#89f5e7', 'inverse-primary': '#b7c4ff',
        'tertiary-container': '#00685f', 'primary-fixed-dim': '#b7c4ff', surface: '#faf8ff', 'on-primary': '#ffffff',
        'on-tertiary': '#ffffff', 'surface-variant': '#dae2fd', 'surface-container-highest': '#dae2fd',
        'inverse-on-surface': '#eef0ff', error: '#ba1a1a', 'primary-container': '#1d4ed8',
        'on-primary-container': '#cad3ff', 'surface-container-lowest': '#ffffff', background: '#faf8ff',
        'on-tertiary-fixed': '#00201d', 'secondary-fixed-dim': '#ffb77d', 'on-primary-fixed': '#001551',
        'surface-bright': '#faf8ff', 'on-tertiary-container': '#7be7d9', 'on-error-container': '#93000a',
        'on-surface': '#131b2e', 'error-container': '#ffdad6', 'inverse-surface': '#283044',
      },
      borderRadius: { DEFAULT: '0.25rem', lg: '0.5rem', xl: '0.75rem', full: '9999px' },
      spacing: {
        margin: '1.5rem', 'space-sm': '0.5rem', gutter: '1rem', 'space-lg': '1.5rem',
        'space-xs': '0.25rem', 'space-xl': '2rem', 'space-md': '1rem',
      },
      fontFamily: {
        'body-md': ['Inter'], 'label-lg': ['Inter'], 'headline-lg-mobile': ['Inter'], 'body-sm': ['Inter'],
        'headline-sm': ['Inter'], 'label-md': ['Inter'], 'headline-lg': ['Inter'], 'title-lg': ['Inter'],
        'headline-md': ['Inter'], 'body-lg': ['Inter'], 'title-md': ['Inter'], 'label-sm': ['Inter'],
      },
      fontSize: {
        'body-md': ['14px', { lineHeight: '20px', fontWeight: '400' }],
        'label-lg': ['14px', { lineHeight: '20px', fontWeight: '500' }],
        'headline-lg-mobile': ['24px', { lineHeight: '32px', letterSpacing: '-0.02em', fontWeight: '700' }],
        'body-sm': ['12px', { lineHeight: '18px', fontWeight: '400' }],
        'headline-sm': ['20px', { lineHeight: '28px', letterSpacing: '-0.01em', fontWeight: '600' }],
        'label-md': ['12px', { lineHeight: '16px', letterSpacing: '0.01em', fontWeight: '500' }],
        'headline-lg': ['32px', { lineHeight: '40px', letterSpacing: '-0.02em', fontWeight: '700' }],
        'title-lg': ['18px', { lineHeight: '26px', fontWeight: '600' }],
        'headline-md': ['24px', { lineHeight: '32px', letterSpacing: '-0.015em', fontWeight: '600' }],
        'body-lg': ['16px', { lineHeight: '24px', fontWeight: '400' }],
        'title-md': ['16px', { lineHeight: '24px', fontWeight: '600' }],
        'label-sm': ['11px', { lineHeight: '16px', letterSpacing: '0.04em', fontWeight: '600' }],
      },
    },
  },
}
