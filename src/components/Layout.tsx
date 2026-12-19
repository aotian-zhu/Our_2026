import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { BookOpen, MoreHorizontal, Plus, ShieldCheck, Sparkles, UserRound } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { LanguageSwitcher } from './LanguageSwitcher';
import { NicknameModal } from './NicknameModal';
import { useAuth } from '../contexts/AuthContext';

export function Layout({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const location = useLocation();
  const { profile, isAdmin, openNicknameEditor } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const isHome = location.pathname === '/';
  const isFormPage = location.pathname === '/new' || location.pathname.endsWith('/edit');

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  return (
    <div className="relative flex min-h-svh flex-col">
      {/* Ultra-minimal floating corner pills — NO heavy navbar */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-30 flex items-center justify-between px-4 py-4 sm:px-6 sm:py-5">
        {/* Top-left stamp home pill */}
        <Link
          to="/"
          className="pointer-events-auto sticker-pill group flex items-center gap-2 rounded-full py-1.5 pl-1.5 pr-3.5 text-[#2A211B] transition hover:-rotate-2 hover:scale-[1.03]"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-[#FF8C6B] via-[#FFD166] to-[#72B8FA] font-[var(--font-display)] text-[11px] font-bold text-[#2A211B] shadow-inner">
            26
          </span>
          <span className="font-[var(--font-display)] text-sm font-bold tracking-tight sm:text-[15px]">
            {t('app.name')}
          </span>
        </Link>

        {/* Top-right compact floating pills */}
        <div className="pointer-events-auto flex items-center gap-2">
          {!isHome && (
            <Link
              to="/year"
              className="sticker-pill hidden items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold text-[#2A211B] transition hover:rotate-1 hover:scale-[1.03] sm:inline-flex"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#FF7655]" />
              <span>{t('nav.yearSpace')}</span>
            </Link>
          )}

          {profile?.display_name && (
            <button
              type="button"
              onClick={openNicknameEditor}
              title={t('nickname.editNickname')}
              className="sticker-pill hidden items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-[#5A4C40] transition hover:scale-[1.03] md:inline-flex"
            >
              <UserRound className="h-3.5 w-3.5 text-[#FF7655]" />
              <span className="max-w-[84px] truncate">{profile.display_name}</span>
            </button>
          )}

          <div className="sticker-pill rounded-full">
            <LanguageSwitcher compact />
          </div>

          {/* Overflow paper-tag menu */}
          <div ref={menuRef} className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label={t('nav.menu')}
              aria-expanded={menuOpen}
              className="sticker-pill flex h-9 w-9 items-center justify-center rounded-full text-[#3C3128] transition hover:scale-105"
            >
              <MoreHorizontal className="h-4.5 w-4.5" />
            </button>

            <AnimatePresence>
              {menuOpen && (
                <motion.div
                  initial={{ opacity: 0, y: -6, scale: 0.94, rotate: 2 }}
                  animate={{ opacity: 1, y: 0, scale: 1, rotate: -1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.95 }}
                  transition={{ duration: 0.16 }}
                  className="soft-card absolute right-0 mt-2.5 w-52 overflow-hidden rounded-2xl p-2"
                >
                  <Link
                    to="/year"
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-[#2A211B] transition hover:bg-[#F7F0E3]"
                  >
                    <Sparkles className="h-4 w-4 text-[#FF7655]" />
                    {t('nav.yearSpace')}
                  </Link>
                  <Link
                    to="/rules"
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-[#2A211B] transition hover:bg-[#F7F0E3]"
                  >
                    <BookOpen className="h-4 w-4 text-[#4C98E0]" />
                    {t('nav.rules')}
                  </Link>
                  {profile?.display_name && (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        openNicknameEditor();
                      }}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-[#2A211B] transition hover:bg-[#F7F0E3]"
                    >
                      <UserRound className="h-4 w-4 text-[#E55A38]" />
                      <span className="truncate">{profile.display_name}</span>
                    </button>
                  )}
                  <div className="my-1.5 border-t border-dashed border-[#E3D6C3]" />
                  <Link
                    to="/admin"
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[#8C7B6E] transition hover:bg-[#FAF0FC] hover:text-[#7B3587]"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    {isAdmin ? t('nav.adminDashboard') : t('nav.admin')}
                  </Link>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* Main immersive canvas */}
      <main className={`flex-1 ${isHome ? '' : 'pt-18 sm:pt-20'}`}>{children}</main>

      {/* Floating sticker FAB for leaving a memory (hidden on home & form pages) */}
      {!isHome && !isFormPage && (
        <div className="pointer-events-none fixed bottom-5 right-5 z-30 sm:bottom-7 sm:right-7">
          <Link
            to={
              location.pathname.startsWith('/month/')
                ? `/new?month=${location.pathname.split('/')[2]}`
                : '/new'
            }
            className="stamp-btn-coral pointer-events-auto inline-flex items-center gap-2 rounded-full border-2 border-[#FFFDF8] bg-[#FF7655] px-5 py-3 text-sm font-bold text-white"
          >
            <Plus className="h-4.5 w-4.5 stroke-[2.8]" />
            <span>{t('nav.leaveMemory')}</span>
          </Link>
        </div>
      )}

      <NicknameModal />
    </div>
  );
}
