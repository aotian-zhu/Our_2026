import { Wrench } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { isSupabaseConfigured } from '../lib/supabase';

export function ConfigBanner() {
  const { t } = useTranslation();
  if (isSupabaseConfigured) return null;

  return (
    <div className="mx-auto mb-5 max-w-3xl -rotate-[0.4deg] rounded-xl border border-[#E7C98F] bg-[#FFF6DC]/95 px-4 py-2.5 text-xs text-[#6B4A14] shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Wrench className="h-3.5 w-3.5 shrink-0 text-[#B87A19]" />
          <span className="font-bold">{t('config.title')}</span>
          <span className="hidden text-[#7F5C24] sm:inline">— {t('config.body')}</span>
        </div>
        <Link
          to="/rules"
          className="shrink-0 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-bold text-[#7A5112] hover:bg-white"
        >
          {t('config.link')}
        </Link>
      </div>
    </div>
  );
}
