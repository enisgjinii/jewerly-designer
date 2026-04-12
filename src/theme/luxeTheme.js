import { createTheme } from '@mantine/core'

export const luxeTheme = createTheme({
  primaryColor: 'gold',
  primaryShade: 5,
  autoContrast: true,
  cursorType: 'pointer',
  defaultRadius: 'xl',
  fontFamily: `'Inter', 'Helvetica Neue', Arial, sans-serif`,
  headings: {
    fontFamily: `'Playfair Display', Georgia, serif`,
    fontWeight: '600',
    sizes: {
      h1: { fontSize: '3.25rem', lineHeight: '1.05' },
      h2: { fontSize: '2.4rem', lineHeight: '1.1' },
      h3: { fontSize: '1.75rem', lineHeight: '1.15' },
      h4: { fontSize: '1.375rem', lineHeight: '1.2' },
      h5: { fontSize: '1.125rem', lineHeight: '1.2' },
      h6: { fontSize: '1rem', lineHeight: '1.2' },
    },
  },
  colors: {
    gold: ['#fbf7ea', '#f5ead0', '#ecd59d', '#e3bf66', '#dcaf3f', '#d4a52f', '#b88720', '#936919', '#765415', '#644611'],
    rose: ['#fff0f2', '#fce1e5', '#f6c2cb', '#ef9fad', '#e77d8f', '#e0647b', '#dd5972', '#c44a61', '#af4156', '#993348'],
    mocha: ['#f7f3ef', '#ebe3dc', '#d5c4b7', '#bea38e', '#ab8770', '#9f755a', '#986b4f', '#845a40', '#764f38', '#67422e'],
    stone: ['#f6fbff', '#e7f4fb', '#cfe6f2', '#b2d7ea', '#99cae1', '#88c1dc', '#7dbbd9', '#6aa4c0', '#5b92ab', '#467b91'],
  },
  defaultGradient: {
    from: 'rose.4',
    to: 'gold.5',
    deg: 135,
  },
  shadows: {
    xs: '0 8px 24px rgba(26, 24, 22, 0.08)',
    sm: '0 12px 32px rgba(26, 24, 22, 0.1)',
    md: '0 18px 48px rgba(26, 24, 22, 0.14)',
    xl: '0 28px 90px rgba(26, 24, 22, 0.18)',
  },
  components: {
    Button: {
      defaultProps: {
        radius: 'xl',
      },
    },
    Paper: {
      defaultProps: {
        radius: 'xl',
        shadow: 'sm',
      },
    },
    Card: {
      defaultProps: {
        radius: 'xl',
        shadow: 'sm',
      },
    },
    ActionIcon: {
      defaultProps: {
        radius: 'xl',
        variant: 'default',
      },
    },
    Drawer: {
      defaultProps: {
        radius: 'xl',
        overlayProps: {
          backgroundOpacity: 0.28,
          blur: 10,
        },
      },
    },
  },
  other: {
    background: '#ddd4ce',
    surface: 'rgba(255, 252, 248, 0.78)',
    border: 'rgba(64, 55, 46, 0.14)',
    muted: '#625b52',
  },
})
