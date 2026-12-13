import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ArrowDown, ArrowRight, ArrowLeft } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { EsperanzaCanvasBg } from './EsperanzaCanvasBg';

/**
 * Medium-sized bespoke Video Editing & AI Prompting vector symbols
 * floating behind the hero focal centerpiece with subtle mouse parallax.
 */
function BackgroundTopicIcons({ containerRef }: { containerRef: React.RefObject<HTMLElement | null> }) {
  const iconsRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    const iconsWrap = iconsRef.current;
    if (!container || !iconsWrap) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const nodes = Array.from(iconsWrap.querySelectorAll<HTMLElement>('[data-depth]'));
    const floatTweens = nodes.map((el, idx) =>
      gsap.to(el, {
        y: idx % 2 === 0 ? -12 : 12,
        rotation: idx % 2 === 0 ? 3 : -3,
        duration: 3.4 + (idx % 3) * 0.9,
        repeat: -1,
        yoyo: true,
        ease: 'sine.inOut',
      }),
    );

    const onMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width - 0.5;
      nodes.forEach((el) => {
        const depth = Number(el.dataset.depth || 18);
        gsap.to(el, {
          x: nx * depth,
          duration: 0.45,
          ease: 'power2.out',
          overwrite: 'auto',
        });
      });
    };

    container.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      container.removeEventListener('pointermove', onMove);
      floatTweens.forEach((tw) => tw.kill());
    };
  }, [containerRef]);

  const tileCls =
    'pointer-events-none absolute flex h-16 w-16 items-center justify-center rounded-xl border border-[#F5EEE8]/14 bg-[#341018]/65 text-[#F5EEE8]/75 backdrop-blur-xs sm:h-20 sm:w-20';

  return (
    <div ref={iconsRef} aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      {/* Video Editing: Timeline & Cut */}
      <div data-depth="28" className={`${tileCls} left-[6%] top-[24%] hidden sm:flex`}>
        <svg viewBox="0 0 48 48" className="h-10 w-10" fill="none" stroke="currentColor" strokeWidth="1.75">
          <rect x="6" y="10" width="36" height="28" rx="4" />
          <line x1="6" y1="18" x2="42" y2="18" />
          <rect x="11" y="23" width="11" height="5" rx="1.5" fill="rgba(212,109,119,0.55)" stroke="none" />
          <rect x="25" y="23" width="12" height="5" rx="1.5" stroke="#D46D77" />
          <rect x="15" y="31" width="18" height="4" rx="1.5" fill="rgba(245,238,232,0.35)" stroke="none" />
          <line x1="23" y1="12" x2="23" y2="38" stroke="#E4848E" strokeWidth="2" />
          <polygon points="20,12 26,12 23,16" fill="#E4848E" stroke="none" />
        </svg>
      </div>

      {/* Video Editing: Filmstrip & Play */}
      <div data-depth="-24" className={`${tileCls} left-[12%] bottom-[22%]`}>
        <svg viewBox="0 0 48 48" className="h-10 w-10" fill="none" stroke="currentColor" strokeWidth="1.75">
          <rect x="7" y="9" width="34" height="30" rx="4" />
          <line x1="14" y1="9" x2="14" y2="39" />
          <line x1="34" y1="9" x2="34" y2="39" />
          <line x1="7" y1="19" x2="14" y2="19" />
          <line x1="7" y1="29" x2="14" y2="29" />
          <line x1="34" y1="19" x2="41" y2="19" />
          <line x1="34" y1="29" x2="41" y2="29" />
          <polygon points="21,19 30,24 21,29" fill="#D46D77" stroke="none" />
        </svg>
      </div>

      {/* Video Editing: Scissors / Razor Split */}
      <div data-depth="20" className={`${tileCls} left-[21%] top-[34%] hidden lg:flex`}>
        <svg viewBox="0 0 48 48" className="h-10 w-10" fill="none" stroke="currentColor" strokeWidth="1.75">
          <circle cx="15" cy="16" r="4.5" />
          <circle cx="15" cy="32" r="4.5" />
          <line x1="19" y1="18.5" x2="38" y2="32" stroke="#D46D77" />
          <line x1="19" y1="29.5" x2="38" y2="16" />
        </svg>
      </div>

      {/* AI Prompting: Prompt Terminal >_ */}
      <div data-depth="-30" className={`${tileCls} right-[6%] top-[24%] hidden sm:flex`}>
        <svg viewBox="0 0 48 48" className="h-10 w-10" fill="none" stroke="currentColor" strokeWidth="1.75">
          <rect x="6" y="9" width="36" height="30" rx="5" />
          <line x1="6" y1="17" x2="42" y2="17" />
          <polyline points="14,24 20,28 14,32" stroke="#D46D77" strokeWidth="2.2" />
          <line x1="24" y1="32" x2="34" y2="32" stroke="#F5EEE8" strokeWidth="2.2" />
          <circle cx="12" cy="13" r="1.4" fill="#D46D77" stroke="none" />
          <circle cx="17" cy="13" r="1.4" fill="#F5EEE8" stroke="none" />
        </svg>
      </div>

      {/* AI Prompting: Neural Prompt Graph */}
      <div data-depth="26" className={`${tileCls} right-[12%] bottom-[22%]`}>
        <svg viewBox="0 0 48 48" className="h-10 w-10" fill="none" stroke="currentColor" strokeWidth="1.75">
          <line x1="12" y1="16" x2="24" y2="12" strokeOpacity="0.6" />
          <line x1="12" y1="16" x2="24" y2="24" strokeOpacity="0.6" />
          <line x1="12" y1="32" x2="24" y2="24" strokeOpacity="0.6" />
          <line x1="12" y1="32" x2="24" y2="36" strokeOpacity="0.6" />
          <line x1="24" y1="12" x2="36" y2="24" stroke="#D46D77" />
          <line x1="24" y1="24" x2="36" y2="24" stroke="#D46D77" />
          <line x1="24" y1="36" x2="36" y2="24" stroke="#D46D77" />
          <circle cx="12" cy="16" r="3.2" fill="#F5EEE8" />
          <circle cx="12" cy="32" r="3.2" fill="#F5EEE8" />
          <circle cx="24" cy="12" r="3" fill="#D46D77" />
          <circle cx="24" cy="24" r="3.5" fill="#F5EEE8" />
          <circle cx="24" cy="36" r="3" fill="#D46D77" />
          <circle cx="36" cy="24" r="4" fill="#E4848E" />
        </svg>
      </div>

      {/* AI Prompting: Geometric Vector Spark / Token */}
      <div data-depth="-22" className={`${tileCls} right-[21%] top-[34%] hidden lg:flex`}>
        <svg viewBox="0 0 48 48" className="h-10 w-10" fill="none" stroke="currentColor" strokeWidth="1.75">
          <path
            d="M24 8 L27.5 20.5 L40 24 L27.5 27.5 L24 40 L20.5 27.5 L8 24 L20.5 20.5 Z"
            fill="rgba(212,109,119,0.22)"
            stroke="#E4848E"
          />
          <circle cx="24" cy="24" r="3" fill="#F5EEE8" stroke="none" />
        </svg>
      </div>
    </div>
  );
}

export function HeroSection() {
  const { t, isRtl } = useLanguage();
  const sectionRef = useRef<HTMLElement | null>(null);
  const logoWrapRef = useRef<HTMLDivElement | null>(null);
  const wordmarkRef = useRef<HTMLDivElement | null>(null);
  const topPhraseRef = useRef<HTMLParagraphElement | null>(null);
  const bottomPhraseRef = useRef<HTMLParagraphElement | null>(null);

  const [phraseIdx, setPhraseIdx] = useState(0);

  // GSAP signature entrance choreography
  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });

      tl.fromTo(
        '[data-hero-word]',
        { y: 44, opacity: 0, letterSpacing: '0.26em' },
        { y: 0, opacity: 1, letterSpacing: '0.06em', duration: 0.9, stagger: 0.1 },
      )
        .fromTo(
          logoWrapRef.current,
          { scale: 0.72, opacity: 0, y: 18 },
          { scale: 1, opacity: 1, y: 0, duration: 0.75, ease: 'back.out(1.4)' },
          '-=0.55',
        )
        .fromTo(
          '[data-hero-meta]',
          { y: 16, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.55, stagger: 0.08 },
          '-=0.35',
        );
    }, section);

    return () => ctx.revert();
  }, []);

  // Subtle 3D tilt on logo following cursor (ux-motion #10 Solid drawing in 3D)
  useEffect(() => {
    const section = sectionRef.current;
    const logo = logoWrapRef.current;
    const wordmark = wordmarkRef.current;
    if (!section || !logo || !wordmark) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const onMove = (e: PointerEvent) => {
      const rect = section.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width - 0.5;
      const ny = (e.clientY - rect.top) / rect.height - 0.5;
      gsap.to(logo, {
        rotateY: nx * 12,
        rotateX: -ny * 10,
        x: nx * 16,
        y: ny * 12,
        duration: 0.4,
        ease: 'power2.out',
      });
      gsap.to(wordmark, {
        x: -nx * 14,
        y: -ny * 8,
        duration: 0.55,
        ease: 'power2.out',
      });
    };

    const onLeave = () => {
      gsap.to([logo, wordmark], {
        rotateX: 0,
        rotateY: 0,
        x: 0,
        y: 0,
        duration: 0.6,
        ease: 'power3.out',
      });
    };

    section.addEventListener('pointermove', onMove, { passive: true });
    section.addEventListener('pointerleave', onLeave);
    return () => {
      section.removeEventListener('pointermove', onMove);
      section.removeEventListener('pointerleave', onLeave);
    };
  }, []);

  // Rotate encouraging corner phrases smoothly
  useEffect(() => {
    const id = window.setInterval(() => {
      setPhraseIdx((i) => (i + 1) % t.hero.topLeftPhrases.length);
    }, 4400);
    return () => window.clearInterval(id);
  }, [t.hero.topLeftPhrases.length]);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const targets = [topPhraseRef.current, bottomPhraseRef.current].filter(Boolean);
    gsap.fromTo(
      targets,
      { y: 10, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.42, ease: 'power2.out', stagger: 0.06 },
    );
  }, [phraseIdx, isRtl]);

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight;

  return (
    <section
      id="hero"
      ref={sectionRef}
      className="snap-section relative flex min-h-screen w-full flex-col justify-between overflow-hidden pt-20 pb-8"
      style={{ perspective: '1000px' }}
    >
      {/* Animated looping burgundy gradient + mouse ripple canvas */}
      <EsperanzaCanvasBg interactive />

      {/* Medium-sized Video Editing & AI Prompting vector symbols */}
      <BackgroundTopicIcons containerRef={sectionRef} />

      {/* Top-Left Encouraging Phrase */}
      <div className="relative z-10 mx-auto flex w-full max-w-7xl items-start justify-between px-5 pt-4 sm:px-8">
        <div
          data-hero-meta
          className="max-w-xs border-s-2 border-[#D46D77] ps-3.5 sm:max-w-sm"
        >
          <p className="font-mono-tabular text-[11px] font-medium tracking-[0.2em] text-[#D46D77] uppercase">
            {t.brand.edition}
          </p>
          <p
            ref={topPhraseRef}
            className="mt-1.5 text-sm leading-relaxed text-[#F5EEE8]/90 sm:text-base"
          >
            {t.hero.topLeftPhrases[phraseIdx]}
          </p>
        </div>

        <span
          data-hero-meta
          className="hidden rounded-full border border-[#F5EEE8]/15 bg-[#2B0C12]/70 px-3.5 py-1.5 font-mono-tabular text-[11px] tracking-widest text-[#C9B9B2] uppercase sm:inline-block"
        >
          {t.hero.hintClick}
        </span>
      </div>

      {/* CENTERPIECE: Giant Sharp Club Name BEHIND the Esperanza Logo */}
      <div className="relative z-10 my-auto flex flex-col items-center justify-center px-4 py-8">
        <div className="relative flex w-full max-w-6xl items-center justify-center py-10 sm:py-16">
          {/* Huge sharp multi-font club typography layered BEHIND the logo */}
          <div
            ref={wordmarkRef}
            className="pointer-events-none select-none text-center will-change-transform"
          >
            <h1
              data-hero-word
              className="font-display text-[13vw] leading-[0.88] font-black tracking-[0.06em] text-[#F5EEE8]/24 uppercase sm:text-[11vw] lg:text-[8.2rem]"
            >
              {t.brand.clubName}
            </h1>
            <div
              data-hero-word
              className="font-accent text-outline-rose -mt-1 text-[10vw] leading-[0.9] font-extrabold tracking-[0.22em] uppercase sm:-mt-3 sm:text-[8vw] lg:text-[5.5rem]"
            >
              {t.brand.clubSuffix}
            </div>
          </div>

          {/* Esperanza Club Emblem centered IN FRONT of the typography */}
          <div
            ref={logoWrapRef}
            className="absolute inset-0 flex items-center justify-center will-change-transform"
          >
            <img
              src="/assets/logo-emblem.png"
              alt={t.brand.fullName}
              width={520}
              height={260}
              className="w-[62vw] max-w-[440px] object-contain drop-shadow-[0_20px_36px_rgba(14,3,6,0.75)] sm:w-[44vw]"
            />
          </div>
        </div>

        {/* Crisp Action Row */}
        <div
          data-hero-meta
          className="mt-4 flex flex-wrap items-center justify-center gap-3 sm:mt-6"
        >
          <button
            type="button"
            onClick={() => scrollTo('register')}
            data-testid="hero-cta-register"
            className="group inline-flex min-h-[48px] items-center gap-2.5 rounded-lg bg-[#D46D77] px-6 py-3 text-sm font-semibold text-[#1D070B] shadow-sm transition-transform duration-150 hover:bg-[#E4848E] active:scale-[0.98]"
          >
            <span>{t.hero.ctaPrimary}</span>
            <ArrowIcon className="h-4 w-4 stroke-[2] transition-transform duration-150 group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5" />
          </button>

          <button
            type="button"
            onClick={() => scrollTo('workshops')}
            className="inline-flex min-h-[48px] items-center gap-2 rounded-lg border border-[#F5EEE8]/25 bg-[#2A0B11]/65 px-5 py-3 text-sm font-medium text-[#F5EEE8] backdrop-blur-xs transition-colors duration-150 hover:border-[#D46D77]/70 hover:bg-[#3B131B]"
          >
            {t.hero.ctaSecondary}
          </button>
        </div>
      </div>

      {/* Bottom Row: Scroll Cue + Bottom-Right Encouraging Phrase */}
      <div className="relative z-10 mx-auto flex w-full max-w-7xl flex-col-reverse items-start justify-between gap-4 px-5 sm:flex-row sm:items-end sm:px-8">
        <button
          type="button"
          onClick={() => scrollTo('location')}
          data-hero-meta
          className="inline-flex min-h-[44px] items-center gap-2 text-xs font-medium tracking-[0.18em] text-[#C9B9B2] uppercase transition-colors hover:text-[#F5EEE8]"
        >
          <ArrowDown className="h-4 w-4 animate-bounce stroke-[1.75]" />
          <span>{t.hero.scrollHint}</span>
        </button>

        <div
          data-hero-meta
          className="ms-auto max-w-xs border-e-2 border-[#F5EEE8]/35 pe-3.5 text-end sm:max-w-sm"
        >
          <p className="font-mono-tabular text-[11px] tracking-[0.18em] text-[#C9B9B2] uppercase">
            01 / 04 · ESPERANZA
          </p>
          <p
            ref={bottomPhraseRef}
            className="mt-1 text-sm leading-relaxed text-[#F5EEE8]/90 sm:text-base"
          >
            {t.hero.bottomRightPhrases[phraseIdx]}
          </p>
        </div>
      </div>
    </section>
  );
}
