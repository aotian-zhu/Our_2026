import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { MONTHS, computeBubbleSize } from '../config/constants';
import type { MonthCount } from '../types/database';

interface MonthBubblesProps {
  counts: MonthCount[];
  loading?: boolean;
  unavailable?: boolean;
}

export function MonthBubbles({ counts, loading, unavailable }: MonthBubblesProps) {
  const { t } = useTranslation();
  const countUnknown = loading || unavailable;
  const monthLabel = (month: number, abbr: string, count: number) => {
    const name = `${t(`months.${month}`)} (${abbr})`;
    if (countUnknown) return name;
    return `${name} — ${count > 0 ? t('yearSpace.memoryCount', { count }) : t('yearSpace.emptyMonth')}`;
  };

  const countMap = new Map<number, number>();
  for (const row of counts) {
    countMap.set(row.month, Number(row.part_count) || 0);
  }

  return (
    <>
      {/* Desktop: Organic floating sticker-bubble stage */}
      <div className="relative mx-auto hidden h-[600px] w-full max-w-5xl md:block lg:h-[640px]">
        {/* Whisper-quiet giant watermark 2026 */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 select-none font-[var(--font-display)] text-[14rem] font-bold tracking-tighter text-[#2A211B]/[0.035] lg:text-[18rem]"
        >
          2026
        </span>

        {/* Hand-drawn curving dotted guide meandering loosely across the year */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1000 600"
          fill="none"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-35"
        >
          <path
            d="M110 140 C220 70, 320 200, 430 150 C540 100, 680 120, 790 145 C920 175, 920 310, 750 325 C580 340, 420 290, 260 350 C140 395, 190 500, 340 495 C490 490, 620 450, 760 480"
            stroke="#9E8B78"
            strokeWidth="2.5"
            strokeDasharray="6 10"
            strokeLinecap="round"
          />
        </svg>

        {/* Tiny floating confetti accents */}
        <span className="pointer-events-none absolute left-[6%] top-[44%] h-3.5 w-3.5 rounded-full bg-[#FFD166]/70 ring-2 ring-white/70" />
        <span className="pointer-events-none absolute left-[48%] top-[8%] h-3 w-3 rounded-full bg-[#FFB5C8]/80 ring-2 ring-white/70" />
        <span className="pointer-events-none absolute right-[12%] top-[12%] h-4 w-4 rounded-full bg-[#A8E6CF]/75 ring-2 ring-white/70" />
        <span className="pointer-events-none absolute right-[4%] top-[62%] h-3.5 w-3.5 rounded-full bg-[#CBB9FF]/75 ring-2 ring-white/70" />
        <span className="pointer-events-none absolute bottom-[12%] left-[12%] h-4 w-4 rounded-full bg-[#A8D8FF]/75 ring-2 ring-white/70" />
        <span className="pointer-events-none absolute bottom-[8%] left-[52%] h-3 w-3 rounded-full bg-[#FFC3A0]/80 ring-2 ring-white/70" />

        {MONTHS.map((m, idx) => {
          const count = countMap.get(m.month) ?? 0;
          const size = computeBubbleSize(count, 'desktop');

          return (
            <motion.div
              key={m.month}
              initial={{ opacity: 0, scale: 0.65 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{
                delay: idx * 0.04,
                type: 'spring',
                stiffness: 240,
                damping: 19,
              }}
              style={{
                position: 'absolute',
                left: `${m.desktop.x}%`,
                top: `${m.desktop.y}%`,
                width: size,
                height: size,
                marginLeft: -size / 2,
                marginTop: -size / 2,
              }}
            >
              <div
                className={`h-full w-full ${m.floatClass}`}
                style={{ animationDelay: m.floatDelay }}
              >
                <Link
                  to={`/month/${m.month}`}
                  aria-label={monthLabel(m.month, m.abbr, count)}
                  className="bubble-orb group flex h-full w-full flex-col items-center justify-center text-center transition-transform duration-200 hover:scale-108 active:scale-95"
                  style={{
                    background: m.bg,
                    color: m.text,
                  }}
                >
                  <span className="font-hand text-xs font-bold leading-none opacity-65 sm:text-sm">
                    {String(m.month).padStart(2, '0')}
                  </span>
                  <span
                    className="font-[var(--font-heading)] font-extrabold tracking-tight leading-none"
                    style={{ fontSize: Math.max(18, Math.round(size * 0.21)) }}
                  >
                    {m.abbr}
                  </span>
                  <span
                    className="mt-1 rounded-full bg-white/65 px-2 py-0.5 text-[11px] font-bold backdrop-blur-[2px] transition group-hover:bg-white/90"
                    style={{ color: m.text }}
                  >
                    {countUnknown ? '·' : count}
                  </span>
                </Link>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Mobile: Staggered organic cluster with generous touch targets */}
      <div className="mx-auto grid max-w-md grid-cols-3 items-center justify-items-center gap-x-2 gap-y-6 px-2 py-4 md:hidden">
        {MONTHS.map((m, idx) => {
          const count = countMap.get(m.month) ?? 0;
          const size = computeBubbleSize(count, 'mobile');
          const offsetY = idx % 3 === 1 ? 16 : idx % 3 === 2 ? -6 : 0;

          return (
            <motion.div
              key={m.month}
              initial={{ opacity: 0, scale: 0.72 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: idx * 0.03, type: 'spring', stiffness: 240, damping: 20 }}
              style={{
                transform: `translateY(${offsetY}px)`,
                width: size,
                height: size,
              }}
              className="flex items-center justify-center"
            >
              <Link
                to={`/month/${m.month}`}
                aria-label={monthLabel(m.month, m.abbr, count)}
                className="bubble-orb flex h-full w-full flex-col items-center justify-center text-center active:scale-95"
                style={{
                  background: m.bg,
                  color: m.text,
                }}
              >
                <span className="font-hand text-[11px] font-bold leading-none opacity-65">
                  {String(m.month).padStart(2, '0')}
                </span>
                <span
                  className="font-[var(--font-heading)] font-extrabold tracking-tight leading-none"
                  style={{ fontSize: Math.max(15, Math.round(size * 0.21)) }}
                >
                  {m.abbr}
                </span>
                <span
                  className="mt-1 rounded-full bg-white/65 px-1.5 py-0.5 text-[10px] font-bold"
                  style={{ color: m.text }}
                >
                  {countUnknown ? '·' : count}
                </span>
              </Link>
            </motion.div>
          );
        })}
      </div>
    </>
  );
}
