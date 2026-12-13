import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ArrowRight, ArrowLeft, Calendar, Check, Clock, Maximize2, Users, X } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { ATTENDANCE_DAYS, WORKSHOPS, type WorkshopId, type WorkshopInfo } from '../types/workshop';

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
  const [expandedCard, setExpandedCard] = useState<VideoCardData | null>(null);
  const modalBoxRef = useRef<HTMLDivElement | null>(null);
  const scrimRef = useRef<HTMLDivElement | null>(null);

  const cards: VideoCardData[] = [
    {
      workshop: WORKSHOPS[0],
      videoSrc: '/videos/video-editing-loop.mp4',
      tag: { en: 'TRACK 01 · POST-PRODUCTION', ar: 'المسار 01 · المونتاج الاحترافي' },
    },
    {
      workshop: WORKSHOPS[1],
      videoSrc: '/videos/ai-prompting-loop.mp4',
      tag: { en: 'TRACK 02 · GENERATIVE SYSTEMS', ar: 'المسار 02 · هندسة الذكاء الاصطناعي' },
    },
  ];

  // Lock page scroll behind modal scrim (ui-principles #10) + Escape to close
  useEffect(() => {
    if (!expandedCard) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleCloseModal();
    };
    window.addEventListener('keydown', onKeyDown);

    // Open animation: 320ms ease-out (ux-motion #5 & #8)
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      gsap.fromTo(
        scrimRef.current,
        { opacity: 0 },
        { opacity: 1, duration: 0.22, ease: 'power2.out' },
      );
      gsap.fromTo(
        modalBoxRef.current,
        { opacity: 0, scale: 0.92, y: 20 },
        { opacity: 1, scale: 1, y: 0, duration: 0.34, ease: 'power3.out' },
      );
    }

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [expandedCard]);

  // Fast closing: 150ms ease-in (ux-motion #18 Fast closing)
  const handleCloseModal = () => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !modalBoxRef.current) {
      setExpandedCard(null);
      return;
    }
    gsap.to(scrimRef.current, { opacity: 0, duration: 0.14, ease: 'power2.in' });
    gsap.to(modalBoxRef.current, {
      opacity: 0,
      scale: 0.95,
      y: 12,
      duration: 0.15,
      ease: 'power2.in',
      onComplete: () => setExpandedCard(null),
    });
  };

  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight;

  const getDayLabel = (dayId: string) => {
    const day = ATTENDANCE_DAYS.find((d) => d.id === dayId);
    return day ? `${day.label[lang]} · ${day.dateLabel[lang]}` : dayId;
  };

  return (
    <section
      id="workshops"
      className="snap-section relative flex min-h-screen w-full flex-col justify-center bg-[#19060A] px-5 pt-28 pb-20 text-[#F5EEE8] sm:px-8"
    >
      <div className="mx-auto w-full max-w-7xl">
        {/* Section Header */}
        <div className="max-w-2xl">
          <p className="font-mono-tabular text-xs font-medium tracking-[0.22em] text-[#D46D77] uppercase">
            03 / 04 · {t.showcase.eyebrow}
          </p>
          <h2 className="font-display mt-2 text-3xl font-bold tracking-tight text-[#F5EEE8] sm:text-5xl">
            {t.showcase.title}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#C9B9B2] sm:text-base">
            {t.showcase.subtitle}
          </p>
        </div>

        {/* Two Generated Looped Video Cards (Non-controllable, click to expand) */}
        <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-2">
          {cards.map((card) => (
            <button
              key={card.workshop.id}
              type="button"
              data-testid={`video-card-${card.workshop.id}`}
              onClick={() => setExpandedCard(card)}
              className="group relative aspect-[16/10] w-full overflow-hidden rounded-xl border border-[#D46D77]/28 bg-[#250A10] text-start shadow-sm transition-transform duration-200 hover:-translate-y-1 hover:border-[#D46D77]/70 focus-visible:outline-2 focus-visible:outline-[#D46D77]"
            >
              {/* Auto-looped, muted, non-controllable HD video */}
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
                className="pointer-events-none h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
              />

              {/* Crisp readability gradient scrim over video */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#180509]/95 via-[#180509]/45 to-[#180509]/25"
              />

              {/* Top Tag + Expand Signifier */}
              <div className="absolute inset-x-0 top-0 flex items-center justify-between p-5">
                <span className="rounded-md border border-[#F5EEE8]/20 bg-[#1B060B]/75 px-2.5 py-1 font-mono-tabular text-[11px] font-medium tracking-wider text-[#F5EEE8] backdrop-blur-xs">
                  {card.tag[lang]}
                </span>
                <span className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#F5EEE8]/20 bg-[#1B060B]/75 text-[#F5EEE8] backdrop-blur-xs transition-colors duration-150 group-hover:border-[#D46D77] group-hover:bg-[#D46D77] group-hover:text-[#1A060A]">
                  <Maximize2 className="h-4 w-4 stroke-[1.75]" />
                </span>
              </div>

              {/* Bottom Description Overlay on Top of Video */}
              <div className="absolute inset-x-0 bottom-0 p-5 sm:p-6">
                <h3 className="font-display text-xl font-bold text-[#F5EEE8] sm:text-2xl">
                  {card.workshop.title[lang]}
                </h3>
                <p className="mt-2 max-w-lg text-sm leading-relaxed text-[#E5D7D0]">
                  {card.workshop.tagline[lang]}
                </p>
                <div className="mt-4 flex items-center justify-between border-t border-[#F5EEE8]/15 pt-3 text-xs font-medium text-[#D46D77]">
                  <span className="flex items-center gap-1.5">
                    <span>{t.showcase.clickToExpand}</span>
                    <ArrowIcon className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-1 rtl:group-hover:-translate-x-1" />
                  </span>
                  <span className="font-mono-tabular text-[#C9B9B2]">
                    {card.workshop.durationHours}h · {card.workshop.seats} {t.showcase.modal.seats}
                  </span>
                </div>
              </div>
            </button>
          ))}
        </div>

        {/* Subtle pointer to the 3rd hybrid track in registration */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#D46D77]/20 bg-[#260A10]/70 px-4 py-3 text-sm text-[#C9B9B2]">
          <span>{t.showcase.thirdTrackNote}</span>
          <button
            type="button"
            onClick={() => onSelectWorkshopToRegister('visual-storytelling')}
            className="inline-flex min-h-[40px] items-center gap-1.5 font-medium text-[#E4848E] hover:text-[#F5EEE8]"
          >
            <span>{WORKSHOPS[2].shortTitle[lang]}</span>
            <ArrowIcon className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Expanded Workshop Modal (Dark 72% Scrim + Larger Non-Controllable Video + Full Details) */}
      {expandedCard && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="workshop-modal-title"
          data-testid="video-expanded-modal"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
        >
          {/* Scrim */}
          <div
            ref={scrimRef}
            onClick={handleCloseModal}
            className="absolute inset-0 bg-black/75 backdrop-blur-sm"
          />

          {/* Expanded Card Surface */}
          <div
            ref={modalBoxRef}
            className="relative z-10 max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-[#D46D77]/35 bg-[#23090E] text-[#F5EEE8] shadow-[0_24px_60px_rgba(0,0,0,0.8)]"
          >
            {/* Enlarged Non-Controllable Video Banner */}
            <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#150407]">
              <video
                src={expandedCard.videoSrc}
                autoPlay
                loop
                muted
                playsInline
                disablePictureInPicture
                controls={false}
                tabIndex={-1}
                className="pointer-events-none h-full w-full object-cover"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#23090E] via-transparent to-black/35" />

              <button
                type="button"
                data-testid="modal-close-btn"
                onClick={handleCloseModal}
                aria-label={t.showcase.modal.close}
                className="absolute end-4 top-4 flex h-11 w-11 items-center justify-center rounded-lg border border-white/25 bg-black/65 text-white backdrop-blur-xs transition-colors hover:bg-[#D46D77] hover:text-[#1A060A]"
              >
                <X className="h-5 w-5 stroke-[2]" />
              </button>

              <span className="absolute start-4 top-4 rounded-md border border-white/20 bg-black/65 px-3 py-1 font-mono-tabular text-[11px] tracking-wider text-[#F5EEE8]">
                {expandedCard.tag[lang]}
              </span>
            </div>

            {/* Workshop Detailed Information */}
            <div className="p-6 sm:p-8">
              <h3 id="workshop-modal-title" className="font-display text-2xl font-bold sm:text-3xl">
                {expandedCard.workshop.title[lang]}
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-[#D8C9C2] sm:text-base">
                {expandedCard.workshop.description[lang]}
              </p>

              {/* Key Metadata Strip */}
              <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="flex items-center gap-3 rounded-lg border border-[#D46D77]/20 bg-[#310E16] p-3.5">
                  <Clock className="h-4 w-4 shrink-0 text-[#D46D77]" />
                  <div>
                    <p className="text-[11px] text-[#C9B9B2] uppercase">{t.showcase.modal.duration}</p>
                    <p className="font-mono-tabular text-sm font-semibold">
                      {expandedCard.workshop.durationHours} {t.showcase.modal.hours}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3 rounded-lg border border-[#D46D77]/20 bg-[#310E16] p-3.5">
                  <Users className="h-4 w-4 shrink-0 text-[#D46D77]" />
                  <div>
                    <p className="text-[11px] text-[#C9B9B2] uppercase">{t.showcase.modal.capacity}</p>
                    <p className="font-mono-tabular text-sm font-semibold">
                      {expandedCard.workshop.seats} {t.showcase.modal.seats}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3 rounded-lg border border-[#D46D77]/20 bg-[#310E16] p-3.5">
                  <Calendar className="h-4 w-4 shrink-0 text-[#D46D77]" />
                  <div>
                    <p className="text-[11px] text-[#C9B9B2] uppercase">{t.showcase.modal.schedule}</p>
                    <p className="text-xs font-semibold">
                      {getDayLabel(expandedCard.workshop.defaultDay)}
                    </p>
                  </div>
                </div>
              </div>

              {/* Curriculum Outcomes & Tools */}
              <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-3">
                <div className="md:col-span-2">
                  <h4 className="text-xs font-semibold tracking-wider text-[#D46D77] uppercase">
                    {t.showcase.modal.curriculum}
                  </h4>
                  <ul className="mt-3 space-y-2.5">
                    {expandedCard.workshop.outcomes[lang].map((item) => (
                      <li key={item} className="flex items-start gap-2.5 text-sm text-[#F5EEE8]/90">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#D46D77] stroke-[2]" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h4 className="text-xs font-semibold tracking-wider text-[#D46D77] uppercase">
                    {t.showcase.modal.tools}
                  </h4>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {expandedCard.workshop.tools.map((tool) => (
                      <span
                        key={tool}
                        className="rounded-md border border-[#F5EEE8]/15 bg-[#341018] px-3 py-1.5 text-xs font-medium text-[#F5EEE8]"
                      >
                        {tool}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Action Footer */}
              <div className="mt-8 flex flex-wrap items-center justify-end gap-3 border-t border-[#F5EEE8]/10 pt-5">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="min-h-[44px] rounded-lg border border-[#F5EEE8]/20 px-4 py-2 text-sm font-medium text-[#C9B9B2] hover:bg-white/5 hover:text-[#F5EEE8]"
                >
                  {t.showcase.modal.close}
                </button>
                <button
                  type="button"
                  data-testid="modal-register-btn"
                  onClick={() => {
                    const id = expandedCard.workshop.id;
                    setExpandedCard(null);
                    onSelectWorkshopToRegister(id);
                  }}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#D46D77] px-5 py-2.5 text-sm font-semibold text-[#1B060A] transition-colors hover:bg-[#E4848E]"
                >
                  <span>{t.showcase.modal.registerThis}</span>
                  <ArrowIcon className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
