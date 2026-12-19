import { useCallback, useEffect, useState } from 'react';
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
  const monthMeta = getMonthMeta(parsedMonth);

  const { t } = useTranslation();
  const { user, isAdmin } = useAuth();

  const [parts, setParts] = useState<PartWithMeta[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [loadingMore, setLoadingMore] = useState(false);

  const hydrateParts = useCallback(
    async (rows: PartRow[]): Promise<PartWithMeta[]> => {
      if (rows.length === 0) return [];

      const authorIds = Array.from(new Set(rows.map((r) => r.author_id)));
      const partIds = rows.map((r) => r.id);

      const [profilesRes, mediaRes] = await Promise.all([
        supabase.from('profiles').select('id, display_name').in('id', authorIds),
        supabase
          .from('media')
          .select('*')
          .in('part_id', partIds)
          .order('display_order', { ascending: true }),
      ]);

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
    async (offset: number, append: boolean) => {
      if (!isSupabaseConfigured) {
        setParts([]);
        setTotalCount(0);
        setLoading(false);
        return;
      }

      if (append) setLoadingMore(true);
      else setLoading(true);

      try {
        const { data, count, error } = await supabase
          .from('parts')
          .select('*', { count: 'exact' })
          .eq('month', parsedMonth)
          .order('event_date', { ascending: false, nullsFirst: false })
          .order('created_at', { ascending: false })
          .range(offset, offset + PARTS_PAGE_SIZE - 1);

        if (error) throw error;
        const hydrated = await hydrateParts((data ?? []) as PartRow[]);
        setParts((prev) => (append ? [...prev, ...hydrated] : hydrated));
        setTotalCount(count ?? hydrated.length);
      } catch {
        if (!append) setParts([]);
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [parsedMonth, hydrateParts]
  );

  useEffect(() => {
    void loadPage(0, false);
  }, [loadPage, user?.id, isAdmin]);

  // Batch-resolve only cover thumbnail URLs for visible cards (never full-res!)
  const coverPaths = parts
    .map((p) => p.cover_media?.thumb_path || p.cover_media?.storage_path || '')
    .filter(Boolean);
  const { urlMap: coverUrlMap } = useSignedUrlMap(coverPaths);

  const hasMore = parts.length < totalCount;

  return (
    <div className="mx-auto max-w-6xl px-4 pb-16 pt-6 sm:px-6 sm:pt-10">
      <ConfigBanner />

      {/* Back link */}
      <Link
        to="/year"
        className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-[#6C5F54] transition hover:bg-[#F3EBE0] hover:text-[#2B231D]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        {t('month.backToYear')}
      </Link>

      {/* Month header banner */}
      <section
        className="mt-4 flex flex-col items-start justify-between gap-5 rounded-[32px] border border-white/70 p-6 shadow-[0_18px_38px_-20px_rgba(74,54,36,0.22)] sm:flex-row sm:items-center sm:p-8"
        style={{ background: monthMeta.bg, color: monthMeta.text }}
      >
        <div>
          <div className="flex items-center gap-2.5">
            <span className="font-[var(--font-heading)] text-4xl font-extrabold tracking-tight sm:text-5xl">
              {monthMeta.abbr}
            </span>
            <span className="rounded-full bg-white/55 px-3 py-1 text-xs font-bold backdrop-blur-xs">
              2026
            </span>
          </div>
          <p className="mt-1.5 text-base font-semibold opacity-90 sm:text-lg">
            {t(`months.${parsedMonth}`)}
            {isSupabaseConfigured && (
              <span className="ml-2.5 text-sm opacity-75">
                · {t('month.storyCount', { count: totalCount })}
              </span>
            )}
          </p>
        </div>

        <Link
          to={`/new?month=${parsedMonth}`}
          className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#2B231D] px-6 py-3 text-sm font-bold text-[#FDF8F0] shadow-md transition hover:-translate-y-0.5 hover:bg-[#3F342B] sm:w-auto"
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
                const showBadge = Boolean(
                  isAdmin || (user && part.author_id === user.id)
                );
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

            {hasMore && (
              <div className="mt-10 flex justify-center">
                <button
                  type="button"
                  disabled={loadingMore}
                  onClick={() => loadPage(parts.length, true)}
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
