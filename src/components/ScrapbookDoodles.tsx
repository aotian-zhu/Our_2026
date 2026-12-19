export const TAPE_COLORS = [
  'rgba(255, 214, 102, 0.72)', // butter yellow
  'rgba(155, 212, 255, 0.72)', // sky blue
  'rgba(255, 179, 201, 0.72)', // blush rose
  'rgba(156, 229, 201, 0.72)', // mint
  'rgba(205, 184, 255, 0.72)', // lavender
  'rgba(255, 190, 148, 0.72)', // peach
];

/** Deterministic pseudo-random index from any string ID so tilt/tape never flickers */
export function hashString(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (h * 31 + str.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

export function getPartScrapbookStyle(id: string) {
  const h = hashString(id);
  const angles = [-2.4, 1.8, -1.2, 2.2, -1.9, 1.1];
  const tapePositions = ['-rotate-6', 'rotate-3', '-rotate-2', 'rotate-6'];
  return {
    tiltDeg: angles[h % angles.length],
    tapeColor: TAPE_COLORS[h % TAPE_COLORS.length],
    tapeRotate: tapePositions[(h >> 3) % tapePositions.length],
  };
}

export function WashiTape({
  color = TAPE_COLORS[0],
  className = '',
}: {
  color?: string;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={`washi-tape pointer-events-none block ${className}`}
      style={{ backgroundColor: color }}
    />
  );
}

export function DoodleSparkle({
  className = 'h-6 w-6 text-[#FF7655]',
}: {
  className?: string;
}) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <path
        d="M16 3C16.8 10.6 21.4 15.2 29 16C21.4 16.8 16.8 21.4 16 29C15.2 21.4 10.6 16.8 3 16C10.6 15.2 15.2 10.6 16 3Z"
        fill="currentColor"
      />
    </svg>
  );
}

export function DoodleUnderline({
  className = 'w-full text-[#FFD166]',
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 220 20"
      fill="none"
      preserveAspectRatio="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M4 13C42 4 86 16 128 8C160 2 190 12 216 6"
        stroke="currentColor"
        strokeWidth="7"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function DoodleSpiral({
  className = 'h-12 w-12 text-[#8C7B6E]',
}: {
  className?: string;
}) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <path
        d="M10 42C14 18 36 10 48 22C58 32 48 48 34 46C22 44 20 30 30 26C36 24 40 30 36 35"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function DoodleArrow({
  className = 'h-10 w-10 text-[#64564A]',
}: {
  className?: string;
}) {
  return (
    <svg viewBox="0 0 60 40" fill="none" className={className} aria-hidden="true">
      <path
        d="M4 10C18 8 34 15 48 28M48 28L36 29M48 28L47 16"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
