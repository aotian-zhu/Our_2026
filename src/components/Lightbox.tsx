import { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { MediaRow } from '../types/database';
import { useSignedUrl } from '../hooks/useSignedUrl';

interface LightboxProps {
  photos: MediaRow[];
  activeIndex: number | null;
  onChangeIndex: (index: number) => void;
  onClose: () => void;
}

export function Lightbox({ photos, activeIndex, onChangeIndex, onClose }: LightboxProps) {
  const { t } = useTranslation();
  const touchStartX = useRef<number | null>(null);

  const isOpen = activeIndex !== null && activeIndex >= 0 && activeIndex < photos.length;
  const current = isOpen ? photos[activeIndex!] : null;

  // High-resolution display image fetched on demand when opened
  const { url: fullUrl, loading } = useSignedUrl(current?.storage_path, isOpen);
  const { url: thumbFallback } = useSignedUrl(current?.thumb_path, isOpen && !fullUrl);

  // Preload adjacent photo full-res URLs silently
  const prevPhoto = isOpen && activeIndex! > 0 ? photos[activeIndex! - 1] : null;
  const nextPhoto = isOpen && activeIndex! < photos.length - 1 ? photos[activeIndex! + 1] : null;
  const { url: prevUrl } = useSignedUrl(prevPhoto?.storage_path, Boolean(prevPhoto));
  const { url: nextUrl } = useSignedUrl(nextPhoto?.storage_path, Boolean(nextPhoto));

  useEffect(() => {
    if (!isOpen) return;
    if (prevUrl) {
      const img = new Image();
      img.src = prevUrl;
    }
    if (nextUrl) {
      const img = new Image();
      img.src = nextUrl;
    }
  }, [isOpen, prevUrl, nextUrl]);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft' && activeIndex! > 0) onChangeIndex(activeIndex! - 1);
      if (e.key === 'ArrowRight' && activeIndex! < photos.length - 1)
        onChangeIndex(activeIndex! + 1);
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, activeIndex, photos.length, onChangeIndex, onClose]);

  const handlePrev = () => {
    if (activeIndex !== null && activeIndex > 0) onChangeIndex(activeIndex - 1);
  };
  const handleNext = () => {
    if (activeIndex !== null && activeIndex < photos.length - 1) onChangeIndex(activeIndex + 1);
  };

  return (
    <AnimatePresence>
      {isOpen && current && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex flex-col bg-[#1B1613]/95 text-white backdrop-blur-md"
          role="dialog"
          aria-modal="true"
        >
          {/* Top bar */}
          <div className="flex items-center justify-between px-4 py-3 sm:px-6">
            <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold tabular-nums">
              {activeIndex! + 1} / {photos.length}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label={t('part.closeLightbox')}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Image area */}
          <div
            className="relative flex flex-1 items-center justify-center overflow-hidden px-4 pb-6"
            onTouchStart={(e) => {
              touchStartX.current = e.touches[0].clientX;
            }}
            onTouchEnd={(e) => {
              if (touchStartX.current === null) return;
              const delta = e.changedTouches[0].clientX - touchStartX.current;
              touchStartX.current = null;
              if (delta > 50) handlePrev();
              else if (delta < -50) handleNext();
            }}
          >
            {activeIndex! > 0 && (
              <button
                type="button"
                onClick={handlePrev}
                aria-label={t('part.prevPhoto')}
                className="absolute left-3 top-1/2 z-10 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25 sm:flex"
              >
                <ChevronLeft className="h-6 w-6" />
              </button>
            )}

            <AnimatePresence mode="wait">
              <motion.div
                key={current.id}
                initial={{ opacity: 0.4, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0.4, scale: 0.98 }}
                transition={{ duration: 0.18 }}
                className="flex max-h-full max-w-full flex-col items-center justify-center"
              >
                {fullUrl || thumbFallback ? (
                  <img
                    src={fullUrl || thumbFallback || ''}
                    alt={current.caption || current.file_name}
                    className="max-h-[78svh] max-w-[92vw] rounded-xl object-contain shadow-2xl select-none"
                  />
                ) : (
                  <div className="flex h-48 w-64 items-center justify-center rounded-2xl bg-white/10 text-xs text-white/70">
                    {loading ? t('common.loading') : t('part.photoError')}
                  </div>
                )}

                {current.caption && (
                  <p className="mt-4 max-w-xl text-center text-sm leading-relaxed text-white/85">
                    {current.caption}
                  </p>
                )}
              </motion.div>
            </AnimatePresence>

            {activeIndex! < photos.length - 1 && (
              <button
                type="button"
                onClick={handleNext}
                aria-label={t('part.nextPhoto')}
                className="absolute right-3 top-1/2 z-10 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25 sm:flex"
              >
                <ChevronRight className="h-6 w-6" />
              </button>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
