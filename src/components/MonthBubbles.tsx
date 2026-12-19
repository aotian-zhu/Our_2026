import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { MONTHS, computeBubbleSize } from '../config/constants';
import type { MonthCount } from '../types/database';

interface MonthBubblesProps {
  counts: MonthCount[];
  loading?: boolean;
}

export function MonthBubbles({ counts, loading }: MonthBubblesProps) {
  const { t } = useTranslation();

  const countMap = new Map<number, number>();
  for (const row of counts) {
    countMap.set(row.month, Number(row.part_count) || 0);
  }

  return (
    <>
      {/* Desktop: Organic floating stage */}
      <div className="relative mx-auto hidden h-[580px] w-full max-w-5xl md:block lg:h-[630px]">
        {/* Decorative tiny ambient dots for joyful atmosphere */}
        <span className="pointer-events-none absolute left-[6%] top-[44%] h-3 w-3 rounded-full bg-[#FFD166]/60" />
        <span className="pointer-events-none absolute left-[48%] top-[8%] h-2.5 w-2.5 rounded-full bg-[#FFB5C8]/70" />
        <span className="pointer-events-none absolute right-[12%] top-[12%] h-4 w-4 rounded-full bg-[#A8E6CF]/60" />
        <span className="pointer-events-none absolute right-[4%] top-[62%] h-3 w-3 rounded-full bg-[#CBB9FF]/60" />
        <span className="pointer-events-none absolute bottom-[12%] left-[12%] h-3.5 w-3.5 rounded-full bg-[#A8D8FF]/60" />
        <span className="pointer-events-none absolute bottom-[8%] left-[52%] h-3 w-3 rounded-full bg-[#FFC3A0]/70" />

        {MONTHS.map((m, idx) => {
          const count = countMap.get(m.month) ?? 0;
          const size = computeBubbleSize(count, 'desktop');

          return (
            <motion.div
              key={m.month}
              initial={{ opacity: 0, scale: 0.72 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{
                delay: idx * 0.04,
                duration: 0.45,
                ease: [0.22, 1, 0.36, 1],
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
                  aria-label={`${t(`months.${m.month}`)} (${m.abbr}) — ${
                    count > 0
                      ? t('yearSpace.memoryCount', { count })
                      : t('yearSpace.emptyMonth')
                  }`}
                  className="bubble-orb group flex h-full w-full flex-col items-center justify-center text-center transition-transform duration-200 hover:scale-105 active:scale-95"
                  style={{
                    background: m.bg,
                    color: m.text,
                  }}
                >
                  <span
                    className="font-[var(--font-heading)] font-extrabold tracking-tight leading-none"
                    style={{ fontSize: Math.max(18, Math.round(size * 0.21)) }}
                  >
                    {m.abbr}
                  </span>
                  <span
                    className="mt-1 rounded-full bg-white/55 px-2 py-0.5 text-[11px] font-bold backdrop-blur-[2px] transition group-hover:bg-white/80"
                    style={{ color: m.text }}
                  >
                    {loading ? '·' : count}
                  </span>
                </Link>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Mobile: Staggered organic flow with generous touch targets */}
      <div className="mx-auto grid max-w-md grid-cols-3 items-center justify-items-center gap-x-2 gap-y-5 px-2 py-4 md:hidden">
        {MONTHS.map((m, idx) => {
          const count = countMap.get(m.month) ?? 0;
          const size = computeBubbleSize(count, 'mobile');
          const offsetY = idx % 3 === 1 ? 14 : idx % 3 === 2 ? -6 : 0;

          return (
            <motion.div
              key={m.month}
              initial={{ opacity: 0, scale: 0.78 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: idx * 0.03, duration: 0.35 }}
              style={{
                transform: `translateY(${offsetY}px)`,
                width: size,
                height: size,
              }}
              className="flex items-center justify-center"
            >
              <Link
                to={`/month/${m.month}`}
                aria-label={`${t(`months.${m.month}`)} (${m.abbr}) — ${
                  count > 0
                    ? t('yearSpace.memoryCount', { count })
                    : t('yearSpace.emptyMonth')
                }`}
                className="bubble-orb flex h-full w-full flex-col items-center justify-center text-center active:scale-95"
                style={{
                  background: m.bg,
                  color: m.text,
                }}
              >
                <span
                  className="font-[var(--font-heading)] font-extrabold tracking-tight leading-none"
                  style={{ fontSize: Math.max(15, Math.round(size * 0.22)) }}
                >
                  {m.abbr}
                </span>
                <span
                  className="mt-1 rounded-full bg-white/55 px-1.5 py-0.5 text-[10px] font-bold"
                  style={{ color: m.text }}
                >
                  {loading ? '·' : count}
                </span>
              </Link>
            </motion.div>
          );
        })}
      </div>
    </>
  );
}
