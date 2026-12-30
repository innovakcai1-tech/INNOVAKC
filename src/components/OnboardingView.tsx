import { useState } from 'react';
import type { AssistantTone, BusinessType } from '../shared/types';
import { useLanguage } from '../lib/i18n';
import { LanguageToggle } from './LanguageToggle';

interface OnboardingViewProps {
  defaultName: string;
  email: string;
  onComplete: (data: {
    businessName: string;
    businessType: BusinessType;
    workingHours: string;
    assistantTone: AssistantTone;
    phone: string;
  }) => Promise<void>;
  onSignOut: () => Promise<void>;
}

export function OnboardingView({ defaultName, email, onComplete, onSignOut }: OnboardingViewProps) {
  const { t } = useLanguage();
  const [businessName, setBusinessName] = useState('');
  const [businessType, setBusinessType] = useState<BusinessType>('salon');
  const [workingHours, setWorkingHours] = useState('09:00 - 18:00');
  const [assistantTone, setAssistantTone] = useState<AssistantTone>('warm');
  const [phone, setPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!businessName.trim()) {
      setError(t.onboarding.requiredName);
      return;
    }
    setSubmitting(true);
    try {
      await onComplete({
        businessName: businessName.trim(),
        businessType,
        workingHours: workingHours.trim() || '09:00 - 18:00',
        assistantTone,
        phone: phone.trim(),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save workspace profile.');
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F5F8] flex flex-col items-center justify-center p-6">
      <div className="w-full max-w-lg bg-white border border-[#E4DCE7] p-8 sm:p-10">
        <div className="flex items-center justify-between gap-4 border-b border-[#E4DCE7] pb-5">
          <div className="inline-flex items-center gap-2.5">
            <img
              src="/assets/aistudio/Innovakc_logo_480481a6.png"
              alt="INNOVAKC AI logo"
              className="w-8 h-8 rounded object-cover"
            />
            <span className="font-display text-lg font-bold tracking-tight text-[#2E1F36]">
              {t.brand}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <LanguageToggle variant="light" />
            <button
              type="button"
              onClick={onSignOut}
              className="text-xs font-medium text-[#6B5D72] hover:text-[#2E1F36] cursor-pointer whitespace-nowrap"
            >
              {t.common.signOut}
            </button>
          </div>
        </div>

        <h1 className="mt-6 font-display text-2xl font-semibold text-[#2E1F36]">
          {t.onboarding.title}
        </h1>
        <p className="mt-2 text-sm text-[#56485D] leading-relaxed">
          {t.onboarding.signedInAs}{' '}
          <span className="font-medium text-[#2E1F36]">{defaultName || email}</span> ({email}).{' '}
          {t.onboarding.subtitle}
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          <div>
            <label htmlFor="biz-name" className="block text-xs font-medium text-[#3F3146] mb-1.5">
              {t.onboarding.businessName}
            </label>
            <input
              id="biz-name"
              type="text"
              required
              maxLength={120}
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              placeholder={
                businessType === 'clinic'
                  ? t.onboarding.businessNamePlaceholderClinic
                  : t.onboarding.businessNamePlaceholderSalon
              }
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D4C8DA] rounded-md focus:outline-none focus:ring-2 focus:ring-[#A070AA]/30 focus:border-[#764B80]"
            />
          </div>

          <div>
            <span className="block text-xs font-medium text-[#3F3146] mb-1.5">
              {t.onboarding.businessType}
            </span>
            <div className="grid grid-cols-2 gap-1 p-1 bg-[#F4EEF7] rounded-md">
              <button
                type="button"
                onClick={() => {
                  setBusinessType('salon');
                  setAssistantTone('warm');
                }}
                className={`py-2 text-sm font-medium rounded transition-colors cursor-pointer ${
                  businessType === 'salon'
                    ? 'bg-white text-[#2E1F36] shadow-sm'
                    : 'text-[#6B5D72] hover:text-[#2E1F36]'
                }`}
              >
                {t.common.salon}
              </button>
              <button
                type="button"
                onClick={() => {
                  setBusinessType('clinic');
                  setAssistantTone('clinical');
                }}
                className={`py-2 text-sm font-medium rounded transition-colors cursor-pointer ${
                  businessType === 'clinic'
                    ? 'bg-white text-[#2E1F36] shadow-sm'
                    : 'text-[#6B5D72] hover:text-[#2E1F36]'
                }`}
              >
                {t.common.clinic}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="working-hours" className="block text-xs font-medium text-[#3F3146] mb-1.5">
                {t.onboarding.workingHours}
              </label>
              <input
                id="working-hours"
                type="text"
                maxLength={80}
                value={workingHours}
                onChange={(e) => setWorkingHours(e.target.value)}
                placeholder="09:00 - 18:00"
                className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-white border border-[#D4C8DA] rounded-md focus:outline-none focus:ring-2 focus:ring-[#A070AA]/30 focus:border-[#764B80]"
              />
            </div>

            <div>
              <label htmlFor="biz-phone" className="block text-xs font-medium text-[#3F3146] mb-1.5">
                {t.onboarding.whatsappNumber}
              </label>
              <input
                id="biz-phone"
                type="tel"
                maxLength={32}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+351 912 345 678"
                className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-white border border-[#D4C8DA] rounded-md focus:outline-none focus:ring-2 focus:ring-[#A070AA]/30 focus:border-[#764B80]"
              />
            </div>
          </div>

          <div>
            <span className="block text-xs font-medium text-[#3F3146] mb-1.5">
              {t.onboarding.tone}
            </span>
            <div className="grid grid-cols-3 gap-1 p-1 bg-[#F4EEF7] rounded-md">
              {(['warm', 'clinical', 'concise'] as const).map((toneKey) => (
                <button
                  key={toneKey}
                  type="button"
                  onClick={() => setAssistantTone(toneKey)}
                  className={`py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
                    assistantTone === toneKey
                      ? 'bg-white text-[#2E1F36] shadow-sm'
                      : 'text-[#6B5D72] hover:text-[#2E1F36]'
                  }`}
                >
                  {t.common[toneKey]}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <p role="alert" className="text-sm text-red-700 bg-red-50 border border-red-200 px-3.5 py-2 rounded-md">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 text-sm font-medium text-white bg-[#2E1F36] hover:bg-[#3F2B4A] disabled:opacity-60 transition-colors rounded-md cursor-pointer"
          >
            {submitting ? t.onboarding.creating : t.onboarding.submit}
          </button>
        </form>
      </div>
    </div>
  );
}
