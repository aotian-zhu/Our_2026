import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Expand } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useSignedUrlMap } from '../hooks/useSignedUrl';
import type { MediaRow } from '../types/database';
import { Lightbox } from './Lightbox';

interface PhotoCarouselProps {
  photos: MediaRow[];
  accentColor?: string;
}

/**
 * The single unified card-stack horizontal swipe carousel for Our 2026.
 * Features:
 *  - Large active photo card with the next photo visibly peeking behind/beside it.
 *  - Mobile touch swipe & desktop mouse drag + arrow buttons.
 *  - Photo counter (e.g. "1 / 12") + lightweight progress bar.
 *  - Click active card to open fullscreen Lightbox with full-res loading.
 *  - Keeps natural aspect ratio (object-cover inside generous frame OR object-contain on lightbox).
 */
export function PhotoCarousel({ photos, accentColor = '#FF7A59' }: PhotoCarouselProps) {
  const { t } = useTranslation();
  const [activeIndex, setActiveIndex] = useState(0);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const pointerStartX = useRef<number | null>(null);
  const pointerMoved = useRef(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Batch-resolve thumbnails for quick smooth swiping (adjacent full-res loads lazily in Lightbox)
  const pathsToResolve = photos.map((p) => p.thumb_path || p.storage_path);
  const { urlMap, loading } = useSignedUrlMap(pathsToResolve);

  useEffect(() => {
    if (activeIndex >= photos.length) {
      setActiveIndex(Math.max(0, photos.length - 1));
    }
  }, [activeIndex, photos.length]);

  // Preload adjacent images silently for buttery transitions
  useEffect(() => {
    const adjacent = [photos[activeIndex - 1], photos[activeIndex + 1]].filter(Boolean);
    for (const p of adjacent) {
      const url = urlMap.get(p.thumb_path || p.storage_path);
      if (url) {
        const img = new Image();
        img.src = url;
      }
    }
  }, [activeIndex, photos, urlMap]);

  if (photos.length === 0) return null;

  const total = photos.length;
  const current = photos[activeIndex];
  const progressPct = ((activeIndex + 1) / total) * 100;

  const goTo = (idx: number) => {
    setActiveIndex(Math.max(0, Math.min(total - 1, idx)));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    pointerStartX.current = e.clientX;
    pointerMoved.current = false;
    setIsDragging(true);
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerStartX.current === null) return;
    const dx = e.clientX - pointerStartX.current;
    if (Math.abs(dx) > 6) pointerMoved.current = true;
    // Resist edge over-drag softly
    const atStart = activeIndex === 0 && dx > 0;
    const atEnd = activeIndex === total - 1 && dx < 0;
    setDragOffset(atStart || atEnd ? dx * 0.3 : dx);
  };

  const handlePointerUp = () => {
    if (pointerStartX.current === null) return;
    const threshold = 55;
    if (dragOffset < -threshold && activeIndex < total - 1) {
      goTo(activeIndex + 1);
    } else if (dragOffset > threshold && activeIndex > 0) {
      goTo(activeIndex - 1);
    }
    pointerStartX.current = null;
    setIsDragging(false);
    setDragOffset(0);
  };

  const handleCardClick = () => {
    if (!pointerMoved.current) {
      setLightboxIndex(activeIndex);
    }
  };

  // Show active card plus up to 2 peeking cards on the right
  const visibleCards = photos
    .map((photo, index) => ({ photo, index, offset: index - activeIndex }))
    .filter(({ offset }) => offset >= -1 && offset <= 2);

  return (
    <div className="w-full">
      {/* Header row with counter & desktop controls */}
      <div className="mb-3 flex items-center justify-between px-1">
        <div className="flex items-center gap-2.5">
          <span className="rounded-full bg-[#2B231D] px-3 py-1 text-xs font-bold tabular-nums text-white">
            {activeIndex + 1} / {total}
          </span>
          {total > 1 && (
            <span className="text-xs font-medium text-[#8C7B6E]">{t('part.swipeHint')}</span>
          )}
        </div>

        {total > 1 && (
          <div className="hidden items-center gap-1.5 sm:flex">
            <button
              type="button"
              onClick={() => goTo(activeIndex - 1)}
              disabled={activeIndex === 0}
              aria-label={t('part.prevPhoto')}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E4D8C7] bg-[#FFFDF9] text-[#3C3128] transition hover:bg-white disabled:opacity-35"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => goTo(activeIndex + 1)}
              disabled={activeIndex === total - 1}
              aria-label={t('part.nextPhoto')}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E4D8C7] bg-[#FFFDF9] text-[#3C3128] transition hover:bg-white disabled:opacity-35"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      {/* Stacked horizontal peek stage */}
      <div
        ref={containerRef}
        onPointerDown={total > 1 ? handlePointerDown : undefined}
        onPointerMove={total > 1 ? handlePointerMove : undefined}
        onPointerUp={total > 1 ? handlePointerUp : undefined}
        onPointerCancel={total > 1 ? handlePointerUp : undefined}
        className={`relative mx-auto w-full touch-pan-y select-none overflow-hidden py-3 ${
          total > 1 ? 'cursor-grab active:cursor-grabbing' : ''
        }`}
      >
        <div
          className={`relative h-[360px] sm:h-[460px] md:h-[520px] ${
            total > 1 ? 'w-[86%] sm:w-[82%]' : 'w-full'
          }`}
        >
          {visibleCards.map(({ photo, index, offset }) => {
            const url = urlMap.get(photo.thumb_path || photo.storage_path);
            const isActive = offset === 0;

            let translateX = offset * 14;
            if (offset > 0) translateX = offset * 28;
            if (offset < 0) translateX = -108;

            const scale = isActive ? 1 : offset > 0 ? 1 - offset * 0.055 : 0.96;
            const rotate = isActive ? 0 : offset > 0 ? offset * 2.1 : -2;
            const zIndex = isActive ? 20 : offset > 0 ? 15 - offset : 5;
            const opacity = offset < 0 ? 0 : offset === 0 ? 1 : Math.max(0.55, 1 - offset * 0.22);

            const dragShift = isActive ? dragOffset : offset === 1 ? dragOffset * 0.25 : 0;

            return (
              <motion.div
                key={photo.id}
                animate={{
                  x: `calc(${translateX}% + ${dragShift}px)`,
                  scale,
                  rotate,
                  opacity,
                }}
                transition={
                  isDragging
                    ? { duration: 0 }
                    : { type: 'spring', stiffness: 320, damping: 30, mass: 0.8 }
                }
                style={{ zIndex }}
                onClick={isActive ? handleCardClick : () => goTo(index)}
                className="absolute inset-0 overflow-hidden rounded-[8px] border-[10px] border-b-[26px] border-[#FFFDF8] bg-[#F2EAE0] shadow-[0_20px_42px_-16px_rgba(43,35,29,0.34)]"
              >
                {url ? (
                  <img
                    src={url}
                    alt={photo.caption || photo.file_name}
                    draggable={false}
                    className="h-full w-full object-contain bg-[#241E1A]/5"
                    style={{
                      objectFit:
                        photo.width && photo.height && Math.abs(photo.width / photo.height - 1.2) < 0.7
                          ? 'cover'
                          : 'contain',
                      backgroundColor: '#F5EEE4',
                    }}
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-xs font-medium text-[#8C7B6E]">
                    {loading ? t('common.loading') : t('part.photoError')}
                  </div>
                )}

                {isActive && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setLightboxIndex(activeIndex);
                    }}
                    aria-label={t('part.viewFullscreen')}
                    className="absolute bottom-3.5 right-3.5 flex h-9 w-9 items-center justify-center rounded-full bg-[#2B231D]/65 text-white backdrop-blur-sm transition hover:bg-[#2B231D]/85"
                  >
                    <Expand className="h-4 w-4" />
                  </button>
                )}
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* Caption for active photo */}
      {current?.caption && (
        <p className="mt-2 px-1 text-sm leading-relaxed text-[#5A4E43]">{current.caption}</p>
      )}

      {/* Lightweight progress bar */}
      {total > 1 && (
        <div className="mt-3 px-1">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#EAE0D2]">
            <motion.div
              className="h-full rounded-full"
              style={{ backgroundColor: accentColor }}
              animate={{ width: `${progressPct}%` }}
              transition={{ duration: 0.25 }}
            />
          </div>
        </div>
      )}

      {/* Fullscreen Lightbox */}
      <Lightbox
        photos={photos}
        activeIndex={lightboxIndex}
        onChangeIndex={(i) => {
          setLightboxIndex(i);
          setActiveIndex(i);
        }}
        onClose={() => setLightboxIndex(null)}
      />
    </div>
  );
}
