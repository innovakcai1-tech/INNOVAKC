import { useLanguage } from '../lib/i18n';

interface LanguageToggleProps {
  variant?: 'light' | 'dark';
}

export function LanguageToggle({ variant = 'light' }: LanguageToggleProps) {
  const { lang, setLang } = useLanguage();

  const containerClass =
    variant === 'dark'
      ? 'inline-flex items-center p-0.5 bg-[#23172A] border border-white/15 rounded-md'
      : 'inline-flex items-center p-0.5 bg-[#ECE5F0] rounded-md';

  const activeClass =
    variant === 'dark'
      ? 'bg-[#A070AA] text-white'
      : 'bg-[#2E1F36] text-white shadow-sm';

  const inactiveClass =
    variant === 'dark'
      ? 'text-white/70 hover:text-white'
      : 'text-[#4E3B57] hover:text-[#2E1F36]';

  return (
    <div className={containerClass} role="group" aria-label="Language switcher">
      <button
        type="button"
        onClick={() => setLang('pt')}
        className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
          lang === 'pt' ? activeClass : inactiveClass
        }`}
      >
        PT
      </button>
      <button
        type="button"
        onClick={() => setLang('en')}
        className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
          lang === 'en' ? activeClass : inactiveClass
        }`}
      >
        EN
      </button>
    </div>
  );
}
