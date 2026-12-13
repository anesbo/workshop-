import { Globe, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../i18n/LanguageContext';

interface NavbarProps {
  activeSection: string;
}

export function Navbar({ activeSection }: NavbarProps) {
  const { t, toggleLang, lang } = useLanguage();
  const isMono = activeSection === 'location';

  const navItems = [
    { id: 'hero', label: t.nav.hero },
    { id: 'location', label: t.nav.location },
    { id: 'workshops', label: t.nav.workshops },
    { id: 'register', label: t.nav.register },
  ];

  const scrollTo = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <header
      className={`fixed inset-x-0 top-0 z-40 transition-colors duration-200 ${
        isMono
          ? 'border-b border-white/15 bg-black/75 text-white backdrop-blur-md'
          : 'border-b border-[#D46D77]/20 bg-[#22090E]/75 text-[#F5EEE8] backdrop-blur-md'
      }`}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Brand home button (Jakob's law: top-start logo links home) */}
        <button
          type="button"
          onClick={() => scrollTo('hero')}
          className="flex min-h-[44px] items-center gap-3 rounded-md px-1 text-start focus-visible:outline-2 focus-visible:outline-[#D46D77]"
        >
          <img
            src="/assets/logo-emblem.png"
            alt={t.brand.fullName}
            width={40}
            height={20}
            className="h-6 w-auto object-contain"
          />
          <span className="font-accent text-sm font-semibold tracking-wider uppercase">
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
                onClick={() => scrollTo(item.id)}
                className={`min-h-[40px] rounded-md px-3.5 py-2 text-sm font-medium transition-colors duration-150 ${
                  active
                    ? isMono
                      ? 'bg-white text-black'
                      : 'bg-[#D46D77]/20 text-[#F5EEE8] ring-1 ring-[#D46D77]/45'
                    : isMono
                      ? 'text-zinc-300 hover:bg-white/10 hover:text-white'
                      : 'text-[#C9B9B2] hover:bg-white/5 hover:text-[#F5EEE8]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Actions: Language switch + Admin portal */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleLang}
            data-testid="lang-toggle"
            aria-label={lang === 'en' ? 'Switch to Arabic' : 'Switch to English'}
            className={`flex min-h-[44px] items-center gap-2 rounded-md border px-3 py-2 text-xs font-medium tracking-wide transition-colors duration-150 ${
              isMono
                ? 'border-white/25 bg-white/5 text-white hover:bg-white/15'
                : 'border-[#D46D77]/35 bg-[#3A131B]/80 text-[#F5EEE8] hover:border-[#D46D77] hover:bg-[#4E1A24]'
            }`}
          >
            <Globe className="h-4 w-4 stroke-[1.75]" />
            <span>{t.nav.langSwitch}</span>
          </button>

          <Link
            to="/admin"
            data-testid="admin-nav-link"
            className={`flex min-h-[44px] items-center gap-1.5 rounded-md border px-3 py-2 text-xs font-medium transition-colors duration-150 ${
              isMono
                ? 'border-white/20 text-zinc-200 hover:bg-white/10 hover:text-white'
                : 'border-white/15 text-[#C9B9B2] hover:border-[#D46D77]/50 hover:text-[#F5EEE8]'
            }`}
          >
            <ShieldCheck className="h-4 w-4 stroke-[1.75]" />
            <span className="hidden sm:inline">{t.nav.admin}</span>
          </Link>
        </div>
      </div>
    </header>
  );
}
