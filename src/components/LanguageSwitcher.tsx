import { Globe } from 'lucide-react';
import { useState, useRef, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { LANGUAGE_STORAGE_KEY, SUPPORTED_LANGUAGES } from '../i18n';

export function LanguageSwitcher({ compact = false }: { compact?: boolean }) {
  const { i18n, t } = useTranslation();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const currentCode = (i18n.language || 'en').slice(0, 2);
  const current =
    SUPPORTED_LANGUAGES.find((l) => l.code === currentCode) ?? SUPPORTED_LANGUAGES[0];

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const handleSelect = (code: string) => {
    void i18n.changeLanguage(code);
    try {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, code);
    } catch {
      // ignore storage errors
    }
    setOpen(false);
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={t('nav.language')}
        aria-expanded={open}
        className="flex items-center gap-1.5 rounded-full border border-[#E6DAC8] bg-[#FFFDF9]/90 px-3 py-1.5 text-xs font-semibold text-[#3C3128] transition hover:border-[#D5C3AA] hover:bg-white sm:text-sm"
      >
        <Globe className="h-3.5 w-3.5 text-[#7A6A5B]" />
        <span>{compact ? current.code.toUpperCase() : current.nativeLabel}</span>
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 z-40 mt-2 min-w-[140px] overflow-hidden rounded-2xl border border-[#E9DFD1] bg-[#FFFDF9] p-1.5 shadow-xl"
        >
          {SUPPORTED_LANGUAGES.map((lang) => {
            const active = lang.code === current.code;
            return (
              <button
                key={lang.code}
                type="button"
                role="menuitem"
                onClick={() => handleSelect(lang.code)}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm transition ${
                  active
                    ? 'bg-[#FFEFE8] font-semibold text-[#C84E2F]'
                    : 'text-[#3C3128] hover:bg-[#F7F0E4]'
                }`}
              >
                <span>{lang.nativeLabel}</span>
                {active && <span className="h-1.5 w-1.5 rounded-full bg-[#FF7A59]" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
