import { useCallback, useLayoutEffect, useRef, useState } from 'react';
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
import { finishMediaCleanup, getPendingMediaCleanup, queueMediaDelete } from '../lib/storage';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { MediaRow, PartRow } from '../types/database';

export function PartDetailPage() {
  const { id } = useParams<{ id: string }>();
  return <PartDetailContents key={id} id={id} />;
}

function PartDetailContents({ id }: { id?: string }) {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const { user, isAdmin, isLoading, isAnonymous } = useAuth();
  const { showToast } = useToast();
  const userId = user?.id;
  const scope = JSON.stringify([userId, isAdmin]);
  const guestScope = JSON.stringify([undefined, false]);
  const [loadedScope, setLoadedScope] = useState<string | null>(null);
  const lifetimeRef = useRef<AbortController | null>(null);
  const requestRef = useRef<AbortController | null>(null);

  const [part, setPart] = useState<PartRow | null>(null);
  const [authorName, setAuthorName] = useState<string>('');
  const [media, setMedia] = useState<MediaRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);
  const [pendingPartId, setPendingPartId] = useState<string | null>(null);

  const loadDetail = useCallback(async () => {
    if (!lifetimeRef.current || lifetimeRef.current.signal.aborted || isLoading) return;
    requestRef.current?.abort();
    const request = new AbortController();
    requestRef.current = request;
    const { signal } = request;
    if (!id || !isSupabaseConfigured) {
      setLoadedScope(scope);
      setLoading(false);
      return;
    }
    setLoading(true);
    setPendingPartId(null);
    try {
      const { data: partRow, error } = await supabase
        .from('parts')
        .select('*')
        .eq('id', id)
        .abortSignal(signal)
        .maybeSingle();

      if (signal.aborted) return;
      if (error) throw error;
      if (!partRow) {
        const pending = userId && (await getPendingMediaCleanup(id))?.part_deleted;
        if (signal.aborted) return;
        setPart(null);
        if (pending) setPendingPartId(id);
        return;
      }

      const [profileRes, mediaRes] = await Promise.all([
        supabase
          .from('profiles')
          .select('display_name')
          .eq('id', partRow.author_id)
          .abortSignal(signal)
          .maybeSingle(),
        supabase
          .from('media')
          .select('*')
          .eq('part_id', partRow.id)
          .order('display_order', { ascending: true })
          .order('created_at', { ascending: true })
          .abortSignal(signal),
      ]);

      if (signal.aborted) return;
      setPart(partRow as PartRow);
      setAuthorName(profileRes.data?.display_name ?? '');
      setMedia((mediaRes.data ?? []) as MediaRow[]);
    } catch (err) {
      if (!signal.aborted) {
        setPart(null);
        showToast(getErrorMessage(err, i18n.t('common.error')), 'error');
      }
    } finally {
      if (!signal.aborted) {
        setLoadedScope(scope);
        setLoading(false);
      }
    }
  }, [id, i18n, isLoading, scope, userId, showToast]);

  useLayoutEffect(() => {
    const lifetime = new AbortController();
    lifetimeRef.current = lifetime;
    setDeleting(false);
    void loadDetail();
    return () => {
      lifetime.abort();
      requestRef.current?.abort();
    };
  }, [loadDetail]);

  const handleDelete = async () => {
    const signal = lifetimeRef.current?.signal;
    if (!signal || signal.aborted || loadedScope !== scope || !id || deleting || (!part && pendingPartId !== id)) return;
    if (part && !window.confirm(t('part.deleteConfirm'))) return;
    setDeleting(true);
    try {
      if (part) {
        await queueMediaDelete(id);
        if (!signal.aborted) {
          setPendingPartId(id);
          setPart(null);
          setMedia([]);
        }
      }
      await finishMediaCleanup(id);
      if (signal.aborted) return;
      setPendingPartId(null);
      showToast(t('part.deleted'), 'success');
      navigate(part ? `/month/${part.month}` : '/year', { replace: true });
    } catch (err) {
      if (signal.aborted) return;
      showToast(getErrorMessage(err, t('common.error')), 'error');
      if (part) void loadDetail();
    } finally {
      if (!signal.aborted) setDeleting(false);
    }
  };

  // Keep the composer mounted while a guest creates an identity on a public part.
  const publicGuestHandoff = loadedScope === guestScope && isAnonymous &&
    part?.is_published && part.visibility === 'PUBLIC';
  const canEdit = loadedScope === scope && Boolean(user && (part?.author_id === user.id || isAdmin));
  if (isLoading || (!publicGuestHandoff && (loading || loadedScope !== scope))) {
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
        {userId && pendingPartId === id ? (
          <div role="status" className="mt-3 text-sm text-[#B3332B]">
            <p>{t('part.cleanupPending', { defaultValue: 'Part 已删除，附件清理尚未确认。' })}</p>
            <button type="button" disabled={deleting} onClick={handleDelete} className="mt-2 underline disabled:opacity-50">
              {t('part.retryCleanup', { defaultValue: '重试附件清理' })}
            </button>
          </div>
        ) : (
          <p className="mt-2 text-sm leading-relaxed text-[#6C5F54]">{t('part.notFoundBody')}</p>
        )}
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

      {/* 1. Title & Header (taped journal header) */}
      <header className="relative mt-6 rounded-2xl border border-[#E5D7C3] bg-[#FFFDF8] p-6 shadow-[0_16px_34px_-18px_rgba(42,33,27,0.2)] sm:p-8">
        <span
          aria-hidden="true"
          className="washi-tape absolute -top-3 left-8 w-24 -rotate-3"
          style={{ backgroundColor: monthMeta.softBg, borderBottom: '1px solid rgba(0,0,0,0.04)' }}
        />
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to={`/month/${part.month}`}
            className="rounded-full border border-white/80 px-3 py-1 font-[var(--font-heading)] text-xs font-extrabold tracking-wider shadow-xs transition hover:-rotate-2"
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
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-dashed border-[#EAE0D1] pt-3.5 text-sm text-[#6C5F54]">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#2B231D]">
            <UserRound className="h-4 w-4 text-[#FF7A59]" />
            {authorName || t('month.anonymous')}
          </span>
          {eventDate && (
            <span className="inline-flex items-center gap-1.5 font-hand text-lg font-bold text-[#6C5F54]">
              <CalendarDays className="h-4 w-4 text-[#8C7B6E]" />
              {eventDate}
            </span>
          )}
          <span className="text-xs text-[#9A8B7E]">
            {t('part.createdAt', { date: formatTimestamp(part.created_at, i18n.language) })}
          </span>
        </div>
      </header>

      {/* 3. Story text description on warm ruled notebook paper */}
      {part.content.trim() && (
        <section className="notebook-paper mt-7 rounded-2xl border border-[#E7DAC6] px-6 py-7 shadow-[0_12px_28px_-18px_rgba(42,33,27,0.18)] whitespace-pre-wrap break-words text-[16px] leading-[36px] text-[#352B23] sm:px-8 sm:text-[17px]">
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
