import { useEffect, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Info, Sparkles, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { getErrorMessage } from '../lib/errors';

export function NicknameModal() {
  const { t } = useTranslation();
  const { nicknameModalOpen, closeNicknameModal, submitNickname, profile } = useAuth();
  const { showToast } = useToast();
  const [name, setName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (nicknameModalOpen) {
      setName(profile?.display_name ?? '');
      setError(null);
    }
  }, [nicknameModalOpen, profile?.display_name]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || trimmed.length > 50) {
      setError(t('nickname.required'));
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const hadProfile = Boolean(profile?.display_name);
      await submitNickname(trimmed);
      if (hadProfile) showToast(t('nickname.updated'), 'success');
    } catch (err) {
      setError(getErrorMessage(err, t('common.error')));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {nicknameModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="nickname-modal-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeNicknameModal}
            className="fixed inset-0 bg-[#2B231D]/45 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.22 }}
            className="relative z-10 w-full max-w-md rounded-3xl border border-[#E9DFD1] bg-[#FFFDF9] p-6 shadow-2xl sm:p-7"
          >
            <button
              type="button"
              onClick={closeNicknameModal}
              aria-label={t('common.close')}
              className="absolute right-4 top-4 rounded-full p-2 text-[#8C7B6E] transition hover:bg-[#F4ECE0] hover:text-[#2B231D]"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[#FFEFE6] text-[#E85E3D]">
              <Sparkles className="h-5 w-5" />
            </div>

            <h2
              id="nickname-modal-title"
              className="font-[var(--font-heading)] text-2xl font-bold text-[#2B231D]"
            >
              {profile?.display_name ? t('nickname.editNickname') : t('nickname.title')}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#6C5F54]">{t('nickname.body')}</p>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="nickname-input"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#6C5F54]"
                >
                  {t('nickname.label')}
                </label>
                <input
                  id="nickname-input"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={50}
                  autoFocus
                  placeholder={t('nickname.placeholder')}
                  className="w-full rounded-2xl border border-[#E4D8C7] bg-[#FDF8F0] px-4 py-3 text-base text-[#2B231D] placeholder:text-[#A99A8D] transition focus:border-[#FF7A59] focus:bg-white focus:outline-none"
                />
                {error && <p className="mt-1.5 text-xs font-medium text-[#C23B32]">{error}</p>}
              </div>

              <div className="flex items-start gap-2.5 rounded-2xl bg-[#F7F0E4] p-3.5 text-xs leading-relaxed text-[#5E5248]">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#8F7C6A]" />
                <div>
                  <span className="font-semibold text-[#3C3128]">
                    {t('nickname.deviceNoteTitle')}:{' '}
                  </span>
                  {t('nickname.deviceNoteBody')}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={closeNicknameModal}
                  className="rounded-full px-4 py-2.5 text-sm font-semibold text-[#6C5F54] transition hover:bg-[#F4ECE0]"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-full bg-[#FF7A59] px-6 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#E85E3D] disabled:opacity-60"
                >
                  {submitting ? t('nickname.saving') : t('nickname.submit')}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
