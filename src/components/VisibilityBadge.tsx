import { Globe2, Lock } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { Visibility } from '../types/database';

interface VisibilityBadgeProps {
  visibility: Visibility;
  size?: 'sm' | 'md';
}

export function VisibilityBadge({ visibility, size = 'sm' }: VisibilityBadgeProps) {
  const { t } = useTranslation();
  const isPrivate = visibility === 'PRIVATE';

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full font-semibold ${
        size === 'sm' ? 'px-2.5 py-0.5 text-[11px]' : 'px-3 py-1 text-xs'
      } ${
        isPrivate
          ? 'border border-[#E7C9EE] bg-[#FAF0FC] text-[#7B3587]'
          : 'border border-[#C9E9DC] bg-[#EEFAF5] text-[#1F6A50]'
      }`}
    >
      {isPrivate ? (
        <Lock className={size === 'sm' ? 'h-3 w-3' : 'h-3.5 w-3.5'} />
      ) : (
        <Globe2 className={size === 'sm' ? 'h-3 w-3' : 'h-3.5 w-3.5'} />
      )}
      <span>{t(`visibility.${visibility}`)}</span>
    </span>
  );
}
