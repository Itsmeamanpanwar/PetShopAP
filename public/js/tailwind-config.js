globalThis.tailwind = globalThis.tailwind || {};
globalThis.tailwind.config = {
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        'light-primary': '#321F14',
        'light-on-primary': '#FFFFFF',
        'light-primary-container': '#4A3428',
        'light-on-primary-container': '#FFDBCA',
        'light-secondary': '#456818',
        'light-on-secondary': '#FFFFFF',
        'light-secondary-container': '#C2ED8D',
        'light-on-secondary-container': '#1E3700',
        'light-tertiary': '#132628',
        'light-on-tertiary': '#FFFFFF',
        'light-tertiary-container': '#293C3E',
        'light-on-tertiary-container': '#D1E6E9',
        'light-error': '#BA1A1A',
        'light-on-error': '#FFFFFF',
        'light-error-container': '#FFDAD6',
        'light-on-error-container': '#93000A',
        'light-background': '#FBF9F6',
        'light-on-background': '#1B1C1A',
        'light-surface': '#FBF9F6',
        'light-surface-dim': '#DBDAD7',
        'light-surface-bright': '#FBF9F6',
        'light-surface-container-lowest': '#FFFFFF',
        'light-surface-container-low': '#F5F3F0',
        'light-surface-container': '#EFEEEB',
        'light-surface-container-high': '#EAE8E5',
        'light-surface-container-highest': '#E4E2DF',
        'light-on-surface': '#1B1C1A',
        'light-surface-variant': '#F0DFD8',
        'light-on-surface-variant': '#4F453F',
        'light-outline': '#81746F',
        'light-outline-variant': '#D3C3BC',
        'light-inverse-surface': '#30312F',
        'light-inverse-on-surface': '#F2F0ED',
        'light-inverse-primary': '#E1C0AF'
      },
      borderRadius: {
        'sm': '6px',
        'DEFAULT': '12px',
        'md': '12px',
        'lg': '16px',
        'xl': '24px',
        'full': '9999px'
      },
      spacing: {
        'gutter-xs': '4px',
        'gutter-sm': '8px',
        'gutter-md': '16px',
        'gutter-lg': '24px',
        'gutter-xl': '32px',
        'section': '48px',
        'page-margin': '24px'
      },
      fontFamily: {
        'display': ['"Space Grotesk"', 'sans-serif'],
        'headline': ['"Space Grotesk"', 'sans-serif'],
        'body': ['"Instrument Sans"', 'sans-serif'],
        'label': ['"Instrument Sans"', 'sans-serif'],
        'mono': ['"Space Mono"', 'monospace']
      },
      fontSize: {
        'display-lg': ['52px', { lineHeight: '58px', letterSpacing: '-1.5px', fontWeight: '700' }],
        'display-lg-mobile': ['32px', { lineHeight: '38px', letterSpacing: '-0.5px', fontWeight: '700' }],
        'display-md': ['38px', { lineHeight: '44px', letterSpacing: '-1px', fontWeight: '700' }],
        'display-md-mobile': ['28px', { lineHeight: '34px', letterSpacing: '-0.5px', fontWeight: '700' }],
        'headline-lg': ['30px', { lineHeight: '36px', letterSpacing: '-0.5px', fontWeight: '600' }],
        'headline-md': ['24px', { lineHeight: '30px', letterSpacing: '-0.25px', fontWeight: '600' }],
        'headline-sm': ['19px', { lineHeight: '25px', letterSpacing: '0px', fontWeight: '600' }],
        'body-lg': ['18px', { lineHeight: '28px', fontWeight: '400' }],
        'body-md': ['15px', { lineHeight: '22px', fontWeight: '400' }],
        'body-sm': ['13px', { lineHeight: '18px', letterSpacing: '0.1px', fontWeight: '400' }],
        'label-lg': ['14px', { lineHeight: '20px', letterSpacing: '0.1px', fontWeight: '600' }],
        'label-md': ['12px', { lineHeight: '16px', letterSpacing: '0.2px', fontWeight: '600' }],
        'label-sm': ['11px', { lineHeight: '14px', letterSpacing: '0.3px', fontWeight: '600' }],
        'mono-md': ['15px', { lineHeight: '20px', fontWeight: '700' }],
        'mono-sm': ['12px', { lineHeight: '16px', fontWeight: '400' }]
      }
    }
  }
};
