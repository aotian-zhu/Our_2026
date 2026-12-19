import { Link } from 'react-router-dom';
import { CalendarDays, Image as ImageIcon, Lock, Video } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { getMonthMeta } from '../config/constants';
import { formatEventDate } from '../lib/dates';
import type { PartWithMeta } from '../types/database';

interface PartCardProps {
  part: PartWithMeta;
  coverUrl?: string | null;
  showVisibilityBadge?: boolean;
}

export function PartCard({ part, coverUrl, showVisibilityBadge = false }: PartCardProps) {
  const { t, i18n } = useTranslation();
  const monthMeta = getMonthMeta(part.month);
  const formattedDate = formatEventDate(part.event_date, i18n.language);
  const isVideoCover = part.cover_media?.media_type === 'VIDEO';
  const snippet = part.content.trim().slice(0, 110);

  return (
    <Link
      to={`/part/${part.id}`}
      className="soft-card soft-card-hover group flex h-full flex-col overflow-hidden rounded-3xl"
    >
      {/* Cover media or playful typographic header */}
      <div
        className="relative aspect-[4/3] w-full overflow-hidden"
        style={{ background: monthMeta.softBg }}
      >
        {coverUrl ? (
          <img
            src={coverUrl}
            alt={part.title}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
          />
        ) : (
          <div
            className="flex h-full w-full flex-col items-center justify-center p-6 text-center"
            style={{ background: monthMeta.bg }}
          >
            <span
              className="font-[var(--font-heading)] text-xs font-extrabold uppercase tracking-widest opacity-70"
              style={{ color: monthMeta.text }}
            >
              {monthMeta.abbr} 2026
            </span>
            <p
              className="mt-2 line-clamp-2 font-[var(--font-display)] text-lg font-bold leading-snug"
              style={{ color: monthMeta.text }}
            >
              {part.title}
            </p>
          </div>
        )}

        {/* Top pills */}
        <div className="pointer-events-none absolute left-3 right-3 top-3 flex items-center justify-between gap-2">
          {showVisibilityBadge && part.visibility === 'PRIVATE' ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#2B231D]/75 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-sm">
              <Lock className="h-3 w-3" />
              {t('visibility.PRIVATE')}
            </span>
          ) : (
            <span />
          )}

          {part.media_count && part.media_count > 0 ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#2B231D]/65 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-sm">
              {isVideoCover ? (
                <Video className="h-3 w-3" />
              ) : (
                <ImageIcon className="h-3 w-3" />
              )}
              {part.media_count}
            </span>
          ) : null}
        </div>
      </div>

      {/* Text body */}
      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <h3 className="line-clamp-2 font-[var(--font-heading)] text-lg font-bold leading-snug text-[#2B231D] transition group-hover:text-[#D85A3A]">
          {part.title || t('month.untitled')}
        </h3>

        {snippet && (
          <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-[#6C5F54]">
            {snippet}
            {part.content.trim().length > 110 ? '…' : ''}
          </p>
        )}

        <div className="mt-auto flex items-center justify-between gap-2 pt-4 text-xs font-medium text-[#8C7B6E]">
          <span className="truncate font-semibold text-[#5A4E43]">
            {part.author_name || t('month.anonymous')}
          </span>
          {formattedDate && (
            <span className="inline-flex shrink-0 items-center gap-1">
              <CalendarDays className="h-3.5 w-3.5" />
              {formattedDate}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
