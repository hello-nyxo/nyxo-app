// Values for props that take a color or font rather than a className
// (SVG, gradients, native controls, navigation). Mirrors src/global.css.
import type { Stage } from '@/health/night';

export const color = {
  night: '#0A0A0B',
  surface: '#161618',
  raised: '#242427',
  line: 'rgba(255,255,255,0.08)',
  ink: '#F5F5F7',
  ink2: 'rgba(245,245,247,0.62)',
  ink3: 'rgba(245,245,247,0.38)',
  /** Filled accents (primary buttons, earned badges); put `onBrand` on them. */
  brand: '#F5F5F7',
  onBrand: '#0A0A0B',
  /** Accent text and icons. */
  brandLight: '#FFFFFF',
  /** Bedtime, and wake-up. */
  mint: '#FFFFFF',
  wake: '#8E8E93',
} as const;

/** Lightest for the deepest sleep, so the restorative part of the night stands out. */
export const stageColor: Record<Stage, string> = {
  awake: '#5A5A5F',
  rem: '#C7C7CC',
  core: '#8E8E93',
  deep: '#FFFFFF',
  asleep: '#8E8E93',
  inBed: '#3A3A3D',
};

export const periodColor = { morning: '#FFFFFF', afternoon: '#C7C7CC', evening: '#8E8E93' } as const;

export const font = {
  ui: 'PlusJakartaSans-Medium',
  strong: 'PlusJakartaSans-SemiBold',
  title: 'PlusJakartaSans-Bold',
  display: 'PlusJakartaSans-ExtraBold',
} as const;
