import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Loader2, Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ConfigBanner } from '../components/ConfigBanner';
import { PartCard } from '../components/PartCard';
import { PARTS_PAGE_SIZE, getMonthMeta } from '../config/constants';
import { useAuth } from '../contexts/AuthContext';
import { useSignedUrlMap } from '../hooks/useSignedUrl';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { MediaRow, PartRow, PartWithMeta } from '../types/database';

export function MonthPage() {
  const { month: monthParam } = useParams();
  const parsedMonth = Math.min(12, Math.max(1, Number(monthParam) || 1));
  const { user, isAdmin, isLoading } = useAuth();
  const scope = JSON.stringify([parsedMonth, user?.id, isAdmin, isLoading]);
  return (
    <MonthContents
      key={scope}
      parsedMonth={parsedMonth}
      userId={user?.id}
      isAdmin={isAdmin}
      authLoading={isLoading}
    />
  );
}

function MonthContents({ parsedMonth, userId, isAdmin, authLoading }: {
  parsedMonth: number;
  userId?: string;
  isAdmin: boolean;
  authLoading: boolean;
}) {
  const { t } = useTranslation();
  const monthMeta = getMonthMeta(parsedMonth);
  const [parts, setParts] = useState<PartWithMeta[]>([]);
  const [totalCount, setTotalCount] = useState<number | null>(null);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [loadingMore, setLoadingMore] = useState(false);
  const [failedOffset, setFailedOffset] = useState<number | null>(null);
  const requestRef = useRef<AbortController | null>(null);
  const nextOffset = useRef(0);

  const hydrateParts = useCallback(
    async (rows: PartRow[], signal: AbortSignal): Promise<PartWithMeta[]> => {
      if (rows.length === 0) return [];

      const authorIds = Array.from(new Set(rows.map((r) => r.author_id)));
      const partIds = rows.map((r) => r.id);

      const [profilesRes, mediaRes] = await Promise.all([
        supabase.from('profiles').select('id, display_name').in('id', authorIds).abortSignal(signal),
        supabase
          .from('media')
          .select('*')
          .in('part_id', partIds)
          .order('display_order', { ascending: true })
          .abortSignal(signal),
      ]);
      if (profilesRes.error) throw profilesRes.error;
      if (mediaRes.error) throw mediaRes.error;

      const nameMap = new Map<string, string>();
      for (const p of profilesRes.data ?? []) {
        nameMap.set(p.id, p.display_name);
      }

      const mediaByPart = new Map<string, MediaRow[]>();
      for (const m of (mediaRes.data ?? []) as MediaRow[]) {
        const list = mediaByPart.get(m.part_id) ?? [];
        list.push(m);
        mediaByPart.set(m.part_id, list);
      }

      return rows.map((r) => {
        const list = mediaByPart.get(r.id) ?? [];
        const cover =
          list.find((m) => m.id === r.cover_media_id) ??
          list.find((m) => m.media_type === 'IMAGE') ??
          list[0] ??
          null;
        return {
          ...r,
          author_name: nameMap.get(r.author_id) ?? t('month.anonymous'),
          cover_media: cover,
          media_count: list.length,
        };
      });
    },
    [t]
  );

  const loadPage = useCallback(
    async (offset: number) => {
      if (requestRef.current || offset !== nextOffset.current) return;
      const request = new AbortController();
      requestRef.current = request;
      const { signal } = request;
      const append = offset > 0;
      setFailedOffset(null);
      if (append) setLoadingMore(true);
      else setLoading(true);

      try {
        const { data, count, error } = await supabase
          .from('parts')
          .select('*', { count: 'exact' })
          .eq('month', parsedMonth)
          .eq('is_published', true)
          .order('event_date', { ascending: false, nullsFirst: false })
          .order('created_at', { ascending: false })
          .order('id', { ascending: false })
          .range(offset, offset + PARTS_PAGE_SIZE - 1)
          .abortSignal(signal);

        if (signal.aborted) return;
        if (error) throw error;
        const hydrated = await hydrateParts((data ?? []) as PartRow[], signal);
        if (signal.aborted) return;
        nextOffset.current = offset + hydrated.length;
        setParts((prev) => (append ? [...prev, ...hydrated] : hydrated));
        setTotalCount(hydrated.length === 0 && append ? offset : count ?? nextOffset.current);
      } catch {
        if (!signal.aborted) setFailedOffset(offset);
      } finally {
        if (!signal.aborted) {
          requestRef.current = null;
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [parsedMonth, hydrateParts]
  );

  useLayoutEffect(() => {
    if (!isSupabaseConfigured || authLoading) return;
    nextOffset.current = 0;
    setLoadingMore(false);
    void loadPage(0);
    return () => {
      requestRef.current?.abort();
      requestRef.current = null;
    };
  }, [authLoading, loadPage]);

  // Batch-resolve only cover thumbnail URLs for visible cards (never full-res!)
  const coverPaths = parts
    .map((p) => p.cover_media?.thumb_path || p.cover_media?.storage_path || '')
    .filter(Boolean);
  const { urlMap: coverUrlMap } = useSignedUrlMap(coverPaths);

  const hasMore = totalCount !== null && parts.length < totalCount;
  const retry = (offset: number) => (
    <div role="alert" className="py-5 text-center text-sm text-[#B3332B]">
      <p>{t('common.error')}</p>
      <button type="button" onClick={() => void loadPage(offset)} className="mt-2 font-bold underline">
        {t('common.retry')}
      </button>
    </div>
  );

  return (
    <div className="mx-auto max-w-6xl px-4 pb-16 pt-6 sm:px-6 sm:pt-10">
      <ConfigBanner />

      {/* Back link */}
      <Link
        to="/year"
        className="sticker-pill inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold text-[#5A4E43] transition hover:-rotate-1 hover:text-[#2B231D]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        {t('month.backToYear')}
      </Link>

      {/* Month chapter label styled like a taped journal header */}
      <section
        className="relative mt-5 flex flex-col items-start justify-between gap-5 rounded-2xl border-[3px] border-[#FFFDF8] p-6 shadow-[0_18px_38px_-20px_rgba(64,45,28,0.28)] -rotate-[0.6deg] sm:flex-row sm:items-center sm:p-8"
        style={{ background: monthMeta.bg, color: monthMeta.text }}
      >
        <span
          aria-hidden="true"
          className="washi-tape absolute -top-3 left-10 w-24 -rotate-3"
          style={{ backgroundColor: 'rgba(255, 253, 248, 0.72)' }}
        />
        <span
          aria-hidden="true"
          className="washi-tape absolute -top-3 right-10 hidden w-20 rotate-6 sm:block"
          style={{ backgroundColor: 'rgba(255, 253, 248, 0.65)' }}
        />
        <div>
          <div className="flex items-baseline gap-2.5">
            <span className="font-[var(--font-heading)] text-4xl font-extrabold tracking-tight sm:text-5xl">
              {monthMeta.abbr}
            </span>
            <span className="font-hand text-2xl font-bold opacity-75">
              2026
            </span>
          </div>
          <p className="mt-1 text-base font-bold opacity-90 sm:text-lg">
            {t(`months.${parsedMonth}`)}
            {totalCount !== null && !loading && failedOffset !== 0 && (
              <span className="ml-2.5 font-hand text-xl font-bold opacity-80">
                · {t('month.storyCount', { count: totalCount })}
              </span>
            )}
          </p>
        </div>

        <Link
          to={`/new?month=${parsedMonth}`}
          className="stamp-btn inline-flex w-full items-center justify-center gap-2 rounded-full border-2 border-[#FFFDF8] bg-[#2A211B] px-6 py-3 text-sm font-bold text-[#FDF8F0] sm:w-auto"
        >
          <Plus className="h-4 w-4" />
          <span>{t('month.leaveMemory')}</span>
        </Link>
      </section>

      {/* Content grid */}
      <section className="mt-8">
        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-7 w-7 animate-spin text-[#D85A3A]" />
          </div>
        ) : failedOffset === 0 ? (
          retry(0)
        ) : parts.length === 0 ? (
          <div className="mx-auto max-w-md rounded-3xl border border-dashed border-[#DCCFBE] bg-[#FFFDF9]/80 px-6 py-14 text-center">
            <span
              className="mx-auto flex h-14 w-14 items-center justify-center rounded-full font-[var(--font-heading)] text-sm font-extrabold"
              style={{ background: monthMeta.bg, color: monthMeta.text }}
            >
              {monthMeta.abbr}
            </span>
            <h2 className="mt-4 font-[var(--font-heading)] text-xl font-bold text-[#2B231D]">
              {t('month.emptyTitle')}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#6C5F54]">
              {t('month.emptyBody', { month: t(`months.${parsedMonth}`) })}
            </p>
            <Link
              to={`/new?month=${parsedMonth}`}
              className="mt-6 inline-flex items-center gap-1.5 rounded-full bg-[#FF7A59] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#E85E3D]"
            >
              <Plus className="h-4 w-4" />
              {t('month.leaveMemory')}
            </Link>
          </div>
        ) : (
          <>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {parts.map((part) => {
                const coverPath =
                  part.cover_media?.thumb_path || part.cover_media?.storage_path || '';
                const showBadge = isAdmin || part.author_id === userId;
                return (
                  <PartCard
                    key={part.id}
                    part={part}
                    coverUrl={coverPath ? coverUrlMap.get(coverPath) : null}
                    showVisibilityBadge={showBadge}
                  />
                );
              })}
            </div>

            {failedOffset !== null ? retry(failedOffset) : hasMore && (
              <div className="mt-10 flex justify-center">
                <button
                  type="button"
                  disabled={loadingMore}
                  onClick={() => void loadPage(parts.length)}
                  className="inline-flex items-center gap-2 rounded-full border border-[#DFD2C0] bg-[#FFFDF9] px-6 py-2.5 text-sm font-bold text-[#2B231D] shadow-xs transition hover:bg-white disabled:opacity-60"
                >
                  {loadingMore && <Loader2 className="h-4 w-4 animate-spin" />}
                  {loadingMore ? t('month.loadingMore') : t('month.loadMore')}
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
