import { useRef, useState } from 'react';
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
import { removeStoragePaths, uploadWithProgress } from '../lib/storage';
import { supabase } from '../lib/supabase';
import type { MediaRow } from '../types/database';

interface UploadTask {
  localId: string;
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

let localUploadSeq = 0;

function makeUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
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

  const [tasks, setTasks] = useState<UploadTask[]>([]);
  const [captionDrafts, setCaptionDrafts] = useState<Record<string, string>>({});
  const [savingOrder, setSavingOrder] = useState(false);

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

  const runUploadTask = async (
    task: UploadTask,
    targetPartId: string,
    uploaderId: string,
    orderIndex: number
  ): Promise<MediaRow | null> => {
    try {
      const mediaUuid = makeUuid();
      let storagePath = '';
      let thumbPath: string | null = null;
      let width: number | null = null;
      let height: number | null = null;
      let durationSec: number | null = null;
      let mimeType = task.file.type;
      let uploadedSize = task.file.size;

      if (task.kind === 'IMAGE') {
        updateTask(task.localId, { status: 'preparing', progress: 8, error: undefined });
        const processed = await processImageForUpload(task.file);
        storagePath = `${targetPartId}/${mediaUuid}.${processed.extension}`;
        thumbPath = `${targetPartId}/thumb_${mediaUuid}.${processed.extension}`;
        width = processed.width || null;
        height = processed.height || null;
        mimeType = processed.mimeType;
        uploadedSize = processed.displayBlob.size;

        updateTask(task.localId, { status: 'uploading', progress: 18 });
        await uploadWithProgress(storagePath, processed.displayBlob, mimeType, (pct) => {
          updateTask(task.localId, { progress: Math.round(18 + pct * 0.62) });
        });

        // Upload lightweight thumbnail (skip duplicate if identical animated GIF)
        if (processed.thumbBlob !== processed.displayBlob) {
          await uploadWithProgress(thumbPath, processed.thumbBlob, mimeType, (pct) => {
            updateTask(task.localId, { progress: Math.round(80 + pct * 0.16) });
          });
        } else {
          thumbPath = storagePath;
        }
      } else {
        updateTask(task.localId, { status: 'preparing', progress: 5, error: undefined });
        const meta = await extractVideoMetadata(task.file);
        width = meta.width;
        height = meta.height;
        durationSec = meta.durationSec;
        const ext = getVideoExtension(task.file);
        storagePath = `${targetPartId}/${mediaUuid}.${ext}`;

        if (meta.posterBlob) {
          const posterExt = meta.posterBlob.type === 'image/webp' ? 'webp' : 'jpg';
          thumbPath = `${targetPartId}/thumb_${mediaUuid}.${posterExt}`;
          try {
            await uploadWithProgress(thumbPath, meta.posterBlob, meta.posterBlob.type);
          } catch {
            thumbPath = null;
          }
        }

        updateTask(task.localId, { status: 'uploading', progress: 10 });
        await uploadWithProgress(storagePath, task.file, mimeType || 'video/mp4', (pct) => {
          updateTask(task.localId, { progress: Math.round(10 + pct * 0.86) });
        });
      }

      const { data: inserted, error: insertError } = await supabase
        .from('media')
        .insert({
          id: mediaUuid,
          part_id: targetPartId,
          uploader_id: uploaderId,
          storage_path: storagePath,
          thumb_path: thumbPath,
          media_type: task.kind,
          mime_type: mimeType,
          file_name: task.file.name.slice(0, 255),
          file_size: uploadedSize,
          width,
          height,
          duration_sec: durationSec,
          display_order: orderIndex,
        })
        .select('*')
        .single();

      if (insertError || !inserted) {
        await removeStoragePaths([storagePath, thumbPath]);
        throw insertError ?? new Error('Failed to save media record');
      }

      removeTask(task.localId);
      return inserted as MediaRow;
    } catch (err) {
      updateTask(task.localId, {
        status: 'error',
        error: getErrorMessage(err, t('form.uploadFailed')),
      });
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

    const targetPartId = partId ?? (await ensurePartSaved());
    if (!targetPartId) return;

    const { data: sessionData } = await supabase.auth.getSession();
    const uploaderId = sessionData.session?.user?.id;
    if (!uploaderId) return;

    const newTasks: UploadTask[] = validFiles.map((file) => ({
      localId: `task-${++localUploadSeq}`,
      file,
      kind,
      status: 'preparing',
      progress: 0,
    }));

    setTasks((prev) => [...prev, ...newTasks]);

    let currentMedia = [...media];
    let currentCover = coverMediaId;
    let nextOrder = currentMedia.length;

    for (const task of newTasks) {
      const row = await runUploadTask(task, targetPartId, uploaderId, nextOrder);
      if (row) {
        nextOrder += 1;
        currentMedia = [...currentMedia, row];
        onMediaChange(currentMedia);

        // Automatically assign first uploaded image as cover if none exists
        if (!currentCover && row.media_type === 'IMAGE') {
          currentCover = row.id;
          await supabase.from('parts').update({ cover_media_id: row.id }).eq('id', targetPartId);
          onCoverChange(row.id);
        }
      }
    }
  };

  const handleRetryTask = async (task: UploadTask) => {
    const targetPartId = partId ?? (await ensurePartSaved());
    if (!targetPartId) return;
    const { data: sessionData } = await supabase.auth.getSession();
    const uploaderId = sessionData.session?.user?.id;
    if (!uploaderId) return;

    const row = await runUploadTask(task, targetPartId, uploaderId, media.length);
    if (row) {
      const next = [...media, row];
      onMediaChange(next);
      if (!coverMediaId && row.media_type === 'IMAGE') {
        await supabase.from('parts').update({ cover_media_id: row.id }).eq('id', targetPartId);
        onCoverChange(row.id);
      }
    }
  };

  const handleSetCover = async (mediaId: string) => {
    if (!partId) return;
    const { error } = await supabase
      .from('parts')
      .update({ cover_media_id: mediaId })
      .eq('id', partId);
    if (error) {
      showToast(getErrorMessage(error, t('common.error')), 'error');
      return;
    }
    onCoverChange(mediaId);
    showToast(t('form.coverUpdated'), 'success');
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= media.length || !partId) return;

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

  const handleDeleteMedia = async (item: MediaRow) => {
    if (!window.confirm(t('form.confirmRemoveMedia'))) return;
    try {
      // Remove files first (while DB row still authorizes via can_edit_part)
      await removeStoragePaths([item.storage_path, item.thumb_path]);
      const { error } = await supabase.from('media').delete().eq('id', item.id);
      if (error) throw error;

      const remaining = media.filter((m) => m.id !== item.id);
      onMediaChange(remaining);

      if (coverMediaId === item.id && partId) {
        const nextCover = remaining.find((m) => m.media_type === 'IMAGE')?.id ?? null;
        await supabase.from('parts').update({ cover_media_id: nextCover }).eq('id', partId);
        onCoverChange(nextCover);
      }
    } catch (err) {
      showToast(getErrorMessage(err, t('common.error')), 'error');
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
                    <button
                      type="button"
                      onClick={() => removeTask(task.localId)}
                      className="rounded-full p-1 text-[#8C7B6E] hover:bg-[#F4ECE0]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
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
