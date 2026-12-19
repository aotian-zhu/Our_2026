import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ConfigBanner } from '../components/ConfigBanner';
import { MonthBubbles } from '../components/MonthBubbles';
import { MONTHS } from '../config/constants';
import { useAuth } from '../contexts/AuthContext';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { MonthCount } from '../types/database';

const EMPTY_COUNTS: MonthCount[] = MONTHS.map((m) => ({ month: m.month, part_count: 0 }));

export function YearSpacePage() {
  const { t } = useTranslation();
  const { user, isAdmin } = useAuth();
  const [counts, setCounts] = useState<MonthCount[]>(EMPTY_COUNTS);
  const [loading, setLoading] = useState(isSupabaseConfigured);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setCounts(EMPTY_COUNTS);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    // SECURITY INVOKER RPC: Postgres applies parts RLS strictly!
    // Public visitors count only Public; anonymous authors also count their own Private;
    // verified site creators count everything.
    void (async () => {
      try {
        const { data, error } = await supabase.rpc('get_month_counts');
        if (cancelled) return;
        if (!error && Array.isArray(data)) {
          setCounts(
            data.map((row: { month: number; part_count: number | string }) => ({
              month: Number(row.month),
              part_count: Number(row.part_count) || 0,
            }))
          );
        } else {
          setCounts(EMPTY_COUNTS);
        }
      } catch {
        if (!cancelled) setCounts(EMPTY_COUNTS);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user?.id, isAdmin]);

  const totalVisible = counts.reduce((sum, item) => sum + item.part_count, 0);

  return (
    <div className="mx-auto max-w-6xl px-4 pb-16 pt-8 sm:px-6 sm:pt-12">
      <ConfigBanner />

      <div className="mx-auto max-w-2xl text-center">
        <p className="font-[var(--font-heading)] text-xs font-extrabold uppercase tracking-[0.2em] text-[#D85A3A]">
          {t('yearSpace.eyebrow')}
        </p>
        <h1 className="mt-2 font-[var(--font-display)] text-4xl font-bold tracking-tight text-[#2B231D] sm:text-5xl">
          {t('yearSpace.title')}
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[#6C5F54] sm:text-base">
          {t('yearSpace.subtitle')}
        </p>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          {isSupabaseConfigured && (
            <span className="rounded-full border border-[#E6DAC8] bg-[#FFFDF9] px-3.5 py-1 text-xs font-semibold text-[#5A4E43]">
              {t('yearSpace.totalLabel', { count: totalVisible })}
            </span>
          )}
          {isAdmin && (
            <span className="inline-flex items-center gap-1 rounded-full border border-[#E7C9EE] bg-[#FAF0FC] px-3 py-1 text-xs font-semibold text-[#7B3587]">
              <ShieldCheck className="h-3.5 w-3.5" />
              {t('yearSpace.adminBadge')}
            </span>
          )}
        </div>
      </div>

      {/* The 12 Organic Month Bubbles */}
      <div className="mt-8 sm:mt-4">
        <MonthBubbles counts={counts} loading={loading} />
      </div>

      {/* Footer note & CTA */}
      <div className="mt-8 flex flex-col items-center gap-4 text-center">
        <Link
          to="/new"
          className="inline-flex items-center gap-2 rounded-full bg-[#FF7A59] px-6 py-3 text-sm font-bold text-white shadow-[0_12px_24px_-12px_rgba(255,122,89,0.7)] transition hover:-translate-y-0.5 hover:bg-[#E85E3D]"
        >
          <Plus className="h-4.5 w-4.5" />
          {t('yearSpace.cta')}
        </Link>
        <p className="max-w-md text-xs text-[#9A8B7E]">{t('yearSpace.privacyHint')}</p>
      </div>
    </div>
  );
}
