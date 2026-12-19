import { Link } from 'react-router-dom';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface RuleItem {
  title: string;
  body: string;
}

const ITEM_COLORS = [
  '#EAF4FF',
  '#FFF0F4',
  '#ECFAF4',
  '#FFF9E0',
  '#FFF2EA',
  '#F4F0FF',
  '#EBF9FB',
];

export function RulesPage() {
  const { t } = useTranslation();
  const items = t('rules.items', { returnObjects: true }) as RuleItem[];

  return (
    <div className="mx-auto max-w-3xl px-4 pb-20 pt-8 sm:px-6 sm:pt-12">
      <div className="text-center">
        <p className="font-[var(--font-heading)] text-xs font-extrabold uppercase tracking-[0.2em] text-[#D85A3A]">
          {t('rules.eyebrow')}
        </p>
        <h1 className="mt-2 font-[var(--font-display)] text-3xl font-bold tracking-tight text-[#2B231D] sm:text-5xl">
          {t('rules.title')}
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-[#6C5F54] sm:text-base">
          {t('rules.subtitle')}
        </p>
      </div>

      <div className="mt-10 space-y-4">
        {Array.isArray(items) &&
          items.map((item, idx) => (
            <div
              key={idx}
              style={{ transform: `rotate(${idx % 2 === 0 ? -0.5 : 0.6}deg)` }}
              className="soft-card relative flex gap-4 rounded-2xl p-5 sm:p-6"
            >
              <span
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-white font-hand text-xl font-bold text-[#2B231D] shadow-xs"
                style={{ backgroundColor: ITEM_COLORS[idx % ITEM_COLORS.length] }}
              >
                {idx + 1}
              </span>
              <div>
                <h2 className="font-[var(--font-heading)] text-base font-bold text-[#2B231D] sm:text-lg">
                  {item.title}
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-[#6C5F54]">{item.body}</p>
              </div>
            </div>
          ))}
      </div>

      {/* Backend security summary */}
      <div className="mt-8 rounded-3xl border border-[#C9E9DC] bg-[#F1FBF6] p-6 sm:p-7">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#D8F3E6] text-[#1F6A50]">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-[var(--font-heading)] text-lg font-bold text-[#1B5542]">
              {t('rules.securityTitle')}
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[#2C6B54]">
              {t('rules.securityBody')}
            </p>
          </div>
        </div>
      </div>

      <div className="mt-10 flex justify-center">
        <Link
          to="/year"
          className="inline-flex items-center gap-2 rounded-full bg-[#2B231D] px-7 py-3 text-sm font-bold text-[#FDF8F0] shadow-md transition hover:-translate-y-0.5 hover:bg-[#3F342B]"
        >
          <span>{t('rules.cta')}</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}
