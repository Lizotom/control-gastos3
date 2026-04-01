import { Platform } from 'react-native';

export const palette = {
  background: '#f4f7fb',
  surface: '#ffffff',
  surfaceMuted: '#eef3fb',
  border: '#d8e1ee',
  borderStrong: '#c3d0e3',
  text: '#10223a',
  textSoft: '#5b6b82',
  textMuted: '#7e8da3',
  primary: '#2457f5',
  primaryDark: '#1d46c7',
  primarySoft: '#e8efff',
  success: '#0f9f6e',
  successSoft: '#e7faf3',
  warning: '#d97706',
  warningSoft: '#fff4e5',
  danger: '#dc2626',
  dangerSoft: '#fdecec',
  info: '#0f4cc9',
  infoSoft: '#e6efff',
  overlay: 'rgba(11, 21, 37, 0.45)',
  white: '#ffffff',
  shadow: '#0b1525',
};

export const spacing = {
  xs: 6,
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
  xxl: 32,
};

export const radius = {
  sm: 12,
  md: 16,
  lg: 22,
  pill: 999,
};

export const typography = {
  hero: 28,
  h1: 24,
  h2: 20,
  h3: 16,
  body: 14,
  small: 12,
};

export const shadow = Platform.select({
  ios: {
    shadowColor: palette.shadow,
    shadowOpacity: 0.08,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
  },
  android: {
    elevation: 3,
  },
  web: {
    boxShadow: '0 14px 32px rgba(11, 21, 37, 0.10)',
  },
  default: {},
});

export const shell = {
  contentMaxWidth: 620,
};
