import { useState } from 'react';
import { Loader2, Play, Video } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useSignedUrl } from '../hooks/useSignedUrl';
import { formatFileSizeMb } from '../lib/media';
import { getSignedUrl } from '../lib/storage';
import type { MediaRow } from '../types/database';

interface VideoCardProps {
  media: MediaRow;
}

/**
 * Independent video card with lazy loading.
 * Does NOT fetch or autoplay the video file until the user taps Play.
 */
export function VideoCard({ media }: VideoCardProps) {
  const { t } = useTranslation();
  const [activated, setActivated] = useState(false);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [loadingVideo, setLoadingVideo] = useState(false);
  const [error, setError] = useState(false);

  const { url: posterUrl } = useSignedUrl(media.thumb_path, true);

  const handleLoadAndPlay = async () => {
    setActivated(true);
    setLoadingVideo(true);
    setError(false);
    try {
      const signed = await getSignedUrl(media.storage_path);
      if (!signed) throw new Error('Unable to sign video URL');
      setVideoUrl(signed);
    } catch {
      setError(true);
    } finally {
      setLoadingVideo(false);
    }
  };

  return (
    <div className="polaroid -rotate-[0.6deg] overflow-hidden">
      <div className="relative aspect-video w-full overflow-hidden rounded-[3px] bg-[#1E1916]">
        {activated && videoUrl ? (
          <video
            src={videoUrl}
            poster={posterUrl ?? undefined}
            controls
            autoPlay
            playsInline
            preload="metadata"
            onError={() => setError(true)}
            className="h-full w-full object-contain"
          />
        ) : (
          <button
            type="button"
            onClick={handleLoadAndPlay}
            className="group relative flex h-full w-full items-center justify-center overflow-hidden"
          >
            {posterUrl && (
              <img
                src={posterUrl}
                alt={media.caption || media.file_name}
                loading="lazy"
                className="h-full w-full object-cover opacity-85 transition duration-300 group-hover:scale-[1.02] group-hover:opacity-75"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/20 to-transparent" />

            <div className="relative z-10 flex flex-col items-center gap-2 text-white">
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-white/90 text-[#2B231D] shadow-lg transition group-hover:scale-105">
                {loadingVideo ? (
                  <Loader2 className="h-7 w-7 animate-spin" />
                ) : (
                  <Play className="ml-1 h-7 w-7 fill-current" />
                )}
              </span>
              <span className="rounded-full bg-black/45 px-3 py-1 text-xs font-semibold backdrop-blur-sm">
                {error ? t('part.videoError') : t('part.videoTapToLoad')}
              </span>
            </div>

            <span className="absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-full bg-black/50 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-sm">
              <Video className="h-3 w-3" />
              {t('part.videoSize', { size: formatFileSizeMb(media.file_size) })}
            </span>
          </button>
        )}
      </div>

      {media.caption && (
        <p className="px-4 py-3 text-sm leading-relaxed text-[#5A4E43]">{media.caption}</p>
      )}
    </div>
  );
}
