import type { MoodId } from '../types/music';

export const MOODS: Array<{ id: MoodId; label: string; color: string }> = [
  { id: 'all', label: 'All', color: '#fa2d48' },
  { id: 'workout', label: 'Workout', color: '#f97316' },
  { id: 'energize', label: 'Energize', color: '#eab308' },
  { id: 'feel_good', label: 'Feel good', color: '#10b981' },
  { id: 'relax', label: 'Relax', color: '#38bdf8' },
  { id: 'autoplay', label: 'Autoplay', color: '#a855f7' },
];

export const ACCENT_SWATCHES = [
  { name: 'Usic Red', value: '#fa2d48' },
  { name: 'Sunset', value: '#f97316' },
  { name: 'Emerald', value: '#10b981' },
  { name: 'Sky', value: '#38bdf8' },
  { name: 'Cobalt', value: '#3b82f6' },
  { name: 'Violet', value: '#a855f7' },
  { name: 'Rose', value: '#ec4899' },
  { name: 'Amber', value: '#eab308' },
];
