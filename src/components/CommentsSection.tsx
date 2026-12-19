import { useCallback, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Globe2, Lock, MessageCircle, Pencil, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { formatTimestamp } from '../lib/dates';
import { getErrorMessage } from '../lib/errors';
import { supabase } from '../lib/supabase';
import type { CommentWithAuthor, Visibility } from '../types/database';
import { VisibilityBadge } from './VisibilityBadge';

interface CommentsSectionProps {
  partId: string;
}

export function CommentsSection({ partId }: CommentsSectionProps) {
  const { user, isAdmin, isLoading } = useAuth();
  const scope = JSON.stringify([user?.id, isAdmin, isLoading]);
  return (
    <CommentComposer key={partId} partId={partId}>
      {(refresh) => <CommentList key={scope} partId={partId} authLoading={isLoading} refresh={refresh} />}
    </CommentComposer>
  );
}

function CommentList({ partId, authLoading, refresh }: {
  partId: string;
  authLoading: boolean;
  refresh: number;
}) {
  const { t, i18n } = useTranslation();
  const { user, isAdmin } = useAuth();
  const { showToast } = useToast();
  const [comments, setComments] = useState<CommentWithAuthor[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const lifetimeRef = useRef<AbortController | null>(null);
  const requestRef = useRef<AbortController | null>(null);
  const savingRef = useRef(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [editingVisibility, setEditingVisibility] = useState<Visibility>('PUBLIC');
  const [savingEdit, setSavingEdit] = useState(false);

  const loadComments = useCallback(async () => {
    if (authLoading || !lifetimeRef.current || lifetimeRef.current.signal.aborted) return;
    requestRef.current?.abort();
    const request = new AbortController();
    requestRef.current = request;
    const { signal } = request;
    setLoading(true);
    setLoadFailed(false);
    try {
      const { data: rows, error } = await supabase
        .from('comments')
        .select('*')
        .eq('part_id', partId)
        .order('created_at', { ascending: true })
        .abortSignal(signal);
      if (signal.aborted) return;
      if (error || !rows) throw error ?? new Error();

      const authorIds = Array.from(new Set(rows.map((r) => r.author_id)));
      const nameMap = new Map<string, string>();
      if (authorIds.length > 0) {
        const { data: profiles, error: profileError } = await supabase
          .from('profiles')
          .select('id, display_name')
          .in('id', authorIds)
          .abortSignal(signal);
        if (profileError) throw profileError;
        for (const p of profiles ?? []) nameMap.set(p.id, p.display_name);
      }

      if (signal.aborted) return;
      setComments(rows.map((r) => ({
        ...r,
        author_name: nameMap.get(r.author_id) ?? '',
      })) as CommentWithAuthor[]);
    } catch {
      if (!signal.aborted) {
        setComments([]);
        setLoadFailed(true);
      }
    } finally {
      if (!signal.aborted) {
        requestRef.current = null;
        setLoading(false);
      }
    }
  }, [authLoading, partId]);

  useLayoutEffect(() => {
    const lifetime = new AbortController();
    lifetimeRef.current = lifetime;
    return () => {
      lifetime.abort();
      requestRef.current?.abort();
      requestRef.current = null;
    };
  }, []);

  useLayoutEffect(() => {
    void loadComments();
  }, [loadComments, refresh]);

  const startEdit = (comment: CommentWithAuthor) => {
    setEditingId(comment.id);
    setEditingText(comment.content);
    setEditingVisibility(comment.visibility);
  };

  const handleSaveEdit = async (commentId: string) => {
    const trimmed = editingText.trim();
    const signal = lifetimeRef.current?.signal;
    if (!trimmed || !signal || signal.aborted || savingRef.current) return;
    savingRef.current = true;
    setSavingEdit(true);
    try {
      const { error } = await supabase
        .from('comments')
        .update({ content: trimmed, visibility: editingVisibility })
        .eq('part_id', partId)
        .eq('id', commentId);
      if (signal.aborted) return;
      if (error) throw error;
      setEditingId((id) => id === commentId ? null : id);
      showToast(t('comments.updated'), 'success');
      void loadComments();
    } catch (err) {
      if (!signal.aborted) showToast(getErrorMessage(err, t('comments.error')), 'error');
    } finally {
      if (!signal.aborted) {
        savingRef.current = false;
        setSavingEdit(false);
      }
    }
  };

  const handleDelete = async (commentId: string) => {
    const signal = lifetimeRef.current?.signal;
    if (!signal || signal.aborted || !window.confirm(t('comments.deleteConfirm'))) return;
    try {
      const { error } = await supabase.from('comments').delete().eq('part_id', partId).eq('id', commentId);
      if (signal.aborted) return;
      if (error) throw error;
      setEditingId((id) => id === commentId ? null : id);
      setComments((prev) => prev.filter((c) => c.id !== commentId));
      showToast(t('comments.deleted'), 'success');
      void loadComments();
    } catch (err) {
      if (!signal.aborted) showToast(getErrorMessage(err, t('comments.error')), 'error');
    }
  };

  return (
    <>
      <div className="mb-5 flex items-center gap-2.5">
        <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[#FFF0E8] text-[#E85E3D]">
          <MessageCircle className="h-4.5 w-4.5" />
        </span>
        <div>
          <h2 className="font-[var(--font-heading)] text-xl font-bold text-[#2B231D]">
            {t('comments.title')}
          </h2>
          {!loading && !loadFailed && (
            <p className="text-xs font-medium text-[#8C7B6E]">
              {t('comments.count', { count: comments.length })}
            </p>
          )}
        </div>
      </div>

      {/* Comment list */}
      <div className="space-y-3">
        {loading ? (
          <div className="rounded-2xl bg-[#F7F0E4]/70 p-6 text-center text-sm text-[#8C7B6E]">
            {t('common.loading')}
          </div>
        ) : loadFailed ? (
          <div role="alert" className="rounded-2xl bg-[#FFF3F1] p-6 text-center text-sm text-[#B3332B]">
            <p>{t('common.error')}</p>
            <button type="button" onClick={() => void loadComments()} className="mt-2 font-bold underline">
              {t('common.retry')}
            </button>
          </div>
        ) : comments.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#DFD3C2] bg-[#FFFDF9]/60 p-6 text-center text-sm text-[#8C7B6E]">
            {t('comments.empty')}
          </div>
        ) : (
          comments.map((comment) => {
            const canManage = Boolean(user && (comment.author_id === user.id || isAdmin));
            const isEditing = canManage && editingId === comment.id;
            const isEdited = comment.updated_at !== comment.created_at;

            return (
              <div
                key={comment.id}
                className="rounded-2xl border border-[#EDE3D5] bg-[#FFFDF9] p-4 shadow-[0_4px_14px_-10px_rgba(43,35,29,0.12)]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-[#2B231D]">
                      {comment.author_name || t('month.anonymous')}
                      {user?.id === comment.author_id && (
                        <span className="ml-1.5 text-xs font-semibold text-[#D85A3A]">
                          ({t('common.you')})
                        </span>
                      )}
                    </span>
                    <span className="text-xs text-[#9A8B7E]">
                      {formatTimestamp(comment.created_at, i18n.language)}
                      {isEdited && ` · ${t('comments.edited')}`}
                    </span>
                    {comment.visibility === 'PRIVATE' && (
                      <VisibilityBadge visibility="PRIVATE" />
                    )}
                  </div>

                  {canManage && !isEditing && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => startEdit(comment)}
                        aria-label={t('comments.edit')}
                        className="rounded-full p-1.5 text-[#8C7B6E] transition hover:bg-[#F4ECE0] hover:text-[#2B231D]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(comment.id)}
                        aria-label={t('comments.delete')}
                        className="rounded-full p-1.5 text-[#8C7B6E] transition hover:bg-[#FFEEEB] hover:text-[#C23B32]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                {isEditing ? (
                  <div className="mt-3 space-y-3">
                    <textarea
                      value={editingText}
                      onChange={(e) => setEditingText(e.target.value)}
                      rows={3}
                      maxLength={2000}
                      className="w-full resize-y rounded-2xl border border-[#E4D8C7] bg-[#FDF8F0] p-3 text-sm text-[#2B231D] focus:border-[#FF7A59] focus:bg-white focus:outline-none"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        {(['PUBLIC', 'PRIVATE'] as Visibility[]).map((v) => (
                          <button
                            key={v}
                            type="button"
                            onClick={() => setEditingVisibility(v)}
                            className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold transition ${
                              editingVisibility === v
                                ? v === 'PRIVATE'
                                  ? 'bg-[#7B3587] text-white'
                                  : 'bg-[#1F6A50] text-white'
                                : 'bg-[#F4ECE0] text-[#5A4E43]'
                            }`}
                          >
                            {v === 'PRIVATE' ? (
                              <Lock className="h-3 w-3" />
                            ) : (
                              <Globe2 className="h-3 w-3" />
                            )}
                            {t(`visibility.${v}`)}
                          </button>
                        ))}
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="rounded-full px-3 py-1.5 text-xs font-semibold text-[#6C5F54] hover:bg-[#F4ECE0]"
                        >
                          {t('comments.cancel')}
                        </button>
                        <button
                          type="button"
                          disabled={savingEdit || !editingText.trim()}
                          onClick={() => handleSaveEdit(comment.id)}
                          className="rounded-full bg-[#FF7A59] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#E85E3D] disabled:opacity-50"
                        >
                          {t('comments.save')}
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-[#3D3229]">
                    {comment.content}
                  </p>
                )}
              </div>
            );
          })
        )}
      </div>
    </>
  );
}

function CommentComposer({ partId, children }: CommentsSectionProps & {
  children: (refresh: number) => ReactNode;
}) {
  const { t } = useTranslation();
  const { user, isAdmin, isLoading, isAnonymous, ensureIdentityWithNickname } = useAuth();
  const { showToast } = useToast();
  const [content, setContent] = useState('');
  const [visibility, setVisibility] = useState<Visibility>('PUBLIC');
  const [submitting, setSubmitting] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const activePart = useRef<AbortController | null>(null);
  const activeAuth = useRef({ userId: user?.id, isAdmin, epoch: 0 });
  const pending = useRef(false);

  useLayoutEffect(() => {
    const lifetime = new AbortController();
    activePart.current = lifetime;
    return () => lifetime.abort();
  }, []);
  useLayoutEffect(() => {
    const previous = activeAuth.current;
    if (previous.userId === user?.id && previous.isAdmin === isAdmin) return;
    activeAuth.current = { userId: user?.id, isAdmin, epoch: previous.epoch + 1 };
    if (!previous.userId && isAnonymous && !isAdmin && pending.current) return;
    setContent('');
    setVisibility('PUBLIC');
  }, [user?.id, isAdmin, isAnonymous]);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = content.trim();
    const signal = activePart.current?.signal;
    const initialUserId = user?.id;
    if (!trimmed || !signal || signal.aborted || pending.current || isLoading) return;

    pending.current = true;
    setSubmitting(true);
    const initialAuth = activeAuth.current;
    let acceptedUserId = initialUserId;
    const isCurrent = () => {
      const current = activeAuth.current;
      return !signal.aborted && (current.epoch === initialAuth.epoch || (
        !initialUserId && current.epoch === initialAuth.epoch + 1 &&
        current.userId === acceptedUserId && !current.isAdmin
      ));
    };
    try {
      if (!(await ensureIdentityWithNickname()) || signal.aborted) return;
      const { data, error: sessionError } = await supabase.auth.getSession();
      if (signal.aborted) return;
      if (sessionError) throw sessionError;
      const identity = data.session?.user;
      // A first-time commenter may create an anonymous identity in the nickname modal.
      if (!identity || (initialUserId ? identity.id !== initialUserId : !identity.is_anonymous)) return;
      acceptedUserId = identity.id;
      if (!isCurrent()) return;

      const { error } = await supabase.from('comments').insert({
        part_id: partId,
        author_id: identity.id,
        content: trimmed,
        visibility,
      });
      if (!isCurrent()) return;
      if (error) throw error;
      setContent('');
      setVisibility('PUBLIC');
      showToast(t('comments.posted'), 'success');
      setRefresh((value) => value + 1);
    } catch (err) {
      if (isCurrent()) showToast(getErrorMessage(err, t('comments.error')), 'error');
    } finally {
      if (!signal.aborted) {
        pending.current = false;
        setSubmitting(false);
      }
    }
  };

  return (
    <section className="mt-12 border-t border-[#EAE0D1] pt-10">
      {children(refresh)}
      {/* New comment form */}
      <form
        onSubmit={handleCreate}
        className="mt-5 rounded-3xl border border-[#E8DEC9] bg-[#FFFDF9] p-4 shadow-sm sm:p-5"
      >
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          rows={3}
          maxLength={2000}
          placeholder={t('comments.placeholder')}
          className="w-full resize-y rounded-2xl border border-[#E6DAC8] bg-[#FDF8F0] p-3.5 text-sm text-[#2B231D] placeholder:text-[#A99A8D] transition focus:border-[#FF7A59] focus:bg-white focus:outline-none"
        />

        <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-[#8C7B6E]">
              {t('comments.visibilityLabel')}:
            </span>
            {(['PUBLIC', 'PRIVATE'] as Visibility[]).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setVisibility(v)}
                className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-semibold transition ${
                  visibility === v
                    ? v === 'PRIVATE'
                      ? 'border-[#7B3587] bg-[#FAF0FC] text-[#7B3587]'
                      : 'border-[#1F6A50] bg-[#EEFAF5] text-[#1F6A50]'
                    : 'border-[#E6DAC8] bg-white text-[#6C5F54] hover:bg-[#F7F0E4]'
                }`}
              >
                {v === 'PRIVATE' ? (
                  <Lock className="h-3 w-3" />
                ) : (
                  <Globe2 className="h-3 w-3" />
                )}
                {t(`visibility.${v}`)}
              </button>
            ))}
          </div>

          <button
            type="submit"
            disabled={submitting || !content.trim()}
            className="self-end rounded-full bg-[#FF7A59] px-5 py-2 text-sm font-bold text-white shadow-sm transition hover:bg-[#E85E3D] disabled:opacity-50 sm:self-auto"
          >
            {submitting ? t('comments.posting') : t('comments.submit')}
          </button>
        </div>

        {visibility === 'PRIVATE' && (
          <p className="mt-2 text-xs text-[#7B3587]">{t('comments.privacyHint')}</p>
        )}
      </form>
    </section>
  );
}
