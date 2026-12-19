import { Link } from 'react-router-dom';
import { Image as ImageIcon, Lock, Video } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { getMonthMeta } from '../config/constants';
import { formatEventDate } from '../lib/dates';
import type { PartWithMeta } from '../types/database';
import { WashiTape, getPartScrapbookStyle } from './ScrapbookDoodles';

interface PartCardProps {
  part: PartWithMeta;
  coverUrl?: string | null;
  showVisibilityBadge?: boolean;
}

/**
 * Polaroid-style memory card pinned with pastel washi tape and a gentle organic tilt.
 */
export function PartCard({ part, coverUrl, showVisibilityBadge = false }: PartCardProps) {
  const { t, i18n } = useTranslation();
  const monthMeta = getMonthMeta(part.month);
  const formattedDate = formatEventDate(part.event_date, i18n.language);
  const isVideoCover = part.cover_media?.media_type === 'VIDEO';
  const snippet = part.content.trim().slice(0, 96);
  const { tiltDeg, tapeColor, tapeRotate } = getPartScrapbookStyle(part.id);

  return (
    <Link
      to={`/part/${part.id}`}
      style={{ transform: `rotate(${tiltDeg}deg)` }}
      className="polaroid soft-card-hover group relative flex h-full flex-col"
    >
      {/* Masking tape pinned at top center */}
      <WashiTape
        color={tapeColor}
        className={`mx-auto -mt-5 mb-2 w-20 ${tapeRotate} transition-transform duration-200 group-hover:scale-105`}
      />

      {/* Photo window */}
      <div
        className="relative aspect-[4/3.5] w-full overflow-hidden rounded-[3px]"
        style={{ background: monthMeta.softBg }}
      >
        {coverUrl ? (
          <img
            src={coverUrl}
            alt={part.title}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]"
          />
        ) : (
          <div
            className="flex h-full w-full flex-col items-center justify-center p-5 text-center"
            style={{ background: monthMeta.bg }}
          >
            <span
              className="font-hand text-base font-bold opacity-75"
              style={{ color: monthMeta.text }}
            >
              {monthMeta.abbr} · 2026
            </span>
            <p
              className="mt-1.5 line-clamp-3 font-[var(--font-display)] text-lg font-bold leading-snug"
              style={{ color: monthMeta.text }}
            >
              {part.title}
            </p>
          </div>
        )}

        {/* Corner stickers */}
        <div className="pointer-events-none absolute left-2.5 right-2.5 top-2.5 flex items-center justify-between gap-2">
          {showVisibilityBadge && part.visibility === 'PRIVATE' ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-white/70 bg-[#5A2464]/85 px-2.5 py-0.5 text-[10px] font-bold text-white backdrop-blur-xs">
              <Lock className="h-2.5 w-2.5" />
              {t('visibility.PRIVATE')}
            </span>
          ) : (
            <span />
          )}

          {part.media_count && part.media_count > 0 ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#2A211B]/70 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur-xs">
              {isVideoCover ? <Video className="h-3 w-3" /> : <ImageIcon className="h-3 w-3" />}
              {part.media_count}
            </span>
          ) : null}
        </div>
      </div>

      {/* Polaroid caption chin */}
      <div className="flex flex-1 flex-col px-1.5 pt-3.5">
        <h3 className="line-clamp-2 font-[var(--font-heading)] text-[17px] font-bold leading-snug text-[#2A211B] transition group-hover:text-[#D95333]">
          {part.title || t('month.untitled')}
        </h3>

        {snippet && (
          <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#6C5E52]">
            {snippet}
            {part.content.trim().length > 96 ? '…' : ''}
          </p>
        )}

        <div className="mt-auto flex items-center justify-between gap-2 border-t border-dashed border-[#EAE0D1] pt-2.5 mt-3 text-xs">
          <span className="truncate font-semibold text-[#52453B]">
            {part.author_name || t('month.anonymous')}
          </span>
          {formattedDate && (
            <span className="shrink-0 font-hand text-[15px] font-bold text-[#8A796B]">
              {formattedDate}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
