import { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ArrowUp } from 'lucide-react';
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
  const isAnimatingRef = useRef(false);
  const scrollObjRef = useRef({ y: 0 });
  const touchStartYRef = useRef<number | null>(null);
  const touchBlockedRef = useRef(false);

  const goToSection = useCallback((targetIdx: number) => {
    const clamped = Math.max(0, Math.min(SECTION_IDS.length - 1, targetIdx));
    const targetEl = document.getElementById(SECTION_IDS[clamped]);
    if (!targetEl) return;

    const prevIdx = activeIdxRef.current;
    activeIdxRef.current = clamped;
    setActiveIndex(clamped);

    isAnimatingRef.current = true;
    gsap.killTweensOf(scrollObjRef.current);

    // Lightweight opacity fade only (no heavy section transform that causes WebGL/video frame hitch)
    if (prevIdx !== clamped) {
      gsap.fromTo(
        targetEl,
        { opacity: 0.42 },
        { opacity: 1, duration: 0.38, ease: 'power2.out', clearProps: 'opacity' },
      );
    }

    const targetTop = targetEl.offsetTop;
    scrollObjRef.current.y = window.scrollY;

    gsap.to(scrollObjRef.current, {
      y: targetTop,
      duration: 0.5,
      ease: 'power3.out',
      onUpdate: () => {
        window.scrollTo(0, scrollObjRef.current.y);
      },
      onComplete: () => {
        window.setTimeout(() => {
          isAnimatingRef.current = false;
        }, 70);
      },
    });
  }, []);

  // Directional wheel & touch section snapping
  useEffect(() => {
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) < 12) return;

      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.closest('[data-allow-inner-scroll="true"]'))
      ) {
        return;
      }

      e.preventDefault();
      if (isAnimatingRef.current) return;

      const direction = e.deltaY > 0 ? 1 : -1;
      const next = activeIdxRef.current + direction;
      if (next !== activeIdxRef.current && next >= 0 && next < SECTION_IDS.length) {
        goToSection(next);
      }
    };

    const onTouchStart = (e: TouchEvent) => {
      const target = e.target as HTMLElement | null;
      // Never hijack touch drags inside the interactive 3D Globe / Venue canvas or scrollable expanded cards
      if (
        target &&
        (target.closest('[data-globe-interactive="true"]') ||
          target.closest('[data-allow-inner-scroll="true"]'))
      ) {
        touchBlockedRef.current = true;
        touchStartYRef.current = null;
        return;
      }
      touchBlockedRef.current = false;
      touchStartYRef.current = e.touches[0]?.clientY ?? null;
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (touchBlockedRef.current || touchStartYRef.current === null || isAnimatingRef.current) {
        touchBlockedRef.current = false;
        return;
      }
      const endY = e.changedTouches[0]?.clientY ?? touchStartYRef.current;
      const deltaY = touchStartYRef.current - endY;
      touchStartYRef.current = null;

      if (Math.abs(deltaY) < 52) return;
      const direction = deltaY > 0 ? 1 : -1;
      const next = activeIdxRef.current + direction;
      if (next >= 0 && next < SECTION_IDS.length) {
        goToSection(next);
      }
    };

    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });

    return () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchend', onTouchEnd);
    };
  }, [goToSection]);

  // Keep activeIndex synced if scrolled programmatically
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (isAnimatingRef.current) return;
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        const topId = visible[0]?.target.id;
        const idx = SECTION_IDS.indexOf(topId as (typeof SECTION_IDS)[number]);
        if (idx >= 0) {
          activeIdxRef.current = idx;
          setActiveIndex(idx);
        }
      },
      { threshold: [0.45, 0.7] },
    );

    SECTION_IDS.forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, []);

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

      {/* Small Bottom-Right Back-to-Top Arrow (visible below Hero) */}
      <button
        type="button"
        data-testid="back-to-top-btn"
        aria-label="Back to Hero"
        onClick={() => goToSection(0)}
        className={`fixed right-4 bottom-4 z-40 flex h-10 w-10 items-center justify-center rounded-full border border-[#D46D77]/55 bg-black/80 text-white shadow-[0_8px_24px_rgba(0,0,0,0.85)] backdrop-blur-md transition-all duration-250 ease-out hover:border-[#D46D77] hover:bg-[#D46D77] hover:text-black active:scale-95 sm:right-6 sm:bottom-6 sm:h-11 sm:w-11 ${
          activeIndex > 0
            ? 'translate-y-0 scale-100 opacity-100'
            : 'pointer-events-none translate-y-4 scale-90 opacity-0'
        }`}
      >
        <ArrowUp className="h-4 w-4 stroke-[2.2]" />
      </button>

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
