import { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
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
  const touchStartYRef = useRef<number | null>(null);

  const goToSection = useCallback((targetIdx: number) => {
    const clamped = Math.max(0, Math.min(SECTION_IDS.length - 1, targetIdx));
    const targetEl = document.getElementById(SECTION_IDS[clamped]);
    if (!targetEl) return;

    const prevIdx = activeIdxRef.current;
    activeIdxRef.current = clamped;
    setActiveIndex(clamped);

    isAnimatingRef.current = true;
    const prevEl = prevIdx !== clamped ? document.getElementById(SECTION_IDS[prevIdx]) : null;

    // Smooth easy-ease fade & subtle tactile end-bump on the entering section
    const dir = clamped >= prevIdx ? 1 : -1;
    if (prevEl) {
      gsap.to(prevEl, { opacity: 0.28, duration: 0.26, ease: 'power2.inOut' });
    }
    gsap.fromTo(
      targetEl,
      { opacity: 0.2, y: dir * 22 },
      { opacity: 1, y: 0, duration: 0.54, delay: 0.08, ease: 'back.out(1.3)' },
    );

    const targetTop = Math.round(targetEl.getBoundingClientRect().top + window.scrollY);
    const scrollObj = { y: window.scrollY };

    gsap.to(scrollObj, {
      y: targetTop,
      duration: 0.62,
      ease: 'power2.inOut',
      onUpdate: () => {
        window.scrollTo(0, scrollObj.y);
      },
      onComplete: () => {
        window.scrollTo(0, targetEl.offsetTop);
        if (prevEl) gsap.set(prevEl, { opacity: 1, y: 0 });
        window.setTimeout(() => {
          isAnimatingRef.current = false;
        }, 120);
      },
    });
  }, []);

  // Directional wheel & touch section snapping ("scrolling a little takes you to the section in that direction")
  useEffect(() => {
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) < 12) return;

      // Allow normal scrolling if user is focused inside a tall overflowing form container on small screens
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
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
      touchStartYRef.current = e.touches[0]?.clientY ?? null;
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (touchStartYRef.current === null || isAnimatingRef.current) return;
      const endY = e.changedTouches[0]?.clientY ?? touchStartYRef.current;
      const deltaY = touchStartYRef.current - endY;
      touchStartYRef.current = null;

      if (Math.abs(deltaY) < 48) return;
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

  // Keep activeIndex synced if scrolled programmatically (e.g. keyboard tab / anchor / tests)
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
