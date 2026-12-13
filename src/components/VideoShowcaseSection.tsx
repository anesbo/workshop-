import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ArrowLeft, ArrowRight, Calendar, Check, Maximize2, Minimize2, Users } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { WORKSHOPS, type WorkshopId, type WorkshopInfo } from '../types/workshop';

interface VideoCardData {
  workshop: WorkshopInfo;
  videoSrc: string;
  tag: { en: string; ar: string };
}

interface VideoShowcaseSectionProps {
  onSelectWorkshopToRegister: (workshopId: WorkshopId) => void;
}

export function VideoShowcaseSection({ onSelectWorkshopToRegister }: VideoShowcaseSectionProps) {
  const { t, lang, isRtl } = useLanguage();
  const [expandedId, setExpandedId] = useState<WorkshopId | null>(null);
  const headerRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const detailsRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const cards: VideoCardData[] = [
    {
      workshop: WORKSHOPS[0],
      videoSrc: '/videos/video-editing-loop.mp4',
      tag: { en: 'TRACK 01 · VIDEO EDITING', ar: 'المسار 01 · المونتاج الاحترافي' },
    },
    {
      workshop: WORKSHOPS[1],
      videoSrc: '/videos/ai-prompting-loop.mp4',
      tag: { en: 'TRACK 02 · AI PROMPTING', ar: 'المسار 02 · هندسة الذكاء الاصطناعي' },
    },
  ];

  // Escape key collapses zoomed card cleanly
  useEffect(() => {
    if (!expandedId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExpandedId(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [expandedId]);

  // GSAP choreography: Fade Section 3 header UPWARD & zoom clicked card nearly full-screen with subtle settle bump!
  useEffect(() => {
    if (headerRef.current) {
      if (expandedId) {
        gsap.to(headerRef.current, {
          y: -44,
          opacity: 0,
          height: 0,
          marginBottom: 0,
          duration: 0.32,
          ease: 'power2.inOut',
        });
      } else {
        gsap.to(headerRef.current, {
          y: 0,
          opacity: 1,
          height: 'auto',
          marginBottom: 32,
          duration: 0.38,
          ease: 'back.out(1.2)',
        });
      }
    }

    cards.forEach(({ workshop }) => {
      const cardEl = cardRefs.current[workshop.id];
      const detailsEl = detailsRefs.current[workshop.id];
      if (!cardEl) return;

      const isExpanded = expandedId === workshop.id;
      const isSiblingHidden = expandedId !== null && !isExpanded;

      if (isExpanded) {
        // Silky easy-ease zoom with gentle end settle bump (ux-motion ~360ms)
        gsap.fromTo(
          cardEl,
          { scale: 0.94 },
          {
            scale: 1,
            opacity: 1,
            duration: 0.42,
            ease: 'back.out(1.2)',
          },
        );
        if (detailsEl) {
          gsap.fromTo(
            detailsEl,
            { opacity: 0, y: 18 },
            { opacity: 1, y: 0, duration: 0.34, delay: 0.1, ease: 'back.out(1.2)' },
          );
          const staggerItems = detailsEl.querySelectorAll('[data-detail-stagger]');
          gsap.fromTo(
            staggerItems,
            { opacity: 0, y: 12 },
            {
              opacity: 1,
              y: 0,
              duration: 0.3,
              stagger: 0.045,
              delay: 0.12,
              ease: 'power2.out',
            },
          );
        }
      } else if (isSiblingHidden) {
        gsap.to(cardEl, {
          scale: 0.9,
          opacity: 0,
          duration: 0.22,
          ease: 'power2.in',
        });
      } else {
        // Fast closing back to dual-card grid with soft bump
        gsap.to(cardEl, {
          scale: 1,
          opacity: 1,
          duration: 0.3,
          ease: 'back.out(1.18)',
        });
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expandedId]);

  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight;

  return (
    <section
      id="workshops"
      className="snap-section relative flex min-h-svh w-full flex-col justify-center overflow-hidden bg-[#050507] px-4 pt-10 pb-8 text-white sm:px-8"
    >
      <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col justify-center">
        {/* Section Header — Fades UPWARD and collapses when a card zooms nearly full-screen */}
        <div ref={headerRef} className="mb-8 max-w-2xl overflow-hidden">
          <p className="font-mono-tabular text-xs font-semibold tracking-[0.22em] text-[#D46D77] uppercase">
            03 / 04 · {t.showcase.eyebrow}
          </p>
          <h2 className="font-display mt-2 text-3xl font-bold tracking-tight text-white sm:text-5xl">
            {t.showcase.title}
          </h2>
          <p className="mt-2.5 text-sm leading-relaxed text-zinc-400 sm:text-base">
            {t.showcase.subtitle}
          </p>
        </div>

        {/* Two In-Place Video Cards — clicked card zooms NEARLY FULL SCREEN without disappearing */}
        <div
          className={`flex flex-col lg:flex-row lg:items-stretch ${
            expandedId ? 'gap-0' : 'gap-5'
          }`}
        >
          {cards.map((card) => {
            const isExpanded = expandedId === card.workshop.id;
            const isSiblingHidden = expandedId !== null && !isExpanded;

            return (
              <div
                key={card.workshop.id}
                ref={(el) => {
                  cardRefs.current[card.workshop.id] = el;
                }}
                data-testid={`video-card-${card.workshop.id}`}
                data-expanded={isExpanded ? 'true' : 'false'}
                onClick={() => {
                  if (!isExpanded) setExpandedId(card.workshop.id);
                }}
                role="button"
                tabIndex={isSiblingHidden ? -1 : 0}
                aria-hidden={isSiblingHidden}
                onKeyDown={(e) => {
                  if ((e.key === 'Enter' || e.key === ' ') && !isExpanded) {
                    e.preventDefault();
                    setExpandedId(card.workshop.id);
                  }
                }}
                style={{
                  transition:
                    'flex-grow 380ms cubic-bezier(0.22, 1.15, 0.36, 1), min-height 380ms cubic-bezier(0.22, 1.15, 0.36, 1), max-width 360ms ease, border-color 220ms ease',
                }}
                className={`group relative overflow-hidden rounded-2xl border bg-[#0D0D11] text-start outline-none focus-visible:ring-2 focus-visible:ring-[#D46D77] ${
                  isExpanded
                    ? 'min-h-[78svh] w-full flex-1 cursor-default border-[#D46D77] shadow-[0_28px_80px_rgba(212,109,119,0.22)]'
                    : isSiblingHidden
                      ? 'pointer-events-none h-0 min-h-0 max-w-0 flex-[0] border-0 opacity-0'
                      : 'min-h-[320px] flex-1 cursor-pointer border-white/15 hover:border-[#D46D77]/75 lg:min-h-[420px]'
                }`}
              >
                {/* Auto-looped, muted, strictly non-controllable HD video */}
                <video
                  src={card.videoSrc}
                  autoPlay
                  loop
                  muted
                  playsInline
                  disablePictureInPicture
                  controls={false}
                  tabIndex={-1}
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-0 h-full w-full object-cover transition-transform duration-500 ease-out ${
                    isExpanded ? 'scale-[1.03] opacity-45' : 'opacity-85 group-hover:scale-[1.03]'
                  }`}
                />

                {/* Contrast Scrim */}
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-0 transition-opacity duration-300 ${
                    isExpanded
                      ? 'bg-gradient-to-t from-black/95 via-black/75 to-black/45'
                      : 'bg-gradient-to-t from-black/95 via-black/45 to-black/20'
                  }`}
                />

                {/* Card Content Layer */}
                <div className="relative z-10 flex h-full min-h-[inherit] flex-col justify-between p-5 sm:p-8">
                  {/* Top Bar */}
                  <div className="flex items-center justify-between gap-3">
                    <span className="rounded-md border border-white/20 bg-black/75 px-3 py-1 font-mono-tabular text-[11px] font-medium tracking-wider text-white backdrop-blur-xs">
                      {card.tag[lang]}
                    </span>

                    {isExpanded ? (
                      <button
                        type="button"
                        data-testid={`collapse-card-${card.workshop.id}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setExpandedId(null);
                        }}
                        aria-label={t.showcase.collapse}
                        className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-white/25 bg-black/80 px-3.5 py-1.5 text-xs font-semibold text-white backdrop-blur-xs transition-colors hover:border-[#D46D77] hover:bg-[#D46D77] hover:text-black"
                      >
                        <Minimize2 className="h-3.5 w-3.5" />
                        <span>{t.showcase.collapse}</span>
                      </button>
                    ) : (
                      <span className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/20 bg-black/75 text-white backdrop-blur-xs transition-colors duration-150 group-hover:border-[#D46D77] group-hover:bg-[#D46D77] group-hover:text-black">
                        <Maximize2 className="h-4 w-4 stroke-[1.75]" />
                      </span>
                    )}
                  </div>

                  {/* Existing Text (shrinks smoothly when zoomed) + Expanded Rich Details */}
                  <div className="mt-auto pt-8">
                    <h3
                      style={{
                        transition: 'font-size 320ms cubic-bezier(0.22, 1.15, 0.36, 1)',
                      }}
                      className={`font-display font-bold text-white ${
                        isExpanded ? 'text-xl sm:text-2xl' : 'text-2xl sm:text-3xl'
                      }`}
                    >
                      {card.workshop.title[lang]}
                    </h3>

                    <p
                      style={{
                        transition: 'font-size 320ms cubic-bezier(0.22, 1.15, 0.36, 1)',
                      }}
                      className={`mt-1.5 ${
                        isExpanded
                          ? 'text-xs sm:text-sm font-medium text-[#D46D77]'
                          : 'text-sm sm:text-base text-zinc-300'
                      }`}
                    >
                      {card.workshop.tagline[lang]}
                    </p>

                    {isExpanded ? (
                      <div
                        ref={(el) => {
                          detailsRefs.current[card.workshop.id] = el;
                        }}
                        data-testid={`expanded-details-${card.workshop.id}`}
                        className="mt-5 space-y-5 border-t border-white/15 pt-5"
                      >
                        <p
                          data-detail-stagger
                          className="max-w-3xl text-sm leading-relaxed text-zinc-200 sm:text-base"
                        >
                          {card.workshop.description[lang]}
                        </p>

                        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
                          <div data-detail-stagger className="md:col-span-2">
                            <p className="font-mono-tabular text-[11px] font-semibold tracking-wider text-[#D46D77] uppercase">
                              {t.showcase.curriculum}
                            </p>
                            <ul className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                              {card.workshop.outcomes[lang].map((item) => (
                                <li
                                  key={item}
                                  className="flex items-start gap-2.5 text-sm leading-relaxed text-zinc-200"
                                >
                                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#D46D77] stroke-[2.2]" />
                                  <span>{item}</span>
                                </li>
                              ))}
                            </ul>
                          </div>

                          <div data-detail-stagger className="flex flex-col justify-between gap-4">
                            <div>
                              <p className="font-mono-tabular text-[11px] font-semibold tracking-wider text-[#D46D77] uppercase">
                                {t.showcase.tools}
                              </p>
                              <div className="mt-2.5 flex flex-wrap gap-2">
                                {card.workshop.tools.map((tool) => (
                                  <span
                                    key={tool}
                                    className="rounded-md border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-white"
                                  >
                                    {tool}
                                  </span>
                                ))}
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-300">
                              <span className="inline-flex items-center gap-1.5 font-mono-tabular">
                                <Calendar className="h-3.5 w-3.5 text-[#D46D77]" />
                                {t.showcase.datesBadge}
                              </span>
                              <span className="inline-flex items-center gap-1.5 font-mono-tabular">
                                <Users className="h-3.5 w-3.5 text-[#D46D77]" />
                                {card.workshop.seats} {t.showcase.capacity}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div
                          data-detail-stagger
                          className="flex flex-wrap items-center justify-end gap-3 border-t border-white/10 pt-4"
                        >
                          <button
                            type="button"
                            data-testid={`card-register-btn-${card.workshop.id}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectWorkshopToRegister(card.workshop.id);
                            }}
                            className="inline-flex min-h-[46px] items-center gap-2 rounded-lg bg-[#D46D77] px-6 py-2.5 text-sm font-semibold text-black transition-transform duration-150 hover:bg-[#EB8490] active:scale-[0.98]"
                          >
                            <span>{t.showcase.registerThis}</span>
                            <ArrowIcon className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="mt-4 flex items-center justify-between border-t border-white/15 pt-3 text-xs font-medium text-[#D46D77]">
                        <span className="flex items-center gap-1.5">
                          <span>{t.showcase.clickToExpand}</span>
                          <ArrowIcon className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-1 rtl:group-hover:-translate-x-1" />
                        </span>
                        <span className="font-mono-tabular text-zinc-400">22 & 23 Dec</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
