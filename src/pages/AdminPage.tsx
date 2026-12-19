import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Check, Copy, ExternalLink, Loader2, LogOut, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ConfigBanner } from '../components/ConfigBanner';
import { VisibilityBadge } from '../components/VisibilityBadge';
import { getMonthMeta } from '../config/constants';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { formatTimestamp } from '../lib/dates';
import { getErrorMessage } from '../lib/errors';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { PartWithMeta, Visibility } from '../types/database';

type Filter = 'ALL' | Visibility;

export function AdminPage() {
  const { t, i18n } = useTranslation();
  const { user, isAnonymous, isAdmin, isLoading, refreshAdminAndProfile, signOut } = useAuth();
  const { showToast } = useToast();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const [parts, setParts] = useState<PartWithMeta[]>([]);
  const [loadingParts, setLoadingParts] = useState(false);
  const [filter, setFilter] = useState<Filter>('ALL');

  const isEmailSession = Boolean(user && !isAnonymous);

  const loadAllParts = useCallback(async () => {
    if (!isAdmin || !isSupabaseConfigured) return;
    setLoadingParts(true);
    try {
      const { data: rows, error } = await supabase
        .from('parts')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(200);
      if (error || !rows) return;

      const authorIds = Array.from(new Set(rows.map((r) => r.author_id)));
      const nameMap = new Map<string, string>();
      if (authorIds.length > 0) {
        const { data: profiles } = await supabase
          .from('profiles')
          .select('id, display_name')
          .in('id', authorIds);
        for (const p of profiles ?? []) {
          nameMap.set(p.id, p.display_name);
        }
      }

      setParts(
        rows.map((r) => ({
          ...r,
          author_name: nameMap.get(r.author_id) ?? t('month.anonymous'),
        })) as PartWithMeta[]
      );
    } finally {
      setLoadingParts(false);
    }
  }, [isAdmin, t]);

  useEffect(() => {
    void loadAllParts();
  }, [loadAllParts]);

  const handleSignIn = async (e: FormEvent) => {
    e.preventDefault();
    if (!isSupabaseConfigured) return;
    setSigningIn(true);
    setAuthError(null);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) throw error;
      setPassword('');
      await refreshAdminAndProfile();
    } catch (err) {
      setAuthError(getErrorMessage(err, t('admin.invalidCreds')));
    } finally {
      setSigningIn(false);
    }
  };

  const handleCopyUuid = async () => {
    if (!user?.id) return;
    try {
      await navigator.clipboard.writeText(user.id);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      showToast(user.id, 'info');
    }
  };

  const publicCount = parts.filter((p) => p.visibility === 'PUBLIC').length;
  const privateCount = parts.filter((p) => p.visibility === 'PRIVATE').length;
  const visibleParts =
    filter === 'ALL' ? parts : parts.filter((p) => p.visibility === filter);

  if (isLoading) {
    return (
      <div className="flex min-h-[50svh] items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-[#FF7A59]" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 pb-20 pt-8 sm:px-6 sm:pt-12">
      <ConfigBanner />

      <div className="text-center">
        <p className="font-[var(--font-heading)] text-xs font-extrabold uppercase tracking-[0.2em] text-[#7B3587]">
          {t('admin.eyebrow')}
        </p>
        <h1 className="mt-2 font-[var(--font-display)] text-3xl font-bold text-[#2B231D] sm:text-4xl">
          {t('admin.title')}
        </h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-[#6C5F54]">{t('admin.subtitle')}</p>
      </div>

      {/* Not signed in with email/password yet */}
      {!isEmailSession && (
        <form
          onSubmit={handleSignIn}
          className="soft-card mx-auto mt-8 max-w-md space-y-4 rounded-3xl p-6 sm:p-7"
        >
          <div>
            <label
              htmlFor="admin-email"
              className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#6C5F54]"
            >
              {t('admin.emailLabel')}
            </label>
            <input
              id="admin-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-2xl border border-[#E4D8C7] bg-[#FDF8F0] px-4 py-3 text-sm text-[#2B231D] focus:border-[#7B3587] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="admin-password"
              className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#6C5F54]"
            >
              {t('admin.passwordLabel')}
            </label>
            <input
              id="admin-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-2xl border border-[#E4D8C7] bg-[#FDF8F0] px-4 py-3 text-sm text-[#2B231D] focus:border-[#7B3587] focus:bg-white focus:outline-none"
            />
          </div>

          {authError && (
            <p className="text-xs font-medium text-[#B3332B]">{authError}</p>
          )}

          <button
            type="submit"
            disabled={signingIn || !isSupabaseConfigured}
            className="w-full rounded-full bg-[#2B231D] px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#3F342B] disabled:opacity-55"
          >
            {signingIn ? t('admin.signingIn') : t('admin.signIn')}
          </button>
        </form>
      )}

      {/* Signed in with email, NOT yet registered in public.admin_users */}
      {isEmailSession && !isAdmin && (
        <div className="mx-auto mt-8 max-w-xl rounded-3xl border border-[#F2D3A0] bg-[#FFF9EB] p-6 text-sm text-[#6B4A14]">
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[#B87A19]" />
            <div className="min-w-0 flex-1 space-y-3">
              <p className="font-semibold leading-relaxed">{t('admin.notAdminWarning')}</p>

              <div className="rounded-2xl bg-white/80 p-3">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#8C6D37]">
                  {t('admin.yourUuid')}
                </p>
                <div className="mt-1 flex items-center gap-2">
                  <code className="min-w-0 flex-1 truncate font-mono text-xs text-[#2B231D]">
                    {user?.id}
                  </code>
                  <button
                    type="button"
                    onClick={handleCopyUuid}
                    className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#F4E6CA] px-3 py-1 text-xs font-bold text-[#6B4A14]"
                  >
                    {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    {copied ? t('admin.copied') : t('admin.copyUuid')}
                  </button>
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold">{t('admin.sqlHintTitle')}</p>
                <pre className="mt-1.5 overflow-x-auto rounded-2xl bg-[#2B231D] p-3 font-mono text-xs text-[#FDF8F0]">
{`INSERT INTO public.admin_users (user_id)
VALUES ('${user?.id ?? 'YOUR-UUID'}')
ON CONFLICT DO NOTHING;`}
                </pre>
              </div>

              <button
                type="button"
                onClick={() => void signOut()}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#DEC28F] bg-white px-4 py-2 text-xs font-bold text-[#6B4A14]"
              >
                <LogOut className="h-3.5 w-3.5" />
                {t('admin.signOut')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Verified Creator Dashboard */}
      {isAdmin && (
        <div className="mt-8 space-y-6">
          <div className="flex flex-col gap-4 rounded-3xl border border-[#E7C9EE] bg-[#FAF0FC] p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#F0D9F5] text-[#7B3587]">
                <ShieldCheck className="h-5 w-5" />
              </span>
              <div>
                <h2 className="font-[var(--font-heading)] text-lg font-bold text-[#5A2464]">
                  {t('admin.verifiedTitle')}
                </h2>
                <p className="text-xs text-[#7B3587]">{t('admin.verifiedSubtitle')}</p>
                <p className="mt-1 text-[11px] text-[#8E5B97]">{t('admin.noteAnonymous')}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void signOut()}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full border border-[#DFBAE7] bg-white px-4 py-2 text-xs font-bold text-[#7B3587] transition hover:bg-[#F7EBFB]"
            >
              <LogOut className="h-3.5 w-3.5" />
              {t('admin.signOut')}
            </button>
          </div>

          {/* Summary stats */}
          <div className="grid grid-cols-3 gap-3 sm:gap-4">
            <div className="soft-card rounded-2xl p-4 text-center">
              <p className="font-[var(--font-display)] text-2xl font-bold text-[#2B231D] sm:text-3xl">
                {parts.length}
              </p>
              <p className="mt-1 text-xs font-semibold text-[#7A6A5B]">{t('admin.statsTotal')}</p>
            </div>
            <div className="soft-card rounded-2xl p-4 text-center">
              <p className="font-[var(--font-display)] text-2xl font-bold text-[#1F6A50] sm:text-3xl">
                {publicCount}
              </p>
              <p className="mt-1 text-xs font-semibold text-[#7A6A5B]">{t('admin.statsPublic')}</p>
            </div>
            <div className="soft-card rounded-2xl p-4 text-center">
              <p className="font-[var(--font-display)] text-2xl font-bold text-[#7B3587] sm:text-3xl">
                {privateCount}
              </p>
              <p className="mt-1 text-xs font-semibold text-[#7A6A5B]">{t('admin.statsPrivate')}</p>
            </div>
          </div>

          {/* Filter pills */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-[var(--font-heading)] text-lg font-bold text-[#2B231D]">
              {t('admin.allParts')}
            </h3>
            <div className="flex items-center gap-1.5">
              {(['ALL', 'PUBLIC', 'PRIVATE'] as Filter[]).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFilter(f)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                    filter === f
                      ? 'bg-[#2B231D] text-white'
                      : 'border border-[#E4D8C7] bg-[#FFFDF9] text-[#5A4E43] hover:bg-white'
                  }`}
                >
                  {f === 'ALL'
                    ? t('admin.filterAll')
                    : f === 'PUBLIC'
                    ? t('admin.filterPublic')
                    : t('admin.filterPrivate')}
                </button>
              ))}
            </div>
          </div>

          {/* Story list */}
          {loadingParts ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-[#7B3587]" />
            </div>
          ) : visibleParts.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-[#DFD3C2] bg-[#FFFDF9]/60 p-10 text-center text-sm text-[#8C7B6E]">
              {t('admin.noStories')}
            </div>
          ) : (
            <div className="space-y-2.5">
              {visibleParts.map((part) => {
                const m = getMonthMeta(part.month);
                return (
                  <div
                    key={part.id}
                    className="soft-card flex flex-col justify-between gap-3 rounded-2xl p-4 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className="rounded-full px-2.5 py-0.5 font-[var(--font-heading)] text-[10px] font-extrabold"
                          style={{ background: m.bg, color: m.text }}
                        >
                          {m.abbr}
                        </span>
                        <VisibilityBadge visibility={part.visibility} />
                        <span className="text-xs text-[#9A8B7E]">
                          {formatTimestamp(part.created_at, i18n.language)}
                        </span>
                      </div>
                      <p className="mt-1.5 truncate font-[var(--font-heading)] text-base font-bold text-[#2B231D]">
                        {part.title}
                      </p>
                      <p className="text-xs font-medium text-[#6C5F54]">{part.author_name}</p>
                    </div>

                    <Link
                      to={`/part/${part.id}`}
                      className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full border border-[#E4D8C7] bg-[#FDF8F0] px-4 py-2 text-xs font-bold text-[#2B231D] transition hover:bg-white"
                    >
                      {t('admin.openStory')}
                      <ExternalLink className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
