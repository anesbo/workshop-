import { Globe } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';

interface NavbarProps {
  activeSection: string;
  onNavigateSection: (index: number) => void;
}

export function Navbar({ activeSection, onNavigateSection }: NavbarProps) {
  const { t, toggleLang, lang } = useLanguage();
  const isVisible = activeSection === 'hero';

  const navItems = [
    { id: 'hero', index: 0, label: t.nav.hero },
    { id: 'location', index: 1, label: t.nav.location },
    { id: 'workshops', index: 2, label: t.nav.workshops },
    { id: 'register', index: 3, label: t.nav.register },
  ];

  return (
    <header
      data-visible={isVisible ? 'true' : 'false'}
      className={`fixed inset-x-0 top-0 z-40 border-b border-white/10 bg-[#050507]/75 text-white backdrop-blur-md transition-all duration-300 ease-out ${
        isVisible
          ? 'translate-y-0 opacity-100'
          : '-translate-y-full opacity-0 pointer-events-none'
      }`}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Brand home button */}
        <button
          type="button"
          onClick={() => onNavigateSection(0)}
          className="flex min-h-[44px] items-center gap-3 rounded-md px-1 text-start focus-visible:outline-2 focus-visible:outline-[#D46D77]"
        >
          <img
            src="/assets/logo-emblem.png"
            alt={t.brand.fullName}
            width={40}
            height={20}
            className="h-6 w-auto object-contain"
          />
          <span className="font-accent text-sm font-semibold tracking-wider text-white uppercase">
            {t.brand.fullName}
          </span>
        </button>

        {/* Desktop section nav */}
        <nav aria-label="Primary sections" className="hidden items-center gap-1 md:flex">
          {navItems.map((item) => {
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigateSection(item.index)}
                className={`min-h-[40px] rounded-md px-3.5 py-2 text-sm font-medium transition-colors duration-150 ${
                  active
                    ? 'bg-[#D46D77] text-black font-semibold'
                    : 'text-zinc-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Language switch only (Admin button removed from main page as requested) */}
        <div className="flex items-center">
          <button
            type="button"
            onClick={toggleLang}
            data-testid="lang-toggle"
            aria-label={lang === 'en' ? 'Switch to Arabic' : 'Switch to English'}
            className="flex min-h-[44px] items-center gap-2 rounded-md border border-[#D46D77]/45 bg-white/5 px-3.5 py-2 text-xs font-medium tracking-wide text-white transition-colors duration-150 hover:border-[#D46D77] hover:bg-[#D46D77]/15"
          >
            <Globe className="h-4 w-4 text-[#D46D77] stroke-[1.75]" />
            <span>{t.nav.langSwitch}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
