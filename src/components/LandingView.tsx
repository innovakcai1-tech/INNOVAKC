import { useState, type FormEvent } from 'react';
import {
  ArrowRight,
  BarChart3,
  CalendarDays,
  CheckSquare,
  Mail,
  MessageSquare,
  PhoneCall,
  Star,
  UserCog,
  X,
} from 'lucide-react';
import { useLanguage } from '../lib/i18n';
import { LanguageToggle } from './LanguageToggle';

interface LandingViewProps {
  onSignInGoogle: () => Promise<void>;
  onSignInEmail: (email: string, password: string) => Promise<void>;
  onRegisterEmail: (name: string, email: string, password: string) => Promise<void>;
  onResetPassword: (email: string) => Promise<void>;
  signingIn: boolean;
  authError: string;
  onClearAuthError: () => void;
  isSignedIn?: boolean;
  onOpenDashboard?: () => void;
}

export function LandingView({
  onSignInGoogle,
  onSignInEmail,
  onRegisterEmail,
  onResetPassword,
  signingIn,
  authError,
  onClearAuthError,
  isSignedIn = false,
  onOpenDashboard,
}: LandingViewProps) {
  const { t } = useLanguage();
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [studioImgFailed, setStudioImgFailed] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register' | 'reset'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [resetMessage, setResetMessage] = useState('');

  const openModal = (mode: 'login' | 'register' = 'login') => {
    setAuthMode(mode);
    setResetMessage('');
    onClearAuthError();
    setAuthModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setResetMessage('');
    if (authMode === 'login') {
      await onSignInEmail(email.trim(), password);
    } else if (authMode === 'register') {
      await onRegisterEmail(name.trim(), email.trim(), password);
    } else {
      await onResetPassword(email.trim());
      setResetMessage(t.auth.resetSent);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F5F8] text-[#241A2A]">
      <header className="sticky top-0 z-20 bg-[#2E1F36] text-white border-b border-white/10">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a href="#top" className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <img
              src="/assets/aistudio/Innovakc_logo_480481a6.png"
              alt="INNOVAKC AI logo"
              className="w-9 h-9 rounded-md object-cover border border-white/15 shrink-0"
            />
            <span className="font-display text-base sm:text-lg font-bold tracking-tight text-white">
              {t.brand}
            </span>
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-white/80">
            <a href="#workflow" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              {t.nav.workflow}
            </a>
            <a href="#schedule" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              {t.nav.schedule}
            </a>
            <a href="#whatsapp" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              {t.nav.whatsapp}
            </a>
            <a href="#assistant" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              {t.nav.assistant}
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <LanguageToggle variant="dark" />
            {isSignedIn && onOpenDashboard ? (
              <button
                type="button"
                onClick={onOpenDashboard}
                className="px-4 py-2 text-sm font-medium text-white bg-[#A070AA] hover:bg-[#8E5D98] transition-colors rounded-md whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t.nav.openDashboard}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => openModal('login')}
                disabled={signingIn}
                className="px-4 py-2 text-sm font-medium text-white bg-[#A070AA] hover:bg-[#8E5D98] disabled:opacity-60 transition-colors rounded-md whitespace-nowrap shrink-0 cursor-pointer"
              >
                {signingIn ? t.common.signingIn : t.common.signIn}
              </button>
            )}
          </div>
        </div>
      </header>

      <main id="top">
        <section className="max-w-7xl mx-auto px-6 pt-12 pb-16 lg:pt-16 lg:pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <h1 className="font-display text-4xl sm:text-5xl font-semibold tracking-tight text-[#2E1F36] leading-[1.08] [text-wrap:balance]">
                {t.landing.headline}
              </h1>
              <p className="mt-5 text-base sm:text-lg text-[#56485D] leading-relaxed max-w-xl">
                {t.landing.subhead}
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                {isSignedIn && onOpenDashboard ? (
                  <button
                    type="button"
                    onClick={onOpenDashboard}
                    className="inline-flex items-center gap-2.5 px-6 py-3 text-sm font-medium text-white bg-[#2E1F36] hover:bg-[#3F2B4A] transition-colors rounded-md whitespace-nowrap cursor-pointer"
                  >
                    <span>{t.nav.openDashboard}</span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => openModal('register')}
                    disabled={signingIn}
                    className="inline-flex items-center gap-2.5 px-6 py-3 text-sm font-medium text-white bg-[#2E1F36] hover:bg-[#3F2B4A] disabled:opacity-60 transition-colors rounded-md whitespace-nowrap cursor-pointer"
                  >
                    <span>{signingIn ? t.landing.connecting : t.landing.cta}</span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </button>
                )}
                <span className="text-xs text-[#6B5D72]">{t.landing.privacyNote}</span>
              </div>

              {authError && !authModalOpen && (
                <p role="alert" className="mt-4 text-sm text-red-700 bg-red-50 border border-red-200 px-4 py-2.5 rounded-md max-w-md">
                  {authError}
                </p>
              )}
            </div>

            <div className="lg:col-span-6">
              <div className="h-full min-h-[320px] lg:min-h-[440px] border border-[#E4DCE7] bg-[#ECE5F0] overflow-hidden">
                {!heroImgFailed ? (
                  <img
                    src="/src/assets/images/hero_angola_salon_1798475790480.jpg"
                    alt="Receção de salão de beleza e clínica estética moderna em Angola"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full object-cover object-center"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-10 text-center bg-gradient-to-br from-[#F4EEF7] to-[#E4DCE7]">
                    <CalendarDays className="w-10 h-10 text-[#764B80]" />
                    <p className="mt-3 font-display text-lg font-medium text-[#2E1F36]">
                      {t.landing.heroFallback}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div
            id="workflow"
            className="mt-16 pt-12 border-t border-[#E4DCE7] grid grid-cols-1 md:grid-cols-3 gap-10"
          >
            <div id="schedule">
              <div className="flex items-center gap-2.5 text-[#2E1F36]">
                <CalendarDays className="w-4 h-4 text-[#A070AA]" />
                <h2 className="font-display text-base font-semibold">{t.landing.feat1Title}</h2>
              </div>
              <p className="mt-2.5 text-sm text-[#56485D] leading-relaxed">{t.landing.feat1Body}</p>
            </div>

            <div>
              <div className="flex items-center gap-2.5 text-[#2E1F36]">
                <CheckSquare className="w-4 h-4 text-[#A070AA]" />
                <h2 className="font-display text-base font-semibold">{t.landing.feat2Title}</h2>
              </div>
              <p className="mt-2.5 text-sm text-[#56485D] leading-relaxed">{t.landing.feat2Body}</p>
            </div>

            <div id="whatsapp">
              <div className="flex items-center gap-2.5 text-[#2E1F36]">
                <MessageSquare className="w-4 h-4 text-[#A070AA]" />
                <h2 className="font-display text-base font-semibold">{t.landing.feat3Title}</h2>
              </div>
              <p className="mt-2.5 text-sm text-[#56485D] leading-relaxed">{t.landing.feat3Body}</p>
            </div>
          </div>
        </section>

        <section id="assistant" className="border-t border-[#E4DCE7] bg-white">
          <div className="max-w-7xl mx-auto px-6 py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 border border-[#E4DCE7] overflow-hidden bg-[#F4EEF7]">
              {!studioImgFailed ? (
                <img
                  src="/src/assets/images/feature_angola_clinic_1798475791169.jpg"
                  alt="Especialista e cliente sorridentes num salão e clínica de estética moderna em Luanda"
                  referrerPolicy="no-referrer"
                  onError={() => setStudioImgFailed(true)}
                  className="w-full h-[300px] sm:h-[380px] object-cover object-center"
                />
              ) : (
                <div className="w-full h-[300px] sm:h-[380px] flex items-center justify-center bg-[#F4EEF7]">
                  <MessageSquare className="w-10 h-10 text-[#764B80]" />
                </div>
              )}
            </div>

            <div className="lg:col-span-5">
              <p className="text-xs font-medium text-[#764B80]">{t.landing.assistantKicker}</p>
              <h2 className="mt-3 font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#2E1F36] [text-wrap:balance]">
                {t.landing.assistantHeadline}
              </h2>
              <p className="mt-4 text-sm sm:text-base text-[#56485D] leading-relaxed">{t.landing.assistantBody}</p>
              <ul className="mt-6 space-y-2.5 text-sm text-[#3F3146] border-t border-[#E4DCE7] pt-5">
                <li>{t.landing.bullet1}</li>
                <li>{t.landing.bullet2}</li>
                <li>{t.landing.bullet3}</li>
              </ul>
            </div>
          </div>
        </section>

        <section className="border-t border-[#E4DCE7] bg-[#F7F5F8]">
          <div className="max-w-7xl mx-auto px-6 py-16">
            <div className="max-w-xl">
              <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#2E1F36]">
                {t.landing.modulesTitle}
              </h2>
              <p className="mt-2 text-sm sm:text-base text-[#56485D]">{t.landing.modulesSub}</p>
            </div>

            <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 bg-white border border-[#E4DCE7] divide-y md:divide-y-0 md:gap-px md:bg-[#E4DCE7]">
              {[
                { icon: PhoneCall, title: t.landing.modReceptionistTitle, desc: t.landing.modReceptionistDesc },
                { icon: Mail, title: t.landing.modEmailTitle, desc: t.landing.modEmailDesc },
                { icon: Star, title: t.landing.modReviewTitle, desc: t.landing.modReviewDesc },
                { icon: UserCog, title: t.landing.modTeamTitle, desc: t.landing.modTeamDesc },
                { icon: CalendarDays, title: t.landing.modCalendarTitle, desc: t.landing.modCalendarDesc },
                { icon: BarChart3, title: t.landing.modAnalyticsTitle, desc: t.landing.modAnalyticsDesc },
              ].map(({ icon: Icon, title, desc }) => (
                <div key={title} className="bg-white p-6">
                  <Icon className="w-4 h-4 text-[#A070AA]" />
                  <h3 className="mt-3 font-display text-base font-semibold text-[#2E1F36]">{title}</h3>
                  <p className="mt-2 text-sm text-[#56485D] leading-relaxed">{desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-white/10 bg-[#2E1F36] text-white/75">
        <div className="max-w-7xl mx-auto px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <div className="inline-flex items-center gap-2.5">
            <img
              src="/assets/aistudio/Innovakc_logo_480481a6.png"
              alt="INNOVAKC AI logo"
              className="w-7 h-7 rounded object-cover border border-white/15"
            />
            <span className="font-display font-semibold text-white">{t.brand}</span>
          </div>
          <span>{t.landing.footerNote}</span>
        </div>
      </footer>

      {authModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#23172A]/60 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white border border-[#E4DCE7] p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-xl font-semibold text-[#2E1F36]">
                  {authMode === 'login'
                    ? t.auth.modalLoginTitle
                    : authMode === 'register'
                      ? t.auth.modalRegisterTitle
                      : t.auth.modalResetTitle}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setAuthModalOpen(false)}
                className="p-1 text-[#6B5D72] hover:text-[#2E1F36] cursor-pointer"
                aria-label={t.common.close}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {authMode !== 'reset' && (
              <div className="mt-4 flex border-b border-[#E4DCE7] gap-6 text-sm">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('login');
                    onClearAuthError();
                  }}
                  className={`pb-2.5 border-b-2 transition-colors cursor-pointer ${
                    authMode === 'login'
                      ? 'border-[#2E1F36] text-[#2E1F36] font-medium'
                      : 'border-transparent text-[#6B5D72] hover:text-[#2E1F36]'
                  }`}
                >
                  {t.auth.tabLogin}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('register');
                    onClearAuthError();
                  }}
                  className={`pb-2.5 border-b-2 transition-colors cursor-pointer ${
                    authMode === 'register'
                      ? 'border-[#2E1F36] text-[#2E1F36] font-medium'
                      : 'border-transparent text-[#6B5D72] hover:text-[#2E1F36]'
                  }`}
                >
                  {t.auth.tabRegister}
                </button>
              </div>
            )}

            {authMode !== 'reset' && (
              <>
                <button
                  type="button"
                  onClick={() => void onSignInGoogle()}
                  disabled={signingIn}
                  className="mt-5 w-full py-2.5 px-4 text-sm font-medium text-[#2E1F36] bg-[#F4EEF7] hover:bg-[#EAE0F0] border border-[#E4DCE7] rounded-md transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {t.auth.googleBtn}
                </button>
                <div className="my-4 flex items-center gap-3 text-xs text-[#6B5D72]">
                  <span className="h-px flex-1 bg-[#E4DCE7]" />
                  <span>{t.auth.orEmail}</span>
                  <span className="h-px flex-1 bg-[#E4DCE7]" />
                </div>
              </>
            )}

            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
              {authMode === 'register' && (
                <div>
                  <label className="block text-xs font-medium text-[#3F3146] mb-1">{t.auth.nameLabel}</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#D8CDDD] rounded-md focus:outline-none focus:border-[#764B80]"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#3F3146] mb-1">{t.auth.emailLabel}</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#D8CDDD] rounded-md focus:outline-none focus:border-[#764B80]"
                />
              </div>

              {authMode !== 'reset' && (
                <div>
                  <label className="block text-xs font-medium text-[#3F3146] mb-1">{t.auth.passwordLabel}</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#D8CDDD] rounded-md focus:outline-none focus:border-[#764B80]"
                  />
                </div>
              )}

              {authError && (
                <p role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 px-3 py-2 rounded-md">
                  {authError}
                </p>
              )}

              {resetMessage && (
                <p className="text-xs text-[#2E1F36] bg-[#F4EEF7] border border-[#E4DCE7] px-3 py-2 rounded-md">
                  {resetMessage}
                </p>
              )}

              <button
                type="submit"
                disabled={signingIn}
                className="w-full py-2.5 text-sm font-medium text-white bg-[#2E1F36] hover:bg-[#3F2B4A] disabled:opacity-60 rounded-md transition-colors cursor-pointer"
              >
                {signingIn
                  ? t.common.signingIn
                  : authMode === 'login'
                    ? t.auth.loginBtn
                    : authMode === 'register'
                      ? t.auth.registerBtn
                      : t.auth.sendReset}
              </button>
            </form>

            <div className="mt-4 text-center text-xs">
              {authMode === 'login' ? (
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('reset');
                    setResetMessage('');
                    onClearAuthError();
                  }}
                  className="text-[#764B80] hover:text-[#2E1F36] cursor-pointer"
                >
                  {t.auth.forgotLink}
                </button>
              ) : authMode === 'reset' ? (
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('login');
                    setResetMessage('');
                    onClearAuthError();
                  }}
                  className="text-[#764B80] hover:text-[#2E1F36] cursor-pointer"
                >
                  {t.auth.backToLogin}
                </button>
              ) : null}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
