import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ImagePlus,
  Loader2,
  RotateCcw,
  Star,
  Trash2,
  Video,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  MAX_IMAGE_INPUT_BYTES,
  MAX_PHOTOS_PER_BATCH,
  MAX_VIDEO_SIZE_BYTES,
} from '../config/constants';
import { useToast } from '../contexts/ToastContext';
import { useSignedUrlMap } from '../hooks/useSignedUrl';
import { getErrorMessage } from '../lib/errors';
import {
  extractVideoMetadata,
  formatFileSizeMb,
  getVideoExtension,
  processImageForUpload,
  validateImageFile,
  validateVideoFile,
} from '../lib/media';
import { finishMediaCleanup, getPendingMediaCleanup, queueMediaDelete, removeStoragePaths, storagePathExists, uploadWithProgress } from '../lib/storage';
import { supabase } from '../lib/supabase';
import type { MediaRow } from '../types/database';

interface UploadTask {
  localId: string;
  partId: string;
  uploaderId: string;
  attempt: {
    paths: Set<string>;
    record?: Partial<MediaRow>;
    insertUncertain?: boolean;
  };
  file: File;
  kind: 'IMAGE' | 'VIDEO';
  status: 'preparing' | 'uploading' | 'error';
  progress: number;
  error?: string;
}

interface MediaManagerProps {
  partId: string | null;
  /** Ensures the Part exists in DB before uploading media (returns partId or null). */
  ensurePartSaved: () => Promise<string | null>;
  media: MediaRow[];
  coverMediaId: string | null;
  onMediaChange: (next: MediaRow[]) => void;
  onCoverChange: (mediaId: string | null) => void;
}

function makeUuid(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

async function findUploadedMedia(task: UploadTask): Promise<MediaRow | null> {
  const { data, error } = await supabase.from('media').select('*').eq('id', task.localId).maybeSingle();
  if (error) throw error;
  if (data && (data.part_id !== task.partId || data.uploader_id !== task.uploaderId ||
    data.storage_path !== task.attempt.record?.storage_path ||
    data.thumb_path !== task.attempt.record?.thumb_path)) {
    throw new Error('Upload identity could not be verified. Files were kept.');
  }
  return data;
}

async function clearUploadFiles(task: UploadTask) {
  await removeStoragePaths([...task.attempt.paths]);
  task.attempt.paths.clear();
}

export function MediaManager({
  partId,
  ensurePartSaved,
  media,
  coverMediaId,
  onMediaChange,
  onCoverChange,
}: MediaManagerProps) {
  const { t } = useTranslation();
  const { showToast } = useToast();
  const imageInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const uploadLock = useRef(false);
  const [uploadBusy, setUploadBusy] = useState(false);

  const [tasks, setTasks] = useState<UploadTask[]>([]);
  const [captionDrafts, setCaptionDrafts] = useState<Record<string, string>>({});
  const [savingOrder, setSavingOrder] = useState(false);
  const [pendingCleanup, setPendingCleanup] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const deleteLock = useRef(false);

  useEffect(() => {
    if (!partId) return;
    let active = true;
    void getPendingMediaCleanup(partId).then((pending) => {
      if (active && pending) setPendingCleanup(true);
    }).catch((err) => {
      if (active) showToast(getErrorMessage(err, t('common.error')), 'error');
    });
    return () => { active = false; };
  }, [partId, showToast, t]);

  const maxVideoMb = Math.round(MAX_VIDEO_SIZE_BYTES / (1024 * 1024));
  const maxImageMb = Math.round(MAX_IMAGE_INPUT_BYTES / (1024 * 1024));

  const thumbPaths = media.map((m) => m.thumb_path || m.storage_path);
  const { urlMap } = useSignedUrlMap(thumbPaths);

  const updateTask = (localId: string, patch: Partial<UploadTask>) => {
    setTasks((prev) => prev.map((task) => (task.localId === localId ? { ...task, ...patch } : task)));
  };

  const removeTask = (localId: string) => {
    setTasks((prev) => prev.filter((task) => task.localId !== localId));
  };

  const runUploadTask = async (task: UploadTask, orderIndex: number): Promise<MediaRow | null> => {
    const { localId: mediaUuid, partId: targetPartId, uploaderId, attempt } = task;
    const finish = (row: MediaRow) => {
      removeTask(mediaUuid);
      return row;
    };
    const put = (path: string, file: Blob, type: string, progress?: (pct: number) => void) => {
      attempt.paths.add(path); // Include writes whose response might be lost.
      return uploadWithProgress(path, file, type, progress);
    };
    updateTask(mediaUuid, { status: 'preparing', progress: 0, error: undefined });
    try {
      if (attempt.insertUncertain) {
        const existing = await findUploadedMedia(task);
        if (existing) return finish(existing);
        for (const path of attempt.paths) {
          if (!(await storagePathExists(path))) throw new Error('Uploaded file is missing; database retry stopped.');
        }
      } else {
        await clearUploadFiles(task);
        let storagePath: string;
        let thumbPath: string | null = null;
        let width: number | null;
        let height: number | null;
        let durationSec: number | null = null;
        let mimeType = task.file.type;
        let uploadedSize = task.file.size;

        if (task.kind === 'IMAGE') {
          const processed = await processImageForUpload(task.file);
          storagePath = `${targetPartId}/${mediaUuid}.${processed.extension}`;
          thumbPath = processed.thumbBlob === processed.displayBlob
            ? storagePath : `${targetPartId}/thumb_${mediaUuid}.${processed.extension}`;
          width = processed.width || null;
          height = processed.height || null;
          mimeType = processed.mimeType;
          uploadedSize = processed.displayBlob.size;
          updateTask(mediaUuid, { status: 'uploading', progress: 18 });
          await put(storagePath, processed.displayBlob, mimeType, (pct) => {
            updateTask(mediaUuid, { progress: Math.round(18 + pct * 0.62) });
          });
          if (thumbPath !== storagePath) {
            await put(thumbPath, processed.thumbBlob, mimeType, (pct) => {
              updateTask(mediaUuid, { progress: Math.round(80 + pct * 0.16) });
            });
          }
        } else {
          const meta = await extractVideoMetadata(task.file);
          width = meta.width;
          height = meta.height;
          durationSec = meta.durationSec;
          storagePath = `${targetPartId}/${mediaUuid}.${getVideoExtension(task.file)}`;
          mimeType ||= 'video/mp4';
          updateTask(mediaUuid, { status: 'uploading', progress: 10 });
          await put(storagePath, task.file, mimeType, (pct) => {
            updateTask(mediaUuid, { progress: Math.round(10 + pct * 0.80) });
          });
          if (meta.posterBlob) {
            const ext = meta.posterBlob.type === 'image/webp' ? 'webp' : 'jpg';
            thumbPath = `${targetPartId}/thumb_${mediaUuid}.${ext}`;
            await put(thumbPath, meta.posterBlob, meta.posterBlob.type);
          }
        }

        attempt.record = {
          id: mediaUuid, part_id: targetPartId, uploader_id: uploaderId,
          storage_path: storagePath, thumb_path: thumbPath, media_type: task.kind,
          mime_type: mimeType, file_name: task.file.name.slice(0, 255), file_size: uploadedSize,
          width, height, duration_sec: durationSec, display_order: orderIndex,
        };
      }

      if (!attempt.record) throw new Error('Missing upload record.');
      updateTask(mediaUuid, { status: 'uploading', progress: 98 });
      const wasUncertain = attempt.insertUncertain;
      attempt.insertUncertain = true;
      const { data, error } = await supabase.from('media').insert(attempt.record).select('*').single();
      if (!error && data) return finish(data);

      const existing = await findUploadedMedia(task);
      if (existing) return finish(existing);
      // Only a definitive rejection of the first write permits compensation.
      // An empty lookup cannot rule out a request that is still committing.
      if (!wasUncertain && error && ['23502', '23503', '23514', '42501', '22P02'].includes(error.code)) {
        attempt.insertUncertain = false;
      }
      throw error ?? new Error('Failed to save media record');
    } catch (err) {
      let message = getErrorMessage(err, t('form.uploadFailed'));
      if (attempt.insertUncertain) {
        try {
          const existing = await findUploadedMedia(task);
          if (existing) return finish(existing);
        } catch (verificationError) {
          message += ` — ${getErrorMessage(verificationError, t('common.error'))}`;
        }
        message += ' — Database write not confirmed; files kept. Retry this upload.';
      } else {
        try {
          await clearUploadFiles(task);
        } catch (cleanupError) {
          message += ` — Storage cleanup incomplete: ${getErrorMessage(cleanupError, t('common.error'))}`;
        }
      }
      updateTask(mediaUuid, { status: 'error', error: message });
      return null;
    }
  };

  const handleFilesSelected = async (files: FileList | null, kind: 'IMAGE' | 'VIDEO') => {
    if (!files || files.length === 0) return;
    const picked = Array.from(files);

    if (kind === 'IMAGE' && picked.length > MAX_PHOTOS_PER_BATCH) {
      showToast(t('form.batchTooMany', { count: MAX_PHOTOS_PER_BATCH }), 'error');
      return;
    }

    const validFiles: File[] = [];
    for (const file of picked) {
      const check = kind === 'IMAGE' ? validateImageFile(file) : validateVideoFile(file);
      if (check === 'type') {
        showToast(`${file.name}: ${t('form.unsupportedType')}`, 'error');
      } else if (check === 'size') {
        showToast(
          kind === 'IMAGE'
            ? `${file.name}: ${t('form.tooLargeImage', { mb: maxImageMb })}`
            : `${file.name}: ${t('form.tooLargeVideo', { mb: maxVideoMb })}`,
          'error'
        );
      } else {
        validFiles.push(file);
      }
    }

    if (validFiles.length === 0) return;

    if (uploadLock.current || deleteLock.current || savingOrder) return;
    uploadLock.current = true;
    setUploadBusy(true);
    try {
      const targetPartId = partId ?? (await ensurePartSaved());
      if (!targetPartId) return;
      const { data, error } = await supabase.auth.getSession();
      if (error || !data.session) throw error ?? new Error('Authentication required.');
      const newTasks: UploadTask[] = validFiles.map((file) => ({
        localId: makeUuid(), partId: targetPartId, uploaderId: data.session.user.id,
        attempt: { paths: new Set() }, file, kind, status: 'preparing', progress: 0,
      }));
      setTasks((prev) => [...prev, ...newTasks]);
      let currentMedia = [...media];
      let currentCover = coverMediaId;
      for (const task of newTasks) {
        const row = await runUploadTask(task, currentMedia.length);
        if (!row) continue;
        currentMedia = [...currentMedia.filter((item) => item.id !== row.id), row];
        onMediaChange(currentMedia);
        if (!currentCover && row.media_type === 'IMAGE') {
          if (await saveCover(targetPartId, row.id, true)) currentCover = row.id;
        }
      }
    } catch (err) {
      showToast(getErrorMessage(err, t('form.uploadFailed')), 'error');
    } finally {
      uploadLock.current = false;
      setUploadBusy(false);
    }
  };

  const handleRetryTask = async (task: UploadTask) => {
    if (uploadLock.current || deleteLock.current || savingOrder) return;
    uploadLock.current = true;
    setUploadBusy(true);
    try {
      const { data, error } = await supabase.auth.getSession();
      if (error) throw error;
      if (partId !== task.partId || data.session?.user.id !== task.uploaderId) {
        throw new Error('Retry requires the original part and account.');
      }
      const row = await runUploadTask(task, media.length);
      if (!row) return;
      onMediaChange([...media.filter((item) => item.id !== row.id), row]);
      if (!coverMediaId && row.media_type === 'IMAGE') await saveCover(partId, row.id, true);
    } catch (err) {
      showToast(getErrorMessage(err, t('form.uploadFailed')), 'error');
    } finally {
      uploadLock.current = false;
      setUploadBusy(false);
    }
  };

  const saveCover = async (targetPartId: string, mediaId: string, onlyIfEmpty = false) => {
    try {
      const update = supabase.from('parts').update({ cover_media_id: mediaId }).eq('id', targetPartId);
      const { data, error } = await (onlyIfEmpty ? update.is('cover_media_id', null) : update)
        .select('id').maybeSingle();
      if (error) throw error;
      if (!data) throw new Error('Cover update not confirmed. Refresh or set the cover again.');
      onCoverChange(mediaId);
      return true;
    } catch (err) {
      showToast(getErrorMessage(err, t('common.error')), 'error');
      return false;
    }
  };

  const handleSetCover = async (mediaId: string) => {
    if (partId && !uploadLock.current && await saveCover(partId, mediaId)) {
      showToast(t('form.coverUpdated'), 'success');
    }
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= media.length || !partId || uploadLock.current || deleteLock.current) return;

    const reordered = [...media];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(target, 0, moved);
    const updated = reordered.map((m, idx) => ({ ...m, display_order: idx }));

    onMediaChange(updated);
    setSavingOrder(true);
    try {
      const { error } = await supabase.rpc('reorder_part_media', {
        p_part_id: partId,
        p_media_ids: updated.map((m) => m.id),
      });
      if (error) throw error;
      showToast(t('form.orderSaved'), 'success');
    } catch (err) {
      onMediaChange(media);
      showToast(getErrorMessage(err, t('common.error')), 'error');
    } finally {
      setSavingOrder(false);
    }
  };

  const handleSaveCaption = async (item: MediaRow) => {
    const value = (captionDrafts[item.id] ?? item.caption ?? '').trim();
    const { error } = await supabase
      .from('media')
      .update({ caption: value || null })
      .eq('id', item.id);
    if (error) {
      showToast(getErrorMessage(error, t('common.error')), 'error');
      return;
    }
    onMediaChange(media.map((m) => (m.id === item.id ? { ...m, caption: value || null } : m)));
    showToast(t('form.captionSaved'), 'success');
  };

  const handleDeleteMedia = async (item?: MediaRow) => {
    if (!partId || deleteLock.current || uploadLock.current || savingOrder) return;
    if (item && !window.confirm(t('form.confirmRemoveMedia'))) return;
    deleteLock.current = true;
    setDeleting(true);
    try {
      if (item) {
        try {
          await queueMediaDelete(partId, item.id);
        } catch (err) {
          // A lost response can leave the row deleted and cleanup queued.
          const { data, error } = await supabase.from('media').select('id')
            .eq('part_id', partId).eq('id', item.id).maybeSingle();
          if (error || data || !(await getPendingMediaCleanup(partId))) throw err;
        }
        onMediaChange(media.filter((m) => m.id !== item.id));
        // The foreign key clears a deleted cover atomically. The user can select another.
        if (coverMediaId === item.id) onCoverChange(null);
      }
      setPendingCleanup(true);
      await finishMediaCleanup(partId);
      setPendingCleanup(false);
    } catch (err) {
      showToast(getErrorMessage(err, t('common.error')), 'error');
    } finally {
      deleteLock.current = false;
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="font-[var(--font-heading)] text-base font-bold text-[#2B231D]">
            {t('form.mediaSectionTitle')}
          </h3>
          <p className="mt-0.5 text-xs leading-relaxed text-[#7A6A5B]">
            {t('form.mediaSectionHint')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={imageInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => {
              void handleFilesSelected(e.target.files, 'IMAGE');
              e.target.value = '';
            }}
          />
          <input
            ref={videoInputRef}
            type="file"
            accept="video/mp4,video/webm,video/quicktime"
            className="hidden"
            onChange={(e) => {
              void handleFilesSelected(e.target.files, 'VIDEO');
              e.target.value = '';
            }}
          />

          <button
            type="button"
            onClick={() => imageInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#E2D5C3] bg-white px-4 py-2 text-xs font-bold text-[#2B231D] shadow-xs transition hover:border-[#FF7A59] hover:text-[#D85A3A]"
          >
            <ImagePlus className="h-4 w-4 text-[#FF7A59]" />
            {t('form.addPhotos')}
          </button>

          <button
            type="button"
            onClick={() => videoInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#E2D5C3] bg-white px-4 py-2 text-xs font-bold text-[#2B231D] shadow-xs transition hover:border-[#6BB4F5] hover:text-[#2B76BA]"
          >
            <Video className="h-4 w-4 text-[#4C98E0]" />
            {t('form.addVideo')}
          </button>
        </div>
      </div>

      <p className="text-[11px] text-[#9A8B7E]">
        {t('form.batchLimitHint', { count: MAX_PHOTOS_PER_BATCH, mb: maxVideoMb })}
      </p>

      {pendingCleanup && (
        <div role="status" className="rounded-xl bg-[#FFF3F1] p-3 text-xs text-[#B3332B]">
          {t('form.cleanupPending', { defaultValue: '媒体记录已移除，文件清理尚未确认。' })}{' '}
          <button type="button" disabled={deleting || uploadBusy} onClick={() => void handleDeleteMedia()} className="underline disabled:opacity-50">
            {t('form.retryCleanup', { defaultValue: '重试文件清理' })}
          </button>
        </div>
      )}

      {/* Active uploads */}
      {tasks.length > 0 && (
        <div className="space-y-2">
          {tasks.map((task) => (
            <div
              key={task.localId}
              className="rounded-2xl border border-[#E8DEC9] bg-[#FFFDF9] p-3.5"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex min-w-0 items-center gap-2">
                  {task.status === 'error' ? (
                    <AlertCircle className="h-4 w-4 shrink-0 text-[#C23B32]" />
                  ) : (
                    <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#FF7A59]" />
                  )}
                  <span className="truncate font-semibold text-[#2B231D]">{task.file.name}</span>
                  <span className="shrink-0 text-[#9A8B7E]">
                    {formatFileSizeMb(task.file.size)} MB
                  </span>
                </div>

                {task.status === 'error' ? (
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleRetryTask(task)}
                      className="inline-flex items-center gap-1 rounded-full bg-[#FFEFE8] px-2.5 py-1 text-[11px] font-bold text-[#C84E2F]"
                    >
                      <RotateCcw className="h-3 w-3" />
                      {t('form.retry')}
                    </button>
                    {!task.attempt.insertUncertain && task.attempt.paths.size === 0 && (
                      <button
                        type="button"
                        onClick={() => removeTask(task.localId)}
                        aria-label={t('form.remove')}
                        className="rounded-full p-1 text-[#8C7B6E] hover:bg-[#F4ECE0]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                ) : (
                  <span className="shrink-0 text-[11px] font-semibold tabular-nums text-[#7A6A5B]">
                    {task.status === 'preparing' ? t('form.compressing') : `${task.progress}%`}
                  </span>
                )}
              </div>

              {task.status === 'error' ? (
                <p className="mt-1.5 text-xs text-[#C23B32]">{task.error}</p>
              ) : (
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#EFE6D9]">
                  <div
                    className="h-full rounded-full bg-[#FF7A59] transition-all duration-200"
                    style={{ width: `${task.progress}%` }}
                  />
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Existing media list */}
      {media.length === 0 && tasks.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#DFD3C2] bg-[#FFFDF9]/50 p-6 text-center text-xs leading-relaxed text-[#8C7B6E]">
          {t('form.noMediaYet')}
        </div>
      ) : (
        <div className="space-y-3">
          {media.map((item, idx) => {
            const thumbUrl = urlMap.get(item.thumb_path || item.storage_path);
            const isCover = coverMediaId === item.id;
            const draftCaption = captionDrafts[item.id] ?? item.caption ?? '';
            const captionDirty = draftCaption.trim() !== (item.caption ?? '');

            return (
              <div
                key={item.id}
                className="flex flex-col gap-3 rounded-2xl border border-[#EAE0D2] bg-[#FFFDF9] p-3 sm:flex-row sm:items-start"
              >
                {/* Thumbnail */}
                <div className="relative h-24 w-full shrink-0 overflow-hidden rounded-xl bg-[#F4ECE0] sm:w-28">
                  {thumbUrl ? (
                    <img
                      src={thumbUrl}
                      alt={item.file_name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-[#9A8B7E]">
                      {item.media_type === 'VIDEO' ? (
                        <Video className="h-6 w-6" />
                      ) : (
                        <Loader2 className="h-5 w-5 animate-spin" />
                      )}
                    </div>
                  )}

                  {isCover && (
                    <span className="absolute left-1.5 top-1.5 inline-flex items-center gap-0.5 rounded-full bg-[#FF7A59] px-2 py-0.5 text-[10px] font-bold text-white shadow">
                      <Star className="h-2.5 w-2.5 fill-current" />
                      {t('form.cover')}
                    </span>
                  )}

                  {item.media_type === 'VIDEO' && (
                    <span className="absolute bottom-1.5 right-1.5 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-semibold text-white">
                      VIDEO
                    </span>
                  )}
                </div>

                {/* Controls + caption */}
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-[#2B231D]">
                        #{idx + 1} · {item.file_name}
                      </p>
                      <p className="text-[11px] text-[#9A8B7E]">
                        {formatFileSizeMb(item.file_size)} MB
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1">
                      {!isCover && item.media_type === 'IMAGE' && (
                        <button
                          type="button"
                          onClick={() => handleSetCover(item.id)}
                          className="inline-flex items-center gap-1 rounded-full bg-[#FFF3EB] px-2.5 py-1 text-[11px] font-semibold text-[#C84E2F] hover:bg-[#FFE5D6]"
                        >
                          <Star className="h-3 w-3" />
                          {t('form.setCover')}
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={idx === 0 || savingOrder}
                        onClick={() => handleMove(idx, -1)}
                        aria-label={t('form.moveUp')}
                        className="rounded-full p-1.5 text-[#6C5F54] hover:bg-[#F4ECE0] disabled:opacity-30"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === media.length - 1 || savingOrder}
                        onClick={() => handleMove(idx, 1)}
                        aria-label={t('form.moveDown')}
                        className="rounded-full p-1.5 text-[#6C5F54] hover:bg-[#F4ECE0] disabled:opacity-30"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteMedia(item)}
                        aria-label={t('form.remove')}
                        className="rounded-full p-1.5 text-[#8C7B6E] hover:bg-[#FFEEEB] hover:text-[#C23B32]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={draftCaption}
                      maxLength={500}
                      onChange={(e) =>
                        setCaptionDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))
                      }
                      onBlur={() => {
                        if (captionDirty) void handleSaveCaption(item);
                      }}
                      placeholder={t('form.captionPlaceholder')}
                      className="min-w-0 flex-1 rounded-xl border border-[#E6DAC8] bg-[#FDF8F0] px-3 py-1.5 text-xs text-[#2B231D] placeholder:text-[#A99A8D] focus:border-[#FF7A59] focus:bg-white focus:outline-none"
                    />
                    {captionDirty && (
                      <button
                        type="button"
                        onClick={() => handleSaveCaption(item)}
                        className="shrink-0 rounded-full bg-[#2B231D] px-3 py-1.5 text-[11px] font-bold text-white"
                      >
                        {t('form.saveCaption')}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
