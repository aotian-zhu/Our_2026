import { useCallback, useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Globe2, Loader2, Lock } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ConfigBanner } from '../components/ConfigBanner';
import { MediaManager } from '../components/MediaManager';
import { MONTHS } from '../config/constants';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { EVENT_DATE_MAX, EVENT_DATE_MIN, getDefaultDateForMonth, isValidEventDate } from '../lib/dates';
import { getErrorMessage } from '../lib/errors';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { clearSignedUrlCache } from '../lib/storage';
import type { MediaRow, PartRow, Visibility } from '../types/database';

export function PartFormPage() {
  const { id: editId } = useParams<{ id: string }>();
  return <PartFormEditor key={editId ?? 'new'} editId={editId} />;
}

function PartFormEditor({ editId }: { editId?: string }) {
  const isEditMode = Boolean(editId);
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { user, isAdmin, ensureIdentityWithNickname } = useAuth();
  const { showToast } = useToast();

  const initialMonth = Math.min(12, Math.max(1, Number(searchParams.get('month')) || new Date().getMonth() + 1));

  const [partId, setPartId] = useState<string | null>(editId ?? null);
  const partIdRef = useRef<string | null>(editId ?? null);
  const draftRequestRef = useRef<Promise<string | null> | null>(null);
  const draftOwnerRef = useRef<string | null>(null);
  const submittingRef = useRef(false);
  const mountedRef = useRef(false);
  const uid = user?.id;
  const accessKey = `${uid ?? ''}:${isAdmin}`;
  const [loadedAccessKey, setLoadedAccessKey] = useState<string | null>(null);
  const [isPublished, setIsPublished] = useState(false);

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [month, setMonth] = useState<number>(initialMonth);
  const [eventDate, setEventDate] = useState<string>(getDefaultDateForMonth(initialMonth));
  const eventDateInputRef = useRef<HTMLInputElement>(null);
  const dateRangeMessage = t('form.dateRange', { min: EVENT_DATE_MIN, max: EVENT_DATE_MAX });
  const [visibility, setVisibility] = useState<Visibility>('PUBLIC');
  const [coverMediaId, setCoverMediaId] = useState<string | null>(null);
  const [media, setMedia] = useState<MediaRow[]>([]);

  const [loading, setLoading] = useState(isEditMode);
  const [unauthorized, setUnauthorized] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useLayoutEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  // Load existing Part in edit mode
  useEffect(() => {
    if (!isEditMode || !editId || !isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setUnauthorized(false);

    Promise.all([
      supabase.from('parts').select('*').eq('id', editId).maybeSingle(),
      supabase
        .from('media')
        .select('*')
        .eq('part_id', editId)
        .order('display_order', { ascending: true })
        .order('created_at', { ascending: true }),
    ])
      .then(([partRes, mediaRes]) => {
        if (cancelled) return;
        const row = partRes.data as PartRow | null;
        if (!row || !(row.author_id === uid || (uid && isAdmin))) {
          setUnauthorized(true);
          return;
        }
        setPartId(row.id);
        partIdRef.current = row.id;
        setIsPublished(row.is_published);
        setTitle(row.title);
        setContent(row.content);
        setMonth(row.month);
        setEventDate(row.event_date ?? '');
        setVisibility(row.visibility);
        setCoverMediaId(row.cover_media_id);
        setMedia((mediaRes.data ?? []) as MediaRow[]);
      })
      .finally(() => {
        if (!cancelled) {
          setLoadedAccessKey(accessKey);
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [accessKey, isEditMode, editId, uid, isAdmin]);

  // Share a single draft creation (including the nickname prompt) across upload callers.
  const ensurePartSaved = useCallback((): Promise<string | null> => {
    if (!isSupabaseConfigured || submittingRef.current || !mountedRef.current) {
      return Promise.resolve(null);
    }
    if (draftRequestRef.current) return draftRequestRef.current;
    if (partIdRef.current) {
      return Promise.resolve(isEditMode || draftOwnerRef.current === uid ? partIdRef.current : null);
    }
    if (eventDateInputRef.current?.validity.badInput || !isValidEventDate(eventDate)) {
      showToast(dateRangeMessage, 'error');
      return Promise.resolve(null);
    }

    const request = Promise.resolve().then(async () => {
      if (!mountedRef.current || !(await ensureIdentityWithNickname())) return null;
      const { data: sessionData } = await supabase.auth.getSession();
      const currentUid = sessionData.session?.user?.id;
      if (!mountedRef.current || !currentUid || (uid && currentUid !== uid)) return null;

      const { data: created, error: insertError } = await supabase
        .from('parts')
        .insert({
          author_id: currentUid,
          title: title.trim() || t('month.untitled'),
          content: content.trim(),
          month,
          event_date: eventDate || null,
          visibility,
          is_published: false,
        })
        .select('id')
        .single();

      if (insertError || !created) throw insertError ?? new Error(t('common.error'));
      if (!mountedRef.current) return null;

      partIdRef.current = created.id;
      draftOwnerRef.current = currentUid;
      setPartId(created.id);
      showToast(t('form.saveDraftFirst'), 'info');
      return created.id;
    }).catch((err: unknown) => {
      if (mountedRef.current) showToast(getErrorMessage(err, t('common.error')), 'error');
      return null;
    }).finally(() => {
      draftRequestRef.current = null;
    });

    draftRequestRef.current = request;
    return request;
  }, [content, dateRangeMessage, ensureIdentityWithNickname, eventDate, isEditMode, month, showToast, t, title, uid, visibility]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submittingRef.current || loading || unauthorized || draftOwnerChanged || editAccessPending) return;
    if (!isSupabaseConfigured) {
      showToast(t('config.title'), 'error');
      return;
    }

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError(t('form.titleRequired'));
      return;
    }

    if (eventDateInputRef.current?.validity.badInput || !isValidEventDate(eventDate)) {
      setError(dateRangeMessage);
      eventDateInputRef.current?.focus();
      return;
    }

    submittingRef.current = true;
    setSaving(true);
    setError(null);
    try {
      if (draftRequestRef.current) {
        if (!(await draftRequestRef.current)) return;
      } else if (!(await ensureIdentityWithNickname())) {
        return;
      }
      const { data: sessionData } = await supabase.auth.getSession();
      const currentUid = sessionData.session?.user?.id;
      const expectedUid = draftOwnerRef.current ?? uid;
      if (!mountedRef.current || !currentUid || (expectedUid && currentUid !== expectedUid)) return;

      // MediaManager persists the cover separately. Don't overwrite a newer cover
      // with a snapshot taken before authentication or an in-flight media change.
      const values = {
        title: trimmedTitle,
        content: content.trim(),
        month,
        event_date: eventDate || null,
        visibility,
        is_published: true,
      };
      const existingId = partIdRef.current;
      const query = existingId
        ? supabase.from('parts').update(values).eq('id', existingId)
        : supabase.from('parts').insert({ ...values, author_id: currentUid });
      const { data: saved, error: saveError } = await query.select('id').single();
      if (saveError || !saved) throw saveError ?? new Error(t('common.error'));
      if (visibility === 'PRIVATE') clearSignedUrlCache();
      if (!mountedRef.current) return;

      showToast(t('form.savedToast'), 'success');
      navigate(`/part/${saved.id}`, { replace: true });
    } catch (err) {
      if (mountedRef.current) setError(getErrorMessage(err, t('common.error')));
    } finally {
      submittingRef.current = false;
      if (mountedRef.current) setSaving(false);
    }
  };

  const editAccessPending = isEditMode && isSupabaseConfigured && loadedAccessKey !== accessKey;
  const draftOwnerChanged = Boolean(partId && draftOwnerRef.current && draftOwnerRef.current !== uid);

  if (loading || editAccessPending) {
    return (
      <div className="flex min-h-[50svh] items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-[#FF7A59]" />
      </div>
    );
  }

  if (unauthorized || draftOwnerChanged) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <h1 className="font-[var(--font-display)] text-2xl font-bold text-[#2B231D]">
          {t('form.notOwnerTitle')}
        </h1>
        <p className="mt-2 text-sm text-[#6C5F54]">{t('form.notOwnerBody')}</p>
        <Link
          to="/year"
          className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#2B231D] px-6 py-2.5 text-sm font-bold text-white"
        >
          {t('part.goYearSpace')}
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 pb-20 pt-6 sm:px-6 sm:pt-10">
      <ConfigBanner />

      <button
        type="button"
        disabled={saving}
        onClick={() => navigate(-1)}
        className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-[#6C5F54] transition hover:bg-[#F3EBE0] hover:text-[#2B231D]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        {t('nav.back')}
      </button>

      <div className="mt-4">
        <h1 className="font-[var(--font-display)] text-3xl font-bold tracking-tight text-[#2B231D] sm:text-4xl">
          {isEditMode ? t('form.editTitle') : t('form.createTitle')}
        </h1>
        <p className="mt-1.5 text-sm text-[#6C5F54]">{t('form.subtitle')}</p>
      </div>

      <form noValidate onSubmit={handleSubmit} className="mt-7 space-y-6">
        <fieldset disabled={saving} className="space-y-6">
        {!isPublished && (
          <p className="text-sm text-[#6C5F54]">{t('form.draftNotice')}</p>
        )}
        {/* Title */}
        <div className="soft-card rounded-3xl p-5 sm:p-6 space-y-5">
          <div>
            <label
              htmlFor="part-title"
              className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#6C5F54]"
            >
              {t('form.titleLabel')} *
            </label>
            <input
              id="part-title"
              type="text"
              value={title}
              maxLength={120}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t('form.titlePlaceholder')}
              className="w-full rounded-2xl border border-[#E4D8C7] bg-[#FDF8F0] px-4 py-3 text-base font-medium text-[#2B231D] placeholder:text-[#A99A8D] transition focus:border-[#FF7A59] focus:bg-white focus:outline-none"
            />
          </div>

          {/* Month & optional event date */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="part-month"
                className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#6C5F54]"
              >
                {t('form.monthLabel')}
              </label>
              <select
                id="part-month"
                value={month}
                onChange={(e) => {
                  const m = Number(e.target.value);
                  setMonth(m);
                  if (!isEditMode) setEventDate(getDefaultDateForMonth(m));
                }}
                className="w-full rounded-2xl border border-[#E4D8C7] bg-[#FDF8F0] px-4 py-3 text-sm font-semibold text-[#2B231D] focus:border-[#FF7A59] focus:bg-white focus:outline-none"
              >
                {MONTHS.map((m) => (
                  <option key={m.month} value={m.month}>
                    {m.abbr} — {t(`months.${m.month}`)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="part-date"
                className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#6C5F54]"
              >
                {t('form.dateLabel')}
              </label>
              <input
                id="part-date"
                type="date"
                ref={eventDateInputRef}
                min={EVENT_DATE_MIN}
                max={EVENT_DATE_MAX}
                aria-describedby="part-date-range"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="w-full rounded-2xl border border-[#E4D8C7] bg-[#FDF8F0] px-4 py-3 text-sm font-medium text-[#2B231D] focus:border-[#FF7A59] focus:bg-white focus:outline-none"
              />
              <p id="part-date-range" className="mt-1.5 text-xs text-[#6C5F54]">{dateRangeMessage}</p>
            </div>
          </div>

          {/* Visibility selector */}
          <div>
            <span className="mb-2 block text-xs font-bold uppercase tracking-wider text-[#6C5F54]">
              {t('form.visibilityLabel')}
            </span>
            <div className="grid gap-3 sm:grid-cols-2">
              {(['PUBLIC', 'PRIVATE'] as Visibility[]).map((v) => {
                const selected = visibility === v;
                const isPrivate = v === 'PRIVATE';
                return (
                  <button
                    key={v}
                    type="button"
                    aria-pressed={selected}
                    aria-describedby={isPrivate ? 'part-privacy-note' : undefined}
                    onClick={() => setVisibility(v)}
                    className={`flex flex-col items-start rounded-2xl border-2 p-4 text-left transition ${
                      selected
                        ? isPrivate
                          ? 'border-[#8A3D94] bg-[#FAF0FC]'
                          : 'border-[#2E8B6E] bg-[#EEFAF5]'
                        : 'border-[#E9DFD1] bg-[#FDF8F0]/60 hover:bg-[#F7F0E4]'
                    }`}
                  >
                    <span
                      className={`inline-flex items-center gap-1.5 text-sm font-bold ${
                        selected
                          ? isPrivate
                            ? 'text-[#7B3587]'
                            : 'text-[#1F6A50]'
                          : 'text-[#3C3128]'
                      }`}
                    >
                      {isPrivate ? (
                        <Lock className="h-4 w-4" />
                      ) : (
                        <Globe2 className="h-4 w-4" />
                      )}
                      {t(`visibility.${v}`)}
                    </span>
                    <span className="mt-1 text-xs leading-relaxed text-[#6C5F54]">
                      {isPrivate ? t('visibility.privateDesc') : t('visibility.publicDesc')}
                    </span>
                  </button>
                );
              })}
            </div>
            <p id="part-privacy-note" className="mt-2 text-xs leading-relaxed text-[#6C5F54]">
              {t('visibility.signedLinkNotice')}
            </p>
          </div>

          {/* Body text */}
          <div>
            <label
              htmlFor="part-content"
              className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#6C5F54]"
            >
              {t('form.contentLabel')}
            </label>
            <textarea
              id="part-content"
              rows={6}
              maxLength={10000}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder={t('form.contentPlaceholder')}
              className="w-full resize-y rounded-2xl border border-[#E4D8C7] bg-[#FDF8F0] px-4 py-3 text-sm leading-relaxed text-[#2B231D] placeholder:text-[#A99A8D] transition focus:border-[#FF7A59] focus:bg-white focus:outline-none sm:text-base"
            />
          </div>
        </div>

        {/* Media manager */}
        <div className="soft-card rounded-3xl p-5 sm:p-6">
          <MediaManager
            partId={partId}
            ensurePartSaved={ensurePartSaved}
            media={media}
            coverMediaId={coverMediaId}
            onMediaChange={setMedia}
            onCoverChange={setCoverMediaId}
          />
        </div>

        {error && (
          <div className="rounded-2xl border border-[#F5CEC9] bg-[#FFF3F1] px-4 py-3 text-sm font-medium text-[#B3332B]">
            {error}
          </div>
        )}

        {/* Submit row */}
        <div className="flex flex-col-reverse items-stretch justify-between gap-3 sm:flex-row sm:items-center">
          <p className="text-center text-xs text-[#8C7B6E] sm:text-left">
            {t('form.rulesNote')}{' '}
            <Link to="/rules" className="font-semibold underline underline-offset-2 hover:text-[#2B231D]">
              {t('nav.rules')}
            </Link>
            .
          </p>

          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => navigate(partId ? `/part/${partId}` : `/month/${month}`)}
              className="rounded-full px-5 py-3 text-sm font-semibold text-[#6C5F54] transition hover:bg-[#F3EBE0]"
            >
              {t('form.cancel')}
            </button>
            <button
              type="submit"
              disabled={saving || !isSupabaseConfigured}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-[#FF7A59] px-7 py-3 text-sm font-bold text-white shadow-md transition hover:bg-[#E85E3D] disabled:opacity-55"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {saving
                ? t('form.saving')
                : isPublished
                ? t('form.submitEdit')
                : t('form.submitCreate')}
            </button>
          </div>
        </div>
        </fieldset>
      </form>
    </div>
  );
}
