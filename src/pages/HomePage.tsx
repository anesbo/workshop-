import { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { HeroSection } from '../components/HeroSection';
import { LocationSection } from '../components/LocationSection';
import { VideoShowcaseSection } from '../components/VideoShowcaseSection';
import { ReadyRegisterSection } from '../components/ReadyRegisterSection';
import type { WorkshopId } from '../types/workshop';

const SECTION_IDS = ['hero', 'location', 'workshops', 'register'] as const;

export function HomePage({ ready = true }: { ready?: boolean }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [preselectedWorkshop, setPreselectedWorkshop] = useState<WorkshopId | null>(null);
  const [openFormSignal, setOpenFormSignal] = useState(0);

  const activeIdxRef = useRef(0);
  const isProgrammaticRef = useRef(false);
  const scrollObjRef = useRef({ y: 0 });
  const settleTimerRef = useRef<number | null>(null);
  const isTouchingRef = useRef(false);

  const cancelAutoSnap = useCallback(() => {
    if (settleTimerRef.current !== null) {
      window.clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
    if (isProgrammaticRef.current) {
      gsap.killTweensOf(scrollObjRef.current);
      isProgrammaticRef.current = false;
    }
  }, []);

  const goToSection = useCallback(
    (targetIdx: number) => {
      const clamped = Math.max(0, Math.min(SECTION_IDS.length - 1, targetIdx));
      const targetEl = document.getElementById(SECTION_IDS[clamped]);
      if (!targetEl) return;

      if (settleTimerRef.current !== null) {
        window.clearTimeout(settleTimerRef.current);
        settleTimerRef.current = null;
      }

      const prevIdx = activeIdxRef.current;
      activeIdxRef.current = clamped;
      setActiveIndex(clamped);

      gsap.killTweensOf(scrollObjRef.current);
      isProgrammaticRef.current = true;

      if (prevIdx !== clamped) {
        gsap.fromTo(
          targetEl,
          { opacity: 0.55 },
          { opacity: 1, duration: 0.34, ease: 'power2.out', clearProps: 'opacity' },
        );
      }

      const targetTop = targetEl.offsetTop;
      scrollObjRef.current.y = window.scrollY;

      gsap.to(scrollObjRef.current, {
        y: targetTop,
        duration: 0.48,
        ease: 'power3.out',
        onUpdate: () => {
          window.scrollTo(0, scrollObjRef.current.y);
        },
        onComplete: () => {
          window.setTimeout(() => {
            isProgrammaticRef.current = false;
          }, 80);
        },
      });
    },
    [],
  );

  // Native smooth scrolling with NO gesture hijacking:
  // Once scrolling stops for 1 second, smoothly auto-align to the closest section.
  useEffect(() => {
    const findClosestSectionIndex = (): number => {
      const currentY = window.scrollY;
      let closestIdx = 0;
      let minDist = Infinity;
      SECTION_IDS.forEach((id, idx) => {
        const el = document.getElementById(id);
        if (!el) return;
        const dist = Math.abs(el.offsetTop - currentY);
        if (dist < minDist) {
          minDist = dist;
          closestIdx = idx;
        }
      });
      return closestIdx;
    };

    const scheduleSnap = () => {
      if (settleTimerRef.current !== null) {
        window.clearTimeout(settleTimerRef.current);
      }
      settleTimerRef.current = window.setTimeout(() => {
        settleTimerRef.current = null;
        if (isTouchingRef.current || isProgrammaticRef.current) return;

        const closestIdx = findClosestSectionIndex();
        const closestEl = document.getElementById(SECTION_IDS[closestIdx]);
        if (!closestEl) return;

        // Only glide if not already aligned within 4px
        if (Math.abs(closestEl.offsetTop - window.scrollY) > 4) {
          goToSection(closestIdx);
        }
      }, 500);
    };

    const onScroll = () => {
      if (isProgrammaticRef.current) return;
      const closestIdx = findClosestSectionIndex();
      if (closestIdx !== activeIdxRef.current) {
        activeIdxRef.current = closestIdx;
        setActiveIndex(closestIdx);
      }
      scheduleSnap();
    };

    // Interruptible motion: if user touches or wheels during an auto-snap, yield immediately
    const onUserInterrupt = () => {
      cancelAutoSnap();
    };

    const onTouchStart = () => {
      isTouchingRef.current = true;
      cancelAutoSnap();
    };

    const onTouchEnd = () => {
      isTouchingRef.current = false;
      scheduleSnap();
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('wheel', onUserInterrupt, { passive: true });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });

    return () => {
      if (settleTimerRef.current !== null) window.clearTimeout(settleTimerRef.current);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('wheel', onUserInterrupt);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchend', onTouchEnd);
    };
  }, [goToSection, cancelAutoSnap]);

  const handleSelectWorkshopToRegister = (workshopId: WorkshopId) => {
    setPreselectedWorkshop(workshopId);
    setOpenFormSignal((n) => n + 1);
    goToSection(3);
  };

  return (
    <div className="min-h-screen w-full bg-[#050507] text-white">
      <Navbar
        activeSection={SECTION_IDS[activeIndex]}
        onNavigateSection={goToSection}
      />

      {/* Side Section Progress Rail */}
      <aside
        aria-label="Section indicators"
        className="fixed end-4 top-1/2 z-30 hidden -translate-y-1/2 flex-col gap-2.5 md:flex"
      >
        {SECTION_IDS.map((id, idx) => {
          const active = idx === activeIndex;
          return (
            <button
              key={id}
              type="button"
              aria-label={`Jump to ${id}`}
              onClick={() => goToSection(idx)}
              className={`h-2.5 w-2.5 rounded-full transition-all duration-200 ${
                active
                  ? 'scale-125 bg-[#D46D77] ring-4 ring-[#D46D77]/25'
                  : 'bg-white/25 hover:bg-white/60'
              }`}
            />
          );
        })}
      </aside>

      {/* Bottom-Right Floating Controls: Scroll-Down (ONLY on Section 2) beside Back-to-Top (below Hero) */}
      <div className="pointer-events-none fixed right-4 bottom-4 z-40 flex items-center gap-2 sm:right-6 sm:bottom-6">
        <button
          type="button"
          data-testid="location-scroll-down-btn"
          aria-label="Scroll to Workshops"
          onClick={() => goToSection(2)}
          className={`flex h-10 w-10 items-center justify-center rounded-full border border-[#D46D77]/55 bg-black/80 text-white shadow-[0_8px_24px_rgba(0,0,0,0.85)] backdrop-blur-md transition-all duration-250 ease-out hover:border-[#D46D77] hover:bg-[#D46D77] hover:text-black active:scale-95 sm:h-11 sm:w-11 ${
            activeIndex === 1
              ? 'pointer-events-auto translate-y-0 scale-100 opacity-100'
              : 'pointer-events-none translate-y-4 scale-90 opacity-0'
          }`}
        >
          <ArrowDown className="h-4 w-4 stroke-[2.2]" />
        </button>

        <button
          type="button"
          data-testid="back-to-top-btn"
          aria-label="Back to Hero"
          onClick={() => goToSection(0)}
          className={`flex h-10 w-10 items-center justify-center rounded-full border border-[#D46D77]/55 bg-black/80 text-white shadow-[0_8px_24px_rgba(0,0,0,0.85)] backdrop-blur-md transition-all duration-250 ease-out hover:border-[#D46D77] hover:bg-[#D46D77] hover:text-black active:scale-95 sm:h-11 sm:w-11 ${
            activeIndex > 0
              ? 'pointer-events-auto translate-y-0 scale-100 opacity-100'
              : 'pointer-events-none translate-y-4 scale-90 opacity-0'
          }`}
        >
          <ArrowUp className="h-4 w-4 stroke-[2.2]" />
        </button>
      </div>

      <main>
        <HeroSection onNavigateSection={goToSection} ready={ready} />
        <LocationSection />
        <VideoShowcaseSection onSelectWorkshopToRegister={handleSelectWorkshopToRegister} />
        <ReadyRegisterSection
          preselectedWorkshop={preselectedWorkshop}
          forceOpenFormSignal={openFormSignal}
        />
      </main>
    </div>
  );
}
