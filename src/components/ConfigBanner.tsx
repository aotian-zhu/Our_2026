import { Wrench } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { isSupabaseConfigured } from '../lib/supabase';

export function ConfigBanner() {
  const { t } = useTranslation();
  if (isSupabaseConfigured) return null;

  return (
    <div className="mx-auto mb-6 max-w-4xl rounded-2xl border border-[#F2D3A0] bg-[#FFF8E8] px-4 py-3.5 text-sm text-[#6B4A14] shadow-sm">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2.5">
          <Wrench className="mt-0.5 h-4 w-4 shrink-0 text-[#B87A19]" />
          <div>
            <p className="font-semibold">{t('config.title')}</p>
            <p className="mt-0.5 text-xs leading-relaxed text-[#7F5C24]">{t('config.body')}</p>
          </div>
        </div>
        <Link
          to="/rules"
          className="shrink-0 self-start rounded-full border border-[#E5C184] bg-white px-3 py-1.5 text-xs font-semibold text-[#7A5112] transition hover:bg-[#FFF3D6] sm:self-center"
        >
          {t('config.link')}
        </Link>
      </div>
    </div>
  );
}
