import { useLayoutEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ConfigBanner } from '../components/ConfigBanner';
import { MonthBubbles } from '../components/MonthBubbles';
import { WashiTape } from '../components/ScrapbookDoodles';
import { MONTHS } from '../config/constants';
import { useAuth } from '../contexts/AuthContext';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { MonthCount } from '../types/database';

const EMPTY_COUNTS: MonthCount[] = MONTHS.map((m) => ({ month: m.month, part_count: 0 }));

export function YearSpacePage() {
  const { user, isAdmin, isLoading } = useAuth();
  const scope = JSON.stringify([user?.id, isAdmin, isLoading]);
  return <YearSpaceContents key={scope} isAdmin={isAdmin} authLoading={isLoading} />;
}

function YearSpaceContents({ isAdmin, authLoading }: { isAdmin: boolean; authLoading: boolean }) {
  const { t } = useTranslation();
  const [counts, setCounts] = useState<MonthCount[]>(EMPTY_COUNTS);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useLayoutEffect(() => {
    if (!isSupabaseConfigured || authLoading) return;
    const request = new AbortController();
    const { signal } = request;
    setLoading(true);
    setLoadFailed(false);
    // SECURITY INVOKER RPC: Postgres applies parts RLS strictly!
    void (async () => {
      try {
        const { data, error } = await supabase.rpc('get_month_counts').abortSignal(signal);
        if (signal.aborted) return;
        if (error || !Array.isArray(data)) throw error ?? new Error();
        setCounts(
          data.map((row: { month: number; part_count: number | string }) => ({
            month: Number(row.month),
            part_count: Number(row.part_count) || 0,
          }))
        );
      } catch {
        if (!signal.aborted) setLoadFailed(true);
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    })();
    return () => request.abort();
  }, [attempt, authLoading]);

  const totalVisible = counts.reduce((sum, item) => sum + item.part_count, 0);

  return (
    <div className="mx-auto max-w-6xl px-4 pb-24 pt-4 sm:px-6 sm:pt-6">
      <ConfigBanner />

      <div className="mx-auto max-w-2xl text-center">
        <div className="relative inline-block -rotate-1">
          <WashiTape color="rgba(168, 230, 207, 0.78)" className="mx-auto -mb-2 w-24 rotate-2" />
          <h1 className="relative rounded-sm border border-[#E6DAC8] bg-[#FFFDF8] px-6 py-2.5 font-[var(--font-display)] text-3xl font-bold tracking-tight text-[#2A211B] shadow-[0_12px_26px_-14px_rgba(42,33,27,0.22)] sm:text-4xl">
            {t('yearSpace.title')}
          </h1>
        </div>

        <p className="mt-4 font-hand text-xl font-semibold text-[#64564A] sm:text-2xl">
          {t('yearSpace.subtitle')}
        </p>

        <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
          {isSupabaseConfigured && !loading && !loadFailed && (
            <span className="sticker-pill rounded-full px-3.5 py-1 text-xs font-bold text-[#4A3E34]">
              {t('yearSpace.totalLabel', { count: totalVisible })}
            </span>
          )}
          {isAdmin && (
            <span className="sticker-pill inline-flex items-center gap-1 rounded-full bg-[#FAF0FC] px-3 py-1 text-xs font-bold text-[#7B3587]">
              <ShieldCheck className="h-3.5 w-3.5" />
              {t('yearSpace.adminBadge')}
            </span>
          )}
        </div>
      </div>

      {/* The 12 Organic Gouache Sticker Bubbles */}
      <div className="mt-4 sm:mt-2">
        {loadFailed && (
          <div role="alert" className="mt-4 text-center text-sm text-[#B3332B]">
            <p>{t('common.error')}</p>
            <button type="button" onClick={() => setAttempt((value) => value + 1)} className="mt-2 font-bold underline">
              {t('common.retry')}
            </button>
          </div>
        )}
        <MonthBubbles counts={counts} loading={loading} unavailable={loadFailed} />
      </div>

      {/* Whisper-quiet privacy note */}
      <p className="mx-auto mt-4 max-w-md text-center font-hand text-lg font-semibold text-[#9A8978]">
        {t('yearSpace.privacyHint')}
      </p>
    </div>
  );
}
