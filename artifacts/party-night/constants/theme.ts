import { tokens } from '@party-night/tokens';

export const C = {
  bg: '#0B0B14',
  surface: '#151524',
  raised: '#1D1D31',
  text: '#F5F5FA',
  muted: tokens.muted,
  faint: '#9895AF',
  border: 'rgba(255,255,255,0.09)',
  borderStrong: 'rgba(255,255,255,0.18)',
  glass: 'rgba(255,255,255,0.055)',
  glassStrong: 'rgba(255,255,255,0.1)',
  violet: tokens.violet,
  pink: tokens.pink,
  amber: tokens.amber,
  cyan: tokens.cyan,
  green: tokens.green,
  red: tokens.red,
  neonCyan: '#3DF2FF',
  neonMagenta: '#FF2BD6',
  imposterInk: '#0A0716',
  ink: '#08080F',
  gradient: tokens.gradient as unknown as [string, string, ...string[]],
  playerColors: tokens.playerColors,
};

export const F = { display: 'Baloo2_700Bold', body: 'Mukta_400Regular' };
export const R = { card: 24, pill: 999, chip: 16 };
