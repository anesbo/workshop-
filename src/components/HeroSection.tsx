import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ArrowDown, ArrowRight, ArrowLeft } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { EsperanzaCanvasBg } from './EsperanzaCanvasBg';
import { FloatingGlassIcons } from './FloatingGlassIcons';

interface HeroSectionProps {
  onNavigateSection: (index: number) => void;
  ready?: boolean;
}

export function HeroSection({ onNavigateSection, ready = true }: HeroSectionProps) {
  const { t, isRtl } = useLanguage();
  const sectionRef = useRef<HTMLElement | null>(null);
  const logoWrapRef = useRef<HTMLDivElement | null>(null);
  const wordmarkRef = useRef<HTMLDivElement | null>(null);
  const topPhraseRef = useRef<HTMLParagraphElement | null>(null);
  const bottomPhraseRef = useRef<HTMLParagraphElement | null>(null);

  const [phraseIdx, setPhraseIdx] = useState(0);

  // Repeatable GSAP entrance choreography — plays after Preloader AND every time Hero re-enters view
  useEffect(() => {
    if (!ready) return;
    const section = sectionRef.current;
    if (!section) return;

    let isVisible = false;
    let activeTl: gsap.core.Timeline | null = null;

    const words = () => Array.from(section.querySelectorAll<HTMLElement>('[data-hero-word]'));
    const metas = () => Array.from(section.querySelectorAll<HTMLElement>('[data-hero-meta]'));

    const playHeroFade = (fromTop: boolean) => {
      activeTl?.kill();
      const wordNodes = words();
      const metaNodes = metas();
      const logo = logoWrapRef.current;
      const wordY = fromTop ? -36 : 44;
      const metaY = fromTop ? -18 : 18;

      activeTl = gsap.timeline({ defaults: { ease: 'power3.out' } });
      activeTl
        .fromTo(
          wordNodes,
          { y: wordY, opacity: 0, letterSpacing: '0.22em' },
          {
            y: 0,
            opacity: 1,
            letterSpacing: '0.06em',
            duration: 0.68,
            stagger: 0.08,
            clearProps: 'transform,letterSpacing',
          },
        )
        .fromTo(
          logo,
          { scale: 0.78, opacity: 0, y: fromTop ? -14 : 18 },
          {
            scale: 1,
            opacity: 1,
            y: 0,
            duration: 0.58,
            ease: 'back.out(1.35)',
            clearProps: 'transform',
          },
          '-=0.44',
        )
        .fromTo(
          metaNodes,
          { y: metaY, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.44,
            stagger: 0.06,
            clearProps: 'transform',
          },
          '-=0.34',
        );
    };

    const resetHeroHidden = () => {
      activeTl?.kill();
      gsap.set([...words(), ...metas(), logoWrapRef.current].filter(Boolean), { opacity: 0 });
    };

    let hasPlayedOnce = false;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        if (entry.isIntersecting && entry.intersectionRatio >= 0.16) {
          if (!isVisible) {
            isVisible = true;
            playHeroFade(hasPlayedOnce);
            hasPlayedOnce = true;
          }
        } else if (!entry.isIntersecting || entry.intersectionRatio <= 0.04) {
          if (isVisible) {
            isVisible = false;
            resetHeroHidden();
          }
        }
      },
      { threshold: [0, 0.04, 0.16, 0.35] },
    );

    observer.observe(section);

    return () => {
      observer.disconnect();
      activeTl?.kill();
    };
  }, [ready]);

  // 3D perspective tilt on logo & counter-parallax on club name behind it
  useEffect(() => {
    const section = sectionRef.current;
    const logo = logoWrapRef.current;
    const wordmark = wordmarkRef.current;
    if (!section || !logo || !wordmark) return;

    const onMove = (e: PointerEvent) => {
      const rect = section.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / Math.max(1, rect.width) - 0.5;
      const ny = (e.clientY - rect.top) / Math.max(1, rect.height) - 0.5;
      gsap.to(logo, {
        rotateY: nx * 16,
        rotateX: -ny * 14,
        x: nx * 24,
        y: ny * 18,
        duration: 0.32,
        ease: 'power2.out',
      });
      gsap.to(wordmark, {
        x: -nx * 22,
        y: -ny * 14,
        duration: 0.45,
        ease: 'power2.out',
      });
    };

    const onLeave = () => {
      gsap.to([logo, wordmark], {
        rotateX: 0,
        rotateY: 0,
        x: 0,
        y: 0,
        duration: 0.55,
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
    }, 4200);
    return () => window.clearInterval(id);
  }, [t.hero.topLeftPhrases.length]);

  useEffect(() => {
    const targets = [topPhraseRef.current, bottomPhraseRef.current].filter(Boolean);
    gsap.fromTo(
      targets,
      { y: 10, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.36, ease: 'power2.out', stagger: 0.06 },
    );
  }, [phraseIdx, isRtl]);

  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight;

  return (
    <section
      id="hero"
      ref={sectionRef}
      className="snap-section relative flex h-svh min-h-[640px] w-full flex-col justify-between overflow-hidden bg-[#050507] pt-20 pb-8 text-white"
      style={{ perspective: '1000px' }}
    >
      {/* Pure Black + Looping Pink/White Gradient + Interactive Mouse Ribbon & Click Shockwaves */}
      <EsperanzaCanvasBg interactive />

      {/* 3D Liquid Glass Video Editing & AI Prompting icons interacting with mouse */}
      <FloatingGlassIcons variant="hero" />

      {/* Top-Left Encouraging Phrase */}
      <div className="relative z-10 mx-auto flex w-full max-w-7xl items-start justify-between px-5 pt-3 sm:px-8">
        <div
          data-hero-meta
          className="max-w-xs border-s-2 border-[#D46D77] ps-3.5 sm:max-w-sm"
        >
          <p className="font-mono-tabular text-[11px] font-semibold tracking-[0.2em] text-[#D46D77] uppercase">
            {t.brand.edition}
          </p>
          <p
            ref={topPhraseRef}
            className="mt-1.5 text-sm leading-relaxed text-white/90 sm:text-base"
          >
            {t.hero.topLeftPhrases[phraseIdx]}
          </p>
        </div>
      </div>

      {/* CENTERPIECE: Giant Sharp Club Name BEHIND the Esperanza Logo */}
      <div className="relative z-10 my-auto flex flex-col items-center justify-center px-4 py-6">
        <div className="relative flex w-full max-w-6xl items-center justify-center py-8 sm:py-14">
          <div
            ref={wordmarkRef}
            className="pointer-events-none select-none text-center will-change-transform"
          >
            <h1
              data-hero-word
              className="font-display text-[13vw] leading-[0.88] font-black tracking-[0.06em] text-white/22 uppercase sm:text-[11vw] lg:text-[8.4rem]"
            >
              {t.brand.clubName}
            </h1>
            <div
              data-hero-word
              className="font-accent text-outline-pink -mt-1 text-[10vw] leading-[0.9] font-extrabold tracking-[0.22em] uppercase sm:-mt-3 sm:text-[8vw] lg:text-[5.5rem]"
            >
              {t.brand.clubSuffix}
            </div>
          </div>

          <div
            ref={logoWrapRef}
            className="absolute inset-0 flex items-center justify-center will-change-transform"
          >
            <img
              src="/assets/logo-emblem.png"
              alt={t.brand.fullName}
              width={520}
              height={260}
              className="w-[62vw] max-w-[440px] object-contain drop-shadow-[0_24px_45px_rgba(0,0,0,0.95)] sm:w-[44vw]"
            />
          </div>
        </div>

        {/* Action Row */}
        <div
          data-hero-meta
          className="mt-4 flex flex-wrap items-center justify-center gap-3 sm:mt-6"
        >
          <button
            type="button"
            onClick={() => onNavigateSection(2)}
            data-testid="hero-cta-register"
            className="group inline-flex min-h-[48px] items-center gap-2.5 rounded-lg bg-[#D46D77] px-6 py-3 text-sm font-semibold text-black shadow-[0_12px_30px_rgba(212,109,119,0.28)] transition-transform duration-150 hover:bg-[#EB8490] active:scale-[0.98]"
          >
            <span>{t.hero.ctaPrimary}</span>
            <ArrowIcon className="h-4 w-4 stroke-[2] transition-transform duration-150 group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5" />
          </button>

          <button
            type="button"
            onClick={() => onNavigateSection(1)}
            className="inline-flex min-h-[48px] items-center gap-2 rounded-lg border border-white/25 bg-black/60 px-5 py-3 text-sm font-medium text-white backdrop-blur-xs transition-colors duration-150 hover:border-[#D46D77] hover:bg-white/10"
          >
            {t.hero.ctaSecondary}
          </button>
        </div>
      </div>

      {/* Bottom Row: Scroll Cue + Bottom-Right Encouraging Phrase */}
      <div className="relative z-10 mx-auto flex w-full max-w-7xl flex-col-reverse items-start justify-between gap-4 px-5 sm:flex-row sm:items-end sm:px-8">
        <button
          type="button"
          onClick={() => onNavigateSection(1)}
          data-hero-meta
          className="inline-flex min-h-[44px] items-center gap-2 text-xs font-medium tracking-[0.18em] text-zinc-400 uppercase transition-colors hover:text-white"
        >
          <ArrowDown className="h-4 w-4 animate-bounce text-[#D46D77] stroke-[1.75]" />
          <span>{t.hero.scrollHint}</span>
        </button>

        <div
          data-hero-meta
          className="ms-auto max-w-xs border-e-2 border-white/40 pe-3.5 text-end sm:max-w-sm"
        >
          <p className="font-mono-tabular text-[11px] tracking-[0.18em] text-[#D46D77] uppercase">
            01 / 03 · ESPERANZA
          </p>
          <p
            ref={bottomPhraseRef}
            className="mt-1 text-sm leading-relaxed text-white/90 sm:text-base"
          >
            {t.hero.bottomRightPhrases[phraseIdx]}
          </p>
        </div>
      </div>
    </section>
  );
}
