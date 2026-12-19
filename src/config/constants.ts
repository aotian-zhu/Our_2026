export interface MonthMeta {
  month: number;
  abbr: string;
  key: string;
  bg: string;
  accent: string;
  text: string;
  softBg: string;
  /** Desktop organic positions (percentage within the bubble stage) */
  desktop: { x: number; y: number };
  floatClass: 'animate-float-a' | 'animate-float-b' | 'animate-float-c';
  floatDelay: string;
}

export const YEAR = 2026;

export const MONTHS: MonthMeta[] = [
  {
    month: 1, abbr: 'JAN', key: 'jan',
    bg: 'radial-gradient(circle at 30% 25%, #D6ECFF 0%, #99CCFF 68%, #7BB8F5 100%)',
    accent: '#4C98E0', text: '#1F4970', softBg: '#EAF4FF',
    desktop: { x: 11, y: 24 }, floatClass: 'animate-float-a', floatDelay: '0s',
  },
  {
    month: 2, abbr: 'FEB', key: 'feb',
    bg: 'radial-gradient(circle at 30% 25%, #FFDCE6 0%, #FFADC5 68%, #F58DAA 100%)',
    accent: '#E05D84', text: '#6E253D', softBg: '#FFF0F4',
    desktop: { x: 26, y: 17 }, floatClass: 'animate-float-b', floatDelay: '0.6s',
  },
  {
    month: 3, abbr: 'MAR', key: 'mar',
    bg: 'radial-gradient(circle at 30% 25%, #D6F7EA 0%, #95E0C5 68%, #72CCA9 100%)',
    accent: '#309B76', text: '#1B5542', softBg: '#ECFAF4',
    desktop: { x: 43, y: 25 }, floatClass: 'animate-float-c', floatDelay: '1.1s',
  },
  {
    month: 4, abbr: 'APR', key: 'apr',
    bg: 'radial-gradient(circle at 30% 25%, #FFF4C2 0%, #FFE07A 68%, #F5CB54 100%)',
    accent: '#CFA01E', text: '#634A0A', softBg: '#FFF9E0',
    desktop: { x: 60, y: 18 }, floatClass: 'animate-float-a', floatDelay: '1.8s',
  },
  {
    month: 5, abbr: 'MAY', key: 'may',
    bg: 'radial-gradient(circle at 30% 25%, #FFE4D1 0%, #FFB88C 68%, #F59A67 100%)',
    accent: '#DA723A', text: '#6B3314', softBg: '#FFF2EA',
    desktop: { x: 77, y: 23 }, floatClass: 'animate-float-b', floatDelay: '0.3s',
  },
  {
    month: 6, abbr: 'JUN', key: 'jun',
    bg: 'radial-gradient(circle at 30% 25%, #EAE2FF 0%, #C5B0FF 68%, #A88DF5 100%)',
    accent: '#7D5CE0', text: '#3B2675', softBg: '#F4F0FF',
    desktop: { x: 90, y: 38 }, floatClass: 'animate-float-c', floatDelay: '2.2s',
  },
  {
    month: 7, abbr: 'JUL', key: 'jul',
    bg: 'radial-gradient(circle at 30% 25%, #FFD7D2 0%, #FF9B91 68%, #F2796D 100%)',
    accent: '#D85146', text: '#6B1F1A', softBg: '#FFF0EE',
    desktop: { x: 18, y: 58 }, floatClass: 'animate-float-b', floatDelay: '1.4s',
  },
  {
    month: 8, abbr: 'AUG', key: 'aug',
    bg: 'radial-gradient(circle at 30% 25%, #D3F5F8 0%, #8CE0E8 68%, #63CCD6 100%)',
    accent: '#2B9CA6', text: '#144E54', softBg: '#EBF9FB',
    desktop: { x: 35, y: 52 }, floatClass: 'animate-float-a', floatDelay: '0.9s',
  },
  {
    month: 9, abbr: 'SEP', key: 'sep',
    bg: 'radial-gradient(circle at 30% 25%, #FFECCF 0%, #FFCA80 68%, #F5AF54 100%)',
    accent: '#D1821F', text: '#633B0A', softBg: '#FFF5E6',
    desktop: { x: 52, y: 61 }, floatClass: 'animate-float-c', floatDelay: '1.6s',
  },
  {
    month: 10, abbr: 'OCT', key: 'oct',
    bg: 'radial-gradient(circle at 30% 25%, #FAD9CB 0%, #F0A180 68%, #E3815B 100%)',
    accent: '#C45831', text: '#5E2712', softBg: '#FDF1EB',
    desktop: { x: 69, y: 53 }, floatClass: 'animate-float-a', floatDelay: '2.5s',
  },
  {
    month: 11, abbr: 'NOV', key: 'nov',
    bg: 'radial-gradient(circle at 30% 25%, #DCECE2 0%, #A9CEB8 68%, #85B599 100%)',
    accent: '#4F8968', text: '#234231', softBg: '#EFF6F2',
    desktop: { x: 28, y: 82 }, floatClass: 'animate-float-c', floatDelay: '0.4s',
  },
  {
    month: 12, abbr: 'DEC', key: 'dec',
    bg: 'radial-gradient(circle at 30% 25%, #F6DDF8 0%, #E1A9E6 68%, #CF86D6 100%)',
    accent: '#A44FAE', text: '#4E2054', softBg: '#FBF0FC',
    desktop: { x: 76, y: 80 }, floatClass: 'animate-float-b', floatDelay: '1.9s',
  },
];

export const getMonthMeta = (month: number): MonthMeta =>
  MONTHS.find((m) => m.month === month) ?? MONTHS[0];

/** Storage & Upload Limits */
export const STORAGE_BUCKET = 'memories';
export const MAX_VIDEO_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB default
export const MAX_IMAGE_INPUT_BYTES = 25 * 1024 * 1024; // 25 MB pre-compression safety cap
export const MAX_PHOTOS_PER_BATCH = 20;
export const DISPLAY_IMAGE_MAX_DIM = 1920;
export const THUMB_IMAGE_MAX_DIM = 640;
export const PARTS_PAGE_SIZE = 12;
export const SIGNED_URL_TTL_SECONDS = 10 * 60; // 10 minutes

export const ACCEPTED_IMAGE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/heic',
  'image/heif',
];
export const ACCEPTED_VIDEO_TYPES = [
  'video/mp4',
  'video/webm',
  'video/quicktime',
];

/**
 * Nonlinear (sqrt + log blend) bubble diameter calculation.
 * Guarantees minimum touch-friendly size for empty months and caps max size
 * so one busy month never crowds out the rest of 2026.
 */
export function computeBubbleSize(count: number, variant: 'desktop' | 'mobile'): number {
  const min = variant === 'desktop' ? 92 : 76;
  const max = variant === 'desktop' ? 168 : 118;
  if (count <= 0) return min;
  const growth = Math.min(1, Math.log1p(count * 0.8) / Math.log1p(24));
  return Math.round(min + (max - min) * Math.pow(growth, 0.82));
}
