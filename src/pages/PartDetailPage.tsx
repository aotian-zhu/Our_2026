import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CalendarDays, Loader2, Pencil, Trash2, UserRound } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { CommentsSection } from '../components/CommentsSection';
import { PhotoCarousel } from '../components/PhotoCarousel';
import { VideoCard } from '../components/VideoCard';
import { VisibilityBadge } from '../components/VisibilityBadge';
import { getMonthMeta } from '../config/constants';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { formatEventDate, formatTimestamp } from '../lib/dates';
import { getErrorMessage } from '../lib/errors';
import { removeStoragePaths } from '../lib/storage';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { MediaRow, PartRow } from '../types/database';

export function PartDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const { user, isAdmin } = useAuth();
  const { showToast } = useToast();

  const [part, setPart] = useState<PartRow | null>(null);
  const [authorName, setAuthorName] = useState<string>('');
  const [media, setMedia] = useState<MediaRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);

  const loadDetail = useCallback(async () => {
    if (!id || !isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const { data: partRow, error } = await supabase
        .from('parts')
        .select('*')
        .eq('id', id)
        .maybeSingle();

      if (error || !partRow) {
        setPart(null);
        setLoading(false);
        return;
      }

      setPart(partRow as PartRow);

      const [profileRes, mediaRes] = await Promise.all([
        supabase
          .from('profiles')
          .select('display_name')
          .eq('id', partRow.author_id)
          .maybeSingle(),
        supabase
          .from('media')
          .select('*')
          .eq('part_id', partRow.id)
          .order('display_order', { ascending: true })
          .order('created_at', { ascending: true }),
      ]);

      setAuthorName(profileRes.data?.display_name ?? t('month.anonymous'));
      setMedia((mediaRes.data ?? []) as MediaRow[]);
    } catch {
      setPart(null);
    } finally {
      setLoading(false);
    }
  }, [id, t]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail, user?.id, isAdmin]);

  const handleDelete = async () => {
    if (!part || !window.confirm(t('part.deleteConfirm'))) return;
    setDeleting(true);
    try {
      // Remove storage objects first while the Part row still authorizes deletion
      await removeStoragePaths(media.flatMap((m) => [m.storage_path, m.thumb_path]));
      const { error } = await supabase.from('parts').delete().eq('id', part.id);
      if (error) throw error;
      showToast(t('part.deleted'), 'success');
      navigate(`/month/${part.month}`, { replace: true });
    } catch (err) {
      showToast(getErrorMessage(err, t('common.error')), 'error');
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[50svh] items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-[#FF7A59]" />
      </div>
    );
  }

  if (!part) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <h1 className="font-[var(--font-display)] text-2xl font-bold text-[#2B231D]">
          {t('part.notFoundTitle')}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#6C5F54]">{t('part.notFoundBody')}</p>
        <Link
          to="/year"
          className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#2B231D] px-6 py-2.5 text-sm font-bold text-white"
        >
          {t('part.goYearSpace')}
        </Link>
      </div>
    );
  }

  const monthMeta = getMonthMeta(part.month);
  const photos = media.filter((m) => m.media_type === 'IMAGE');
  const videos = media.filter((m) => m.media_type === 'VIDEO');
  const canEdit = Boolean(user && (part.author_id === user.id || isAdmin));
  const eventDate = formatEventDate(part.event_date, i18n.language);

  return (
    <article className="mx-auto max-w-3xl px-4 pb-20 pt-6 sm:px-6 sm:pt-10">
      {/* Top nav bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to={`/month/${part.month}`}
          className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-[#6C5F54] transition hover:bg-[#F3EBE0] hover:text-[#2B231D]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {t('part.backToMonth', { month: t(`months.${part.month}`) })}
        </Link>

        {canEdit && (
          <div className="flex items-center gap-2">
            <Link
              to={`/part/${part.id}/edit`}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E4D8C7] bg-[#FFFDF9] px-3.5 py-1.5 text-xs font-bold text-[#3C3128] transition hover:bg-white"
            >
              <Pencil className="h-3.5 w-3.5" />
              {t('part.edit')}
            </Link>
            <button
              type="button"
              disabled={deleting}
              onClick={handleDelete}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#F5CEC9] bg-[#FFF3F1] px-3.5 py-1.5 text-xs font-bold text-[#B3332B] transition hover:bg-[#FFE6E2] disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {t('part.delete')}
            </button>
          </div>
        )}
      </div>

      {/* 1. Title & Header */}
      <header className="mt-6">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to={`/month/${part.month}`}
            className="rounded-full px-3 py-1 font-[var(--font-heading)] text-xs font-extrabold tracking-wider transition hover:opacity-85"
            style={{ background: monthMeta.bg, color: monthMeta.text }}
          >
            {monthMeta.abbr} 2026
          </Link>
          {canEdit && <VisibilityBadge visibility={part.visibility} size="md" />}
        </div>

        <h1 className="mt-4 font-[var(--font-display)] text-3xl font-bold leading-tight tracking-tight text-[#2B231D] sm:text-4xl lg:text-[2.6rem]">
          {part.title}
        </h1>

        {/* 2. Author & Event Date */}
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-[#6C5F54]">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#2B231D]">
            <UserRound className="h-4 w-4 text-[#FF7A59]" />
            {authorName}
          </span>
          {eventDate && (
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays className="h-4 w-4 text-[#8C7B6E]" />
              {eventDate}
            </span>
          )}
          <span className="text-xs text-[#9A8B7E]">
            {t('part.createdAt', { date: formatTimestamp(part.created_at, i18n.language) })}
          </span>
        </div>
      </header>

      {/* 3. Story text description */}
      {part.content.trim() && (
        <section className="mt-8 whitespace-pre-wrap break-words text-[16px] leading-[1.8] text-[#352B23] sm:text-[17px]">
          {part.content}
        </section>
      )}

      {/* 4. Unified Card-Stack Photo Carousel */}
      {photos.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-3 font-[var(--font-heading)] text-sm font-extrabold uppercase tracking-[0.14em] text-[#8C7B6E]">
            {t('part.photos')}
          </h2>
          <PhotoCarousel photos={photos} accentColor={monthMeta.accent} />
        </section>
      )}

      {/* 5. Videos (Independent Lazy Cards) */}
      {videos.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-3 font-[var(--font-heading)] text-sm font-extrabold uppercase tracking-[0.14em] text-[#8C7B6E]">
            {t('part.videos')}
          </h2>
          <div className="space-y-4">
            {videos.map((video) => (
              <VideoCard key={video.id} media={video} />
            ))}
          </div>
        </section>
      )}

      {/* 6. Comments */}
      <CommentsSection partId={part.id} />
    </article>
  );
}
