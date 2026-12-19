import { useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, Plus, ShieldCheck, UserRound, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { LanguageSwitcher } from './LanguageSwitcher';
import { NicknameModal } from './NicknameModal';
import { useAuth } from '../contexts/AuthContext';

export function Layout({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const location = useLocation();
  const { profile, isAdmin, openNicknameEditor } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isActive = (path: string) =>
    path === '/' ? location.pathname === '/' : location.pathname.startsWith(path);

  return (
    <div className="flex min-h-svh flex-col">
      <header className="sticky top-0 z-30 border-b border-[#EDE3D5]/80 bg-[#FDF8F0]/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          {/* Brand */}
          <Link
            to="/"
            className="flex shrink-0 items-center gap-2.5 text-[#2B231D] transition hover:opacity-85"
          >
            <span className="relative flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-[#FF8E6E] via-[#FFD166] to-[#72B8FF] font-[var(--font-display)] text-xs font-bold text-[#2B231D] shadow-sm">
              26
            </span>
            <span className="font-[var(--font-display)] text-lg font-bold tracking-tight sm:text-xl">
              {t('app.name')}
            </span>
          </Link>

          {/* Desktop nav */}
          <nav className="hidden items-center gap-1 md:flex">
            <Link
              to="/year"
              className={`rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${
                isActive('/year') || isActive('/month')
                  ? 'bg-[#FFEFE6] text-[#C84E2F]'
                  : 'text-[#5A4E43] hover:bg-[#F3EBE0] hover:text-[#2B231D]'
              }`}
            >
              {t('nav.yearSpace')}
            </Link>
            <Link
              to="/rules"
              className={`rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${
                isActive('/rules')
                  ? 'bg-[#FFEFE6] text-[#C84E2F]'
                  : 'text-[#5A4E43] hover:bg-[#F3EBE0] hover:text-[#2B231D]'
              }`}
            >
              {t('nav.rules')}
            </Link>
            {isAdmin && (
              <Link
                to="/admin"
                className={`flex items-center gap-1 rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${
                  isActive('/admin')
                    ? 'bg-[#F5E8FA] text-[#7B3587]'
                    : 'text-[#7B3587] hover:bg-[#F5E8FA]'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                {t('nav.adminDashboard')}
              </Link>
            )}
          </nav>

          {/* Right actions */}
          <div className="flex items-center gap-2">
            {profile?.display_name && (
              <button
                type="button"
                onClick={openNicknameEditor}
                title={t('nickname.editNickname')}
                className="hidden items-center gap-1.5 rounded-full border border-[#E6DAC8] bg-[#FFFDF9] px-3 py-1.5 text-xs font-semibold text-[#5A4E43] transition hover:bg-white sm:inline-flex"
              >
                <UserRound className="h-3.5 w-3.5 text-[#FF7A59]" />
                <span className="max-w-[96px] truncate">{profile.display_name}</span>
              </button>
            )}
            <LanguageSwitcher compact />
            <Link
              to="/new"
              className="hidden items-center gap-1.5 rounded-full bg-[#FF7A59] px-4 py-2 text-sm font-bold text-white shadow-sm transition hover:bg-[#E85E3D] sm:inline-flex"
            >
              <Plus className="h-4 w-4" />
              <span>{t('nav.leaveMemory')}</span>
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={t('nav.menu')}
              aria-expanded={mobileMenuOpen}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E6DAC8] bg-[#FFFDF9] text-[#3C3128] md:hidden"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile drawer */}
        {mobileMenuOpen && (
          <div className="border-t border-[#EDE3D5] bg-[#FFFDF9] px-4 py-3 md:hidden">
            <div className="flex flex-col gap-1.5">
              <Link
                to="/year"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-2xl px-4 py-2.5 text-sm font-semibold text-[#2B231D] hover:bg-[#F7F0E4]"
              >
                {t('nav.yearSpace')}
              </Link>
              <Link
                to="/new"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-2 rounded-2xl bg-[#FF7A59] px-4 py-2.5 text-sm font-bold text-white"
              >
                <Plus className="h-4 w-4" />
                {t('nav.leaveMemory')}
              </Link>
              <Link
                to="/rules"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-2xl px-4 py-2.5 text-sm font-semibold text-[#2B231D] hover:bg-[#F7F0E4]"
              >
                {t('nav.rules')}
              </Link>
              {profile?.display_name && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    openNicknameEditor();
                  }}
                  className="flex items-center gap-2 rounded-2xl px-4 py-2.5 text-left text-sm font-semibold text-[#5A4E43] hover:bg-[#F7F0E4]"
                >
                  <UserRound className="h-4 w-4 text-[#FF7A59]" />
                  <span>
                    {profile.display_name} · {t('nickname.editNickname')}
                  </span>
                </button>
              )}
              <Link
                to="/admin"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-medium text-[#7A6A5B] hover:bg-[#F7F0E4]"
              >
                <ShieldCheck className="h-4 w-4" />
                {isAdmin ? t('nav.adminDashboard') : t('nav.admin')}
              </Link>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="mt-16 border-t border-[#EAE0D1]/90 bg-[#F9F2E7]/65 py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-center text-xs text-[#7D6E60] sm:flex-row sm:px-6 sm:text-left">
          <div>
            <p className="font-[var(--font-display)] text-sm font-bold text-[#3C3128]">
              {t('app.name')} — {t('app.tagline')}
            </p>
            <p className="mt-1">{t('app.footerNote')}</p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-4 font-semibold">
            <Link to="/year" className="hover:text-[#2B231D]">
              {t('nav.yearSpace')}
            </Link>
            <Link to="/new" className="hover:text-[#2B231D]">
              {t('nav.leaveMemory')}
            </Link>
            <Link to="/rules" className="hover:text-[#2B231D]">
              {t('nav.rules')}
            </Link>
            <Link to="/admin" className="text-[#9E8F81] hover:text-[#2B231D]">
              {isAdmin ? t('nav.adminDashboard') : t('nav.admin')}
            </Link>
          </div>
        </div>
      </footer>

      <NicknameModal />
    </div>
  );
}
