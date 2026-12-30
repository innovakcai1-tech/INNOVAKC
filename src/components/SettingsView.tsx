import { useState, type FormEvent } from 'react';
import { Check, Copy, LogOut, Plus, Trash2 } from 'lucide-react';
import {
  buildDefaultThankYouMessage,
  type AssistantTone,
  type BusinessProfile,
  type BusinessType,
  type ServiceItem,
  type WhatsAppStatus,
} from '../shared/types';
import { useLanguage } from '../lib/i18n';
import { LanguageToggle } from './LanguageToggle';

interface SettingsViewProps {
  profile: BusinessProfile;
  services: ServiceItem[];
  emailVerified: boolean;
  whatsAppStatus: WhatsAppStatus | null;
  onSaveProfile: (updates: Partial<BusinessProfile>) => Promise<void>;
  onCreateService: (input: { name: string; durationMin: number; price: number; category?: string }) => Promise<void>;
  onDeleteService: (id: string) => Promise<void>;
  onSendPasswordReset: () => Promise<void>;
  onSeedSample: () => Promise<void>;
  seeding: boolean;
  onSignOut: () => Promise<void>;
}

export function SettingsView({
  profile,
  services,
  emailVerified,
  whatsAppStatus,
  onSaveProfile,
  onCreateService,
  onDeleteService,
  onSendPasswordReset,
  onSeedSample,
  seeding,
  onSignOut,
}: SettingsViewProps) {
  const { lang, t } = useLanguage();
  const [displayName, setDisplayName] = useState(profile.displayName || '');
  const [businessName, setBusinessName] = useState(profile.businessName);
  const [businessType, setBusinessType] = useState<BusinessType>(profile.businessType);
  const [address, setAddress] = useState(profile.address || '');
  const [phone, setPhone] = useState(profile.phone || '');
  const [workingHours, setWorkingHours] = useState(profile.workingHours || '09:00 - 18:00');
  const [assistantTone, setAssistantTone] = useState<AssistantTone>(profile.assistantTone);
  const [defaultGreeting, setDefaultGreeting] = useState(profile.defaultGreeting || '');
  const [googleReviewUrl, setGoogleReviewUrl] = useState(profile.googleReviewUrl || '');
  const [thankYouMessage, setThankYouMessage] = useState(
    profile.thankYouMessage || buildDefaultThankYouMessage(lang, profile.businessName, profile.googleReviewUrl)
  );
  const [autoThankYouEnabled, setAutoThankYouEnabled] = useState(profile.autoThankYouEnabled !== false);
  const [notifyNewBooking, setNotifyNewBooking] = useState(profile.notifyNewBooking !== false);
  const [notifyMessages, setNotifyMessages] = useState(profile.notifyMessages !== false);
  const [notifyCalls, setNotifyCalls] = useState(profile.notifyCalls !== false);

  const [srvName, setSrvName] = useState('');
  const [srvDur, setSrvDur] = useState(60);
  const [srvPrice, setSrvPrice] = useState(15000);
  const [srvCat, setSrvCat] = useState('');

  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');
  const [resetNotice, setResetNotice] = useState('');
  const [copiedWebhook, setCopiedWebhook] = useState(false);

  const webhookUrl = `${window.location.origin}/api/whatsapp/webhook`;
  const bizTypeLabel = profile.businessType === 'clinic' ? t.common.clinic : t.common.salon;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedNotice('');
    try {
      await onSaveProfile({
        displayName: displayName.trim(),
        businessName: businessName.trim(),
        businessType,
        address: address.trim(),
        phone: phone.trim(),
        workingHours: workingHours.trim(),
        assistantTone,
        defaultGreeting: defaultGreeting.trim(),
        googleReviewUrl: googleReviewUrl.trim(),
        thankYouMessage: thankYouMessage.trim(),
        autoThankYouEnabled,
        notifyNewBooking,
        notifyMessages,
        notifyCalls,
      });
      setSavedNotice(t.settings.saved);
    } finally {
      setSaving(false);
    }
  };

  const handleAddService = async (e: FormEvent) => {
    e.preventDefault();
    if (!srvName.trim()) return;
    await onCreateService({
      name: srvName.trim(),
      durationMin: Number(srvDur) || 60,
      price: Number(srvPrice) || 0,
      category: srvCat.trim(),
    });
    setSrvName('');
    setSrvCat('');
  };

  const handleCopyWebhook = async () => {
    try {
      await navigator.clipboard.writeText(webhookUrl);
      setCopiedWebhook(true);
      setTimeout(() => setCopiedWebhook(false), 2000);
    } catch {
      // Clipboard API unavailable
    }
  };

  const handleReset = async () => {
    await onSendPasswordReset();
    setResetNotice(t.settings.resetSentMsg);
  };

  return (
    <div className="max-w-4xl space-y-8">
      <form onSubmit={(e) => void handleSubmit(e)} className="bg-white border border-[#E4DCE7] p-6 space-y-6">
        <div className="border-b border-[#E4DCE7] pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src="/assets/aistudio/Innovakc_logo_480481a6.png"
              alt="INNOVAKC AI logo"
              className="w-10 h-10 rounded-md object-cover border border-[#E4DCE7]"
            />
            <div>
              <h2 className="font-display text-base font-semibold text-[#2E1F36]">{t.settings.profileTitle}</h2>
              <p className="text-xs text-[#6B5D72] mt-0.5">{t.settings.profileDesc}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-xs text-[#6B5D72]">{t.settings.languageLabel}</span>
            <LanguageToggle variant="light" />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="set-biz" className="block text-xs font-medium text-[#3F3146] mb-1">
              {t.settings.businessName}
            </label>
            <input
              id="set-biz"
              type="text"
              required
              maxLength={120}
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#D4C8DA] rounded-md"
            />
          </div>
          <div>
            <label htmlFor="set-owner" className="block text-xs font-medium text-[#3F3146] mb-1">
              {t.settings.ownerName}
            </label>
            <input
              id="set-owner"
              type="text"
              maxLength={100}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#D4C8DA] rounded-md"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label htmlFor="set-type" className="block text-xs font-medium text-[#3F3146] mb-1">
              {t.settings.businessType}
            </label>
            <select
              id="set-type"
              value={businessType}
              onChange={(e) => setBusinessType(e.target.value as BusinessType)}
              className="w-full px-3 py-2 text-sm bg-white border border-[#D4C8DA] rounded-md"
            >
              <option value="salon">{t.common.salon}</option>
              <option value="clinic">{t.common.clinic}</option>
            </select>
          </div>
          <div>
            <label htmlFor="set-hours" className="block text-xs font-medium text-[#3F3146] mb-1">
              {t.settings.workingHours}
            </label>
            <input
              id="set-hours"
              type="text"
              maxLength={80}
              value={workingHours}
              onChange={(e) => setWorkingHours(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono border border-[#D4C8DA] rounded-md"
            />
          </div>
          <div>
            <label htmlFor="set-tone" className="block text-xs font-medium text-[#3F3146] mb-1">
              {t.settings.tone}
            </label>
            <select
              id="set-tone"
              value={assistantTone}
              onChange={(e) => setAssistantTone(e.target.value as AssistantTone)}
              className="w-full px-3 py-2 text-sm bg-white border border-[#D4C8DA] rounded-md"
            >
              <option value="warm">{t.common.warm}</option>
              <option value="clinical">{t.common.clinical}</option>
              <option value="concise">{t.common.concise}</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="set-phone" className="block text-xs font-medium text-[#3F3146] mb-1">
              {t.settings.bizPhone}
            </label>
            <input
              id="set-phone"
              type="tel"
              maxLength={32}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono border border-[#D4C8DA] rounded-md"
            />
          </div>
          <div>
            <label htmlFor="set-addr" className="block text-xs font-medium text-[#3F3146] mb-1">
              {t.settings.addressLabel}
            </label>
            <input
              id="set-addr"
              type="text"
              maxLength={200}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Luanda, Talatona..."
              className="w-full px-3 py-2 text-sm border border-[#D4C8DA] rounded-md"
            />
          </div>
        </div>

        <div>
          <label htmlFor="set-greeting" className="block text-xs font-medium text-[#3F3146] mb-1">
            {t.settings.greeting}
          </label>
          <textarea
            id="set-greeting"
            rows={2}
            maxLength={300}
            value={defaultGreeting}
            onChange={(e) => setDefaultGreeting(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-[#D4C8DA] rounded-md"
          />
        </div>

        {/* Post-Service Thank-You & Google Review */}
        <div className="pt-4 border-t border-[#E4DCE7] space-y-4">
          <div>
            <h3 className="font-display text-sm font-semibold text-[#2E1F36]">{t.settings.thankYouTitle}</h3>
            <p className="text-xs text-[#6B5D72] mt-0.5">{t.settings.thankYouDesc}</p>
          </div>
          <label className="inline-flex items-center gap-2 text-xs text-[#3F3146] cursor-pointer">
            <input
              type="checkbox"
              checked={autoThankYouEnabled}
              onChange={(e) => setAutoThankYouEnabled(e.target.checked)}
              className="accent-[#2E1F36]"
            />
            <span>{t.settings.autoThankYouToggle}</span>
          </label>
          <div>
            <label htmlFor="set-review" className="block text-xs font-medium text-[#3F3146] mb-1">
              {t.settings.googleReviewUrl}
            </label>
            <input
              id="set-review"
              type="url"
              maxLength={300}
              value={googleReviewUrl}
              onChange={(e) => setGoogleReviewUrl(e.target.value)}
              placeholder="https://g.page/r/..."
              className="w-full px-3 py-2 text-sm border border-[#D4C8DA] rounded-md"
            />
          </div>
          <div>
            <label htmlFor="set-ty" className="block text-xs font-medium text-[#3F3146] mb-1">
              {t.settings.thankYouMessage}
            </label>
            <textarea
              id="set-ty"
              rows={3}
              maxLength={600}
              value={thankYouMessage}
              onChange={(e) => setThankYouMessage(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#D4C8DA] rounded-md"
            />
          </div>
        </div>

        {/* Notification Preferences */}
        <div className="pt-4 border-t border-[#E4DCE7] space-y-2">
          <h3 className="font-display text-sm font-semibold text-[#2E1F36]">{t.settings.prefsTitle}</h3>
          <div className="flex flex-wrap gap-5 text-xs text-[#3F3146] pt-1">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={notifyNewBooking}
                onChange={(e) => setNotifyNewBooking(e.target.checked)}
                className="accent-[#2E1F36]"
              />
              <span>{t.settings.prefBookings}</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={notifyMessages}
                onChange={(e) => setNotifyMessages(e.target.checked)}
                className="accent-[#2E1F36]"
              />
              <span>{t.settings.prefMessages}</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={notifyCalls}
                onChange={(e) => setNotifyCalls(e.target.checked)}
                className="accent-[#2E1F36]"
              />
              <span>{t.settings.prefCalls}</span>
            </label>
          </div>
        </div>

        <div className="flex items-center gap-4 pt-2">
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 text-sm font-medium text-white bg-[#2E1F36] hover:bg-[#3F2B4A] disabled:opacity-60 rounded-md cursor-pointer"
          >
            {saving ? t.common.saving : t.settings.saveChanges}
          </button>
          {savedNotice && <span className="text-xs font-medium text-[#764B80]">{savedNotice}</span>}
        </div>
      </form>

      {/* Services & Prices Catalog */}
      <section className="bg-white border border-[#E4DCE7] p-6 space-y-4">
        <div className="border-b border-[#E4DCE7] pb-3">
          <h2 className="font-display text-base font-semibold text-[#2E1F36]">{t.settings.servicesTitle}</h2>
          <p className="text-xs text-[#6B5D72] mt-0.5">{t.settings.servicesDesc}</p>
        </div>

        <form onSubmit={(e) => void handleAddService(e)} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
          <div className="sm:col-span-5">
            <label className="block text-xs text-[#56485D] mb-1">{t.settings.serviceName}</label>
            <input
              required
              value={srvName}
              onChange={(e) => setSrvName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#D4C8DA] rounded-md"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs text-[#56485D] mb-1">{t.settings.serviceDuration}</label>
            <input
              type="number"
              min={5}
              max={480}
              value={srvDur}
              onChange={(e) => setSrvDur(Number(e.target.value))}
              className="w-full px-2.5 py-2 text-sm font-mono border border-[#D4C8DA] rounded-md"
            />
          </div>
          <div className="sm:col-span-3">
            <label className="block text-xs text-[#56485D] mb-1">{t.settings.servicePrice}</label>
            <input
              type="number"
              min={0}
              value={srvPrice}
              onChange={(e) => setSrvPrice(Number(e.target.value))}
              className="w-full px-2.5 py-2 text-sm font-mono border border-[#D4C8DA] rounded-md"
            />
          </div>
          <div className="sm:col-span-2">
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1 py-2 text-sm font-medium text-white bg-[#2E1F36] rounded-md cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{t.common.add}</span>
            </button>
          </div>
        </form>

        {services.length > 0 && (
          <div className="divide-y divide-[#EFE9F2] border-t border-[#EFE9F2]">
            {services.map((s) => (
              <div key={s.id} className="py-2.5 flex items-center justify-between text-sm">
                <div>
                  <span className="font-medium text-[#2E1F36]">{s.name}</span>
                  <span className="text-xs text-[#6B5D72] ml-2 font-mono tabular-nums">
                    {s.durationMin}m · {s.price.toLocaleString('pt-PT')} Kz
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => void onDeleteService(s.id)}
                  className="p-1 text-[#8C7B95] hover:text-red-700 cursor-pointer"
                  aria-label={t.common.delete}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* WhatsApp API status */}
      <section className="bg-white border border-[#E4DCE7] p-6 space-y-4">
        <div className="border-b border-[#E4DCE7] pb-4">
          <h2 className="font-display text-base font-semibold text-[#2E1F36]">{t.settings.apiTitle}</h2>
          <p className="text-xs text-[#6B5D72] mt-0.5">{t.settings.apiDesc}</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div className="p-4 bg-[#F7F5F8] border border-[#E4DCE7]">
            <p className="text-xs text-[#6B5D72]">{t.settings.dispatchMode}</p>
            <p className="mt-1 font-medium text-[#2E1F36]">
              {whatsAppStatus?.mode === 'cloud_api' ? t.settings.apiConnected : t.settings.linkMode}
            </p>
          </div>
          <div className="p-4 bg-[#F7F5F8] border border-[#E4DCE7]">
            <p className="text-xs text-[#6B5D72]">{t.settings.webhookToken}</p>
            <p className="mt-1 font-medium text-[#2E1F36]">
              {whatsAppStatus?.webhookVerifyConfigured ? t.settings.configured : t.settings.notConfigured}
            </p>
          </div>
        </div>

        <div>
          <p className="text-xs font-medium text-[#3F3146] mb-1.5">{t.settings.webhookUrl}</p>
          <div className="flex items-center gap-2">
            <code className="flex-1 min-w-0 px-3 py-2 text-xs font-mono bg-[#F7F5F8] border border-[#E4DCE7] rounded-md truncate">
              {webhookUrl}
            </code>
            <button
              type="button"
              onClick={() => void handleCopyWebhook()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#3F3146] border border-[#D4C8DA] hover:bg-[#F4EEF7] rounded-md whitespace-nowrap cursor-pointer"
            >
              {copiedWebhook ? <Check className="w-3.5 h-3.5 text-[#764B80]" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedWebhook ? t.common.copied : t.common.copy}</span>
            </button>
          </div>
          <p className="mt-2 text-xs text-[#6B5D72]">{t.settings.webhookHelp}</p>
        </div>
      </section>

      {/* Account & Security */}
      <section className="bg-white border border-[#E4DCE7] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-[#2E1F36]">{t.settings.accountTitle}</p>
          <p className="text-xs text-[#6B5D72] mt-0.5">
            {profile.email} · {emailVerified ? t.settings.emailVerified : t.settings.emailUnverified}
          </p>
          {resetNotice && <p className="text-xs text-[#764B80] mt-1">{resetNotice}</p>}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => void handleReset()}
            className="px-3.5 py-2 text-xs font-medium text-[#3F3146] border border-[#D4C8DA] hover:bg-[#F4EEF7] rounded-md whitespace-nowrap cursor-pointer"
          >
            {t.settings.sendResetBtn}
          </button>
          {!profile.demoSeeded && (
            <button
              type="button"
              onClick={() => void onSeedSample()}
              disabled={seeding}
              className="px-3.5 py-2 text-xs font-medium text-[#764B80] border border-[#A070AA]/45 hover:bg-[#F4EEF7] rounded-md whitespace-nowrap cursor-pointer"
            >
              {seeding ? t.overview.loadingSample : t.overview.loadSample(bizTypeLabel)}
            </button>
          )}
          <button
            type="button"
            onClick={() => void onSignOut()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#3F3146] border border-[#D4C8DA] hover:bg-[#F4EEF7] rounded-md whitespace-nowrap cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{t.common.signOut}</span>
          </button>
        </div>
      </section>
    </div>
  );
}
