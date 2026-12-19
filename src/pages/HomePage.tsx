import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowUpRight, Bike, CloudRain, Coffee, Cookie, Droplets, Flower2,
  Heart, Leaf, Soup, Sparkles, Sun, Umbrella, type LucideIcon,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  DoodleArrow,
  DoodleSparkle,
  DoodleSpiral,
  DoodleUnderline,
  TAPE_COLORS,
  WashiTape,
} from '../components/ScrapbookDoodles';

interface DeskPolaroid {
  id: string;
  key: string;
  month: string;
  date: string;
  bg: string;
  ink: string;
  icon: LucideIcon;
  accents: [LucideIcon, LucideIcon];
  sticker: string;
  tape: string;
  tilt: number;
  pos: { left?: string; right?: string; top?: string; bottom?: string };
}

const DESK_POLAROIDS: DeskPolaroid[] = [
  {
    id: 'p1',
    key: 'one',
    month: 'JAN',
    date: '01.14',
    bg: 'linear-gradient(155deg, #D8EEFF 0%, #96CAFF 100%)',
    ink: '#1E466E',
    icon: Umbrella,
    accents: [CloudRain, Droplets],
    sticker: '#F2F9FF',
    tape: TAPE_COLORS[0],
    tilt: -8,
    pos: { left: '4%', top: '16%' },
  },
  {
    id: 'p2',
    key: 'two',
    month: 'MAR',
    date: '03.22',
    bg: 'linear-gradient(155deg, #D6F8EB 0%, #8FDDC1 100%)',
    ink: '#1B5542',
    icon: Bike,
    accents: [Sun, Flower2],
    sticker: '#FFF6CB',
    tape: TAPE_COLORS[2],
    tilt: 7,
    pos: { right: '5%', top: '14%' },
  },
  {
    id: 'p3',
    key: 'three',
    month: 'AUG',
    date: '08.09',
    bg: 'linear-gradient(155deg, #FFE4D1 0%, #FFB78A 100%)',
    ink: '#6B3314',
    icon: Soup,
    accents: [Leaf, Sparkles],
    sticker: '#FFF0CC',
    tape: TAPE_COLORS[1],
    tilt: -6,
    pos: { right: '7%', bottom: '12%' },
  },
  {
    id: 'p4',
    key: 'four',
    month: 'NOV',
    date: '11.03',
    bg: 'linear-gradient(155deg, #F6DCFA 0%, #DF9FE6 100%)',
    ink: '#4E2054',
    icon: Coffee,
    accents: [Heart, Cookie],
    sticker: '#FFE5ED',
    tape: TAPE_COLORS[3],
    tilt: 8,
    pos: { left: '6%', bottom: '11%' },
  },
];

function PolaroidArt({ card }: { card: DeskPolaroid }) {
  const { icon: Icon, accents: [AccentTop, AccentBottom], sticker } = card;

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      <div className="absolute inset-0 bg-[radial-gradient(currentColor_0.7px,transparent_0.7px)] bg-[length:7px_7px] opacity-20" />
      <div className="absolute inset-[5%] rounded-[2px] border border-white/80" />
      <div className="absolute left-[23%] top-[22%] h-[56%] w-[54%] -rotate-12 rounded-[36%_55%_42%_50%] border border-dashed border-current opacity-35" />
      <div
        className="absolute left-[27%] top-[25%] grid aspect-square w-[46%] rotate-6 place-items-center rounded-[40%_48%_36%_52%] border-2 border-white/90 shadow-[0_3px_0_rgba(76,54,42,0.14)]"
        style={{ backgroundColor: sticker }}
      >
        <Icon className="h-[62%] w-[62%] -rotate-12" strokeWidth={1.65} />
      </div>
      <AccentTop className="absolute right-[12%] top-[13%] h-[22%] w-[22%] rotate-12 opacity-85" strokeWidth={1.5} />
      <AccentBottom className="absolute bottom-[13%] left-[12%] h-[20%] w-[20%] -rotate-12 opacity-85" strokeWidth={1.5} />
    </div>
  );
}

export function HomePage() {
  const { t, i18n } = useTranslation();
  const isZh = (i18n.language || 'en').startsWith('zh');
  const deskRef = useRef<HTMLDivElement>(null);
  const [zOrder, setZOrder] = useState<string[]>(['p1', 'p2', 'p3', 'p4', 'note1', 'stamp1']);

  const bringToFront = (id: string) => {
    setZOrder((prev) => [...prev.filter((item) => item !== id), id]);
  };
  const getZ = (id: string) => 10 + Math.max(0, zOrder.indexOf(id));

  return (
    <div
      ref={deskRef}
      className="relative flex min-h-svh w-full flex-col items-center justify-center overflow-hidden px-4 py-20 sm:px-6"
    >
      {/* Subtle decorative hand-drawn desk doodles */}
      <DoodleSparkle className="pointer-events-none absolute left-[24%] top-[18%] hidden h-6 w-6 text-[#FFD166] lg:block" />
      <DoodleSparkle className="pointer-events-none absolute bottom-[22%] right-[24%] hidden h-5 w-5 text-[#FF9EBA] lg:block" />
      <DoodleSpiral className="pointer-events-none absolute left-[21%] bottom-[26%] hidden h-14 w-14 text-[#B7A696]/55 lg:block" />
      <DoodleArrow className="pointer-events-none absolute right-[23%] top-[34%] hidden h-11 w-11 rotate-12 text-[#A08E7D]/60 lg:block" />

      {/* Desktop Draggable Polaroid Cards */}
      <div className="hidden lg:block">
        {DESK_POLAROIDS.map((card, idx) => (
          <motion.div
            key={card.id}
            drag
            dragConstraints={deskRef}
            dragMomentum={false}
            dragElastic={0.08}
            onPointerDown={() => bringToFront(card.id)}
            initial={{ opacity: 0, scale: 0.78, rotate: card.tilt * 1.4, y: 24 }}
            animate={{ opacity: 1, scale: 1, rotate: card.tilt, y: 0 }}
            transition={{ delay: 0.12 + idx * 0.08, type: 'spring', stiffness: 220, damping: 20 }}
            whileHover={{ scale: 1.05, rotate: card.tilt * 0.45 }}
            whileDrag={{ scale: 1.09, rotate: 0, cursor: 'grabbing' }}
            style={{
              position: 'absolute',
              ...card.pos,
              zIndex: getZ(card.id),
            }}
            className="polaroid w-[196px] cursor-grab select-none active:cursor-grabbing xl:w-[214px]"
          >
            {/* Washi tape pinned on top */}
            <WashiTape
              color={card.tape}
              className="mx-auto -mt-5 mb-2 w-20 -rotate-2"
            />
            <div
              className="relative flex aspect-[4/3.8] flex-col items-center justify-between overflow-hidden rounded-[3px] p-3.5 text-center"
              style={{ background: card.bg, color: card.ink }}
            >
              <PolaroidArt card={card} />
              <span className="relative self-start rounded-full bg-white/75 px-2 py-0.5 font-[var(--font-heading)] text-[10px] font-extrabold tracking-widest">
                {card.month}
              </span>
              <span className="relative self-end font-hand text-sm font-bold opacity-80">
                {card.date}.26
              </span>
            </div>
            <p className="mt-2.5 px-1 text-center font-hand text-lg font-semibold leading-tight text-[#43362C]">
              {t(`home.collage.${card.key}`)}
            </p>
          </motion.div>
        ))}

        {/* Draggable yellow sticky note */}
        <motion.div
          drag
          dragConstraints={deskRef}
          dragMomentum={false}
          onPointerDown={() => bringToFront('note1')}
          initial={{ opacity: 0, scale: 0.7, rotate: 8 }}
          animate={{ opacity: 1, scale: 1, rotate: 5 }}
          transition={{ delay: 0.48, type: 'spring', stiffness: 220, damping: 20 }}
          whileHover={{ scale: 1.05, rotate: 2 }}
          whileDrag={{ scale: 1.08, rotate: 0, cursor: 'grabbing' }}
          style={{ position: 'absolute', left: '16%', top: '44%', zIndex: getZ('note1') }}
          className="w-36 cursor-grab select-none rounded-sm border border-[#F0DC8A] bg-[#FFF4B8] p-3 text-center shadow-[0_12px_24px_-12px_rgba(74,54,36,0.28)]"
        >
          <span
            aria-hidden="true"
            className="mx-auto -mt-4 mb-1.5 block h-3 w-3 rounded-full bg-[#FF7655] shadow-sm ring-2 ring-white/80"
          />
          <p className="font-hand text-base font-bold leading-snug text-[#5A4614]">
            {isZh ? '不同的生活，\n同一段 2026 ✦' : 'different lives,\nsame 2026 ✦'}
          </p>
        </motion.div>

        {/* Draggable mini privacy stamp */}
        <motion.div
          drag
          dragConstraints={deskRef}
          dragMomentum={false}
          onPointerDown={() => bringToFront('stamp1')}
          initial={{ opacity: 0, scale: 0.7, rotate: -10 }}
          animate={{ opacity: 1, scale: 1, rotate: -7 }}
          transition={{ delay: 0.56, type: 'spring', stiffness: 220, damping: 20 }}
          whileHover={{ scale: 1.06, rotate: -3 }}
          whileDrag={{ scale: 1.09, rotate: 0, cursor: 'grabbing' }}
          style={{ position: 'absolute', right: '16%', top: '48%', zIndex: getZ('stamp1') }}
          className="sticker-pill cursor-grab select-none rounded-2xl bg-[#FAF0FC] px-3.5 py-2 text-center"
        >
          <p className="font-[var(--font-heading)] text-[10px] font-extrabold uppercase tracking-wider text-[#7B3587]">
            Public / Private
          </p>
          <p className="mt-0.5 font-hand text-sm font-bold text-[#61306A]">
            {isZh ? '你决定谁能看见' : 'your story, your call'}
          </p>
        </motion.div>
      </div>

      {/* Mobile playful mini polaroids tucked neatly above centerpiece */}
      <div className="mb-6 grid w-full max-w-[404px] grid-cols-4 items-center gap-2 sm:gap-3 lg:hidden">
        {DESK_POLAROIDS.map((card, idx) => (
          <motion.div
            key={card.id}
            initial={{ opacity: 0, y: 12, rotate: card.tilt }}
            animate={{ opacity: 1, y: idx % 2 === 1 ? -4 : 0, rotate: card.tilt * 0.75 }}
            transition={{ delay: 0.08 + idx * 0.07, duration: 0.4 }}
            whileTap={{ scale: 1.08, rotate: 0 }}
            className="polaroid min-w-0 !p-1 !pb-2 sm:!p-1.5"
          >
            <WashiTape color={card.tape} className="mx-auto -mt-2.5 mb-1 !h-2.5 w-1/2" />
            <div
              className="relative aspect-square overflow-hidden rounded-[2px]"
              style={{ background: card.bg, color: card.ink }}
            >
              <PolaroidArt card={card} />
            </div>
            <p className="mt-1 text-center font-[var(--font-heading)] text-[9px] leading-none font-bold tracking-widest text-[#43362C]">
              {card.month}
            </p>
          </motion.div>
        ))}
      </div>

      {/* Centerpiece Typography & Primary Entry */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-20 mx-auto flex max-w-xl flex-col items-center text-center"
      >
        {/* Washi-taped eyebrow label */}
        <div className="relative mb-3 inline-block -rotate-2">
          <WashiTape
            color="rgba(255, 214, 102, 0.78)"
            className="mx-auto px-5 py-1 !h-auto rounded-sm"
          />
          <span className="absolute inset-0 flex items-center justify-center whitespace-nowrap px-4 font-[var(--font-heading)] text-[11px] font-extrabold uppercase tracking-[0.2em] text-[#5E4309]">
            {t('home.eyebrow')}
          </span>
          {/* Invisible spacer to size tape to text */}
          <span className="invisible block px-4 py-1 font-[var(--font-heading)] text-[11px] font-extrabold uppercase tracking-[0.2em]">
            {t('home.eyebrow')}
          </span>
        </div>

        {/* Giant stamped 2026 */}
        <div className="relative inline-block">
          <h1 className="font-[var(--font-display)] text-[5.4rem] font-bold leading-[0.88] tracking-tight text-[#2A211B] drop-shadow-[0_4px_0_rgba(255,253,248,0.9)] sm:text-[7.8rem] lg:text-[9rem]">
            {t('home.year')}
          </h1>

          {/* Tilted sticker badge overlapping corner */}
          <span className="sticker-pill animate-wiggle absolute -right-4 -top-2 inline-flex rotate-12 items-center rounded-full bg-[#FFD166] px-3 py-1 font-[var(--font-heading)] text-[11px] font-extrabold uppercase tracking-wider text-[#4A3306] sm:-right-8 sm:top-1 sm:px-3.5 sm:text-xs">
            {isZh ? '我们的' : 'OUR YEAR'}
          </span>

          {/* Hand-drawn underline */}
          <DoodleUnderline className="mx-auto -mt-1 h-4 w-[82%] text-[#FF7655]/85 sm:h-5" />
        </div>

        {/* Warm editorial headline */}
        <p className="mt-5 font-[var(--font-heading)] text-xl font-bold leading-snug text-[#2A211B] sm:text-2xl lg:text-[1.75rem]">
          {t('home.headline')}
        </p>

        <p className="mt-2.5 max-w-md text-sm leading-relaxed text-[#64564A] sm:text-base">
          {t('home.subheadline')}
        </p>

        {/* Primary tactile entry CTA */}
        <div className="mt-8 flex flex-col items-center gap-3.5">
          <Link
            to="/year"
            className="stamp-btn group inline-flex items-center gap-2.5 rounded-full border-2 border-[#FFFDF8] bg-[#2A211B] px-8 py-4 text-base font-bold text-[#FDF8F0] sm:text-lg"
          >
            <span>{t('home.enterCta')}</span>
            <ArrowUpRight className="h-5 w-5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
          </Link>

          <Link
            to="/new"
            className="font-hand text-2xl font-bold text-[#D95333] underline decoration-[#FFB49E] decoration-2 underline-offset-4 transition hover:text-[#B93F21]"
          >
            {isZh ? '+ 直接留下我的记忆' : '+ or leave a memory'}
          </Link>
        </div>

        {/* Playful drag hint on desktop */}
        <p className="mt-8 hidden font-hand text-lg font-semibold text-[#9A8978] lg:block">
          {isZh ? '小彩蛋：四周的拍立得可以随意拖动摆弄 ✦' : 'psst — drag the polaroids around ✦'}
        </p>
      </motion.div>

      {/* Whisper-quiet canvas bottom links — NO heavy footer */}
      <div className="absolute inset-x-0 bottom-5 z-20 flex items-center justify-center gap-4 text-xs font-semibold text-[#8C7B6E]">
        <Link to="/rules" className="underline decoration-[#D7C8B5] underline-offset-4 transition hover:text-[#2A211B]">
          {t('nav.rules')}
        </Link>
        <span aria-hidden="true" className="opacity-40">·</span>
        <Link to="/admin" className="transition hover:text-[#7B3587]">
          {t('nav.admin')}
        </Link>
      </div>
    </div>
  );
}
