import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, Lock, Plus, Sparkles, Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ConfigBanner } from '../components/ConfigBanner';

const COLLAGE_CARDS = [
  {
    key: 'one',
    month: 'JAN',
    gradient: 'linear-gradient(135deg, #D6ECFF 0%, #99CCFF 100%)',
    ink: '#1F4970',
    rotate: '-5deg',
    emoji: '☔',
    delay: 0.08,
  },
  {
    key: 'two',
    month: 'MAR',
    gradient: 'linear-gradient(135deg, #D6F7EA 0%, #8FDDC1 100%)',
    ink: '#1B5542',
    rotate: '4deg',
    emoji: '🚲',
    delay: 0.16,
  },
  {
    key: 'three',
    month: 'AUG',
    gradient: 'linear-gradient(135deg, #FFE4D1 0%, #FFB88C 100%)',
    ink: '#6B3314',
    rotate: '-3deg',
    emoji: '🍜',
    delay: 0.24,
  },
  {
    key: 'four',
    month: 'NOV',
    gradient: 'linear-gradient(135deg, #F6DDF8 0%, #E1A9E6 100%)',
    ink: '#4E2054',
    rotate: '5deg',
    emoji: '☕',
    delay: 0.32,
  },
];

export function HomePage() {
  const { t } = useTranslation();

  return (
    <div className="mx-auto max-w-6xl px-4 pb-12 pt-8 sm:px-6 sm:pt-14">
      <ConfigBanner />

      {/* Hero Section */}
      <section className="relative grid items-center gap-12 lg:grid-cols-12 lg:gap-10">
        {/* Decorative background bubbles */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-16 -top-10 h-44 w-44 rounded-full bg-[#FFE699]/40 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 top-10 h-52 w-52 rounded-full bg-[#FFB5C8]/35 blur-3xl"
        />

        {/* Copy Column */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="relative z-10 text-center lg:col-span-7 lg:text-left"
        >
          <p className="inline-flex items-center gap-2 rounded-full border border-[#E8D8C3] bg-[#FFFDF9]/90 px-4 py-1.5 font-[var(--font-heading)] text-xs font-bold uppercase tracking-[0.18em] text-[#B85838] shadow-xs">
            <span className="h-2 w-2 rounded-full bg-[#FF7A59]" />
            {t('home.eyebrow')}
          </p>

          <h1 className="mt-5 font-[var(--font-display)] text-7xl font-bold leading-[0.95] tracking-tight text-[#2B231D] sm:text-8xl lg:text-[7.2rem]">
            {t('home.year')}
          </h1>

          <p className="mt-4 font-[var(--font-heading)] text-2xl font-bold leading-snug text-[#2B231D] sm:text-3xl">
            {t('home.headline')}
          </p>

          <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-[#6C5F54] sm:text-lg lg:mx-0">
            {t('home.subheadline')}
          </p>

          <div className="mt-8 flex flex-col items-center gap-3 sm:flex-row sm:justify-center lg:justify-start">
            <Link
              to="/year"
              className="group inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#2B231D] px-7 py-3.5 text-base font-bold text-[#FDF8F0] shadow-[0_14px_26px_-12px_rgba(43,35,29,0.5)] transition hover:-translate-y-0.5 hover:bg-[#3F342B] sm:w-auto"
            >
              <span>{t('home.enterCta')}</span>
              <ArrowRight className="h-4.5 w-4.5 transition group-hover:translate-x-0.5" />
            </Link>

            <Link
              to="/new"
              className="inline-flex w-full items-center justify-center gap-2 rounded-full border-2 border-[#FF7A59] bg-[#FFFDF9] px-7 py-3.5 text-base font-bold text-[#D85A3A] transition hover:-translate-y-0.5 hover:bg-[#FFF2EB] sm:w-auto"
            >
              <Plus className="h-4.5 w-4.5" />
              <span>{t('home.shareCta')}</span>
            </Link>
          </div>

          <div className="mt-5">
            <Link
              to="/rules"
              className="text-xs font-semibold text-[#8C7B6E] underline decoration-[#D8CBB8] underline-offset-4 transition hover:text-[#2B231D]"
            >
              {t('home.rulesLink')}
            </Link>
          </div>
        </motion.div>

        {/* Interactive Keepsake Collage Column */}
        <div className="relative mx-auto w-full max-w-md lg:col-span-5">
          <div className="grid grid-cols-2 gap-4 sm:gap-5">
            {COLLAGE_CARDS.map((card, i) => (
              <motion.div
                key={card.key}
                initial={{ opacity: 0, y: 20, scale: 0.92 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ delay: card.delay, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                whileHover={{ scale: 1.05, rotate: 0, zIndex: 20 }}
                style={{ rotate: card.rotate }}
                className={`relative rounded-[26px] border-[3px] border-[#FFFDF9] p-3 shadow-[0_18px_36px_-18px_rgba(43,35,29,0.28)] transition-shadow ${
                  i % 2 === 1 ? 'mt-6' : ''
                }`}
              >
                <div
                  className="flex aspect-[4/4.2] flex-col items-center justify-between rounded-[18px] p-4 text-center"
                  style={{ background: card.gradient, color: card.ink }}
                >
                  <span className="self-start rounded-full bg-white/60 px-2.5 py-0.5 font-[var(--font-heading)] text-[10px] font-extrabold tracking-widest">
                    {card.month}
                  </span>
                  <span className="text-4xl sm:text-5xl" aria-hidden="true">
                    {card.emoji}
                  </span>
                  <span className="text-xs font-bold leading-tight">
                    {t(`home.collage.${card.key}`)}
                  </span>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Three Core Ideas */}
      <section className="mt-20 grid gap-5 sm:grid-cols-3">
        <div className="soft-card rounded-3xl p-6">
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[#ECFAF4] text-[#2E8B6E]">
            <Users className="h-5 w-5" />
          </span>
          <h2 className="mt-4 font-[var(--font-heading)] text-lg font-bold text-[#2B231D]">
            {t('home.pillars.independentTitle')}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#6C5F54]">
            {t('home.pillars.independentBody')}
          </p>
        </div>

        <div className="soft-card rounded-3xl p-6">
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[#FFF6DC] text-[#B88612]">
            <Sparkles className="h-5 w-5" />
          </span>
          <h2 className="mt-4 font-[var(--font-heading)] text-lg font-bold text-[#2B231D]">
            {t('home.pillars.noSignupTitle')}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#6C5F54]">
            {t('home.pillars.noSignupBody')}
          </p>
        </div>

        <div className="soft-card rounded-3xl p-6">
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[#F6ECFA] text-[#7B3587]">
            <Lock className="h-5 w-5" />
          </span>
          <h2 className="mt-4 font-[var(--font-heading)] text-lg font-bold text-[#2B231D]">
            {t('home.pillars.privacyTitle')}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#6C5F54]">
            {t('home.pillars.privacyBody')}
          </p>
        </div>
      </section>
    </div>
  );
}
