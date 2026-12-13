import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';

interface PreloaderProps {
  onReady: () => void;
}

const PRELOAD_IMAGES = ['/assets/logo-emblem.png', '/assets/logo-full.png'];

function preloadImage(src: string): Promise<void> {
  return new Promise((resolve) => {
    const img = new Image();
    img.src = src;
    if (img.complete) {
      img.decode?.().catch(() => undefined).finally(resolve);
      return;
    }
    img.onload = () => {
      img.decode?.().catch(() => undefined).finally(resolve);
    };
    img.onerror = () => resolve();
  });
}

/**
 * Full-screen beating Esperanza Club logo preloader.
 * Preloads logos & fonts before revealing the site so hosted pages
 * never flash unloaded images or unstyled text.
 */
export function Preloader({ onReady }: PreloaderProps) {
  const [done, setDone] = useState(false);
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const logoRef = useRef<HTMLDivElement | null>(null);
  const ringRef = useRef<HTMLDivElement | null>(null);
  const barRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    // Heartbeat pulse animation on the Esperanza emblem
    const beatTl = gsap.timeline({ repeat: -1 });
    if (logoRef.current && ringRef.current) {
      beatTl
        .to(logoRef.current, { scale: 1.09, duration: 0.22, ease: 'power2.out' })
        .to(ringRef.current, { scale: 1.32, opacity: 0.48, duration: 0.24, ease: 'power2.out' }, '<')
        .to(logoRef.current, { scale: 0.99, duration: 0.18, ease: 'power2.inOut' })
        .to(logoRef.current, { scale: 1.055, duration: 0.16, ease: 'power2.out' })
        .to(ringRef.current, { scale: 1.5, opacity: 0, duration: 0.42, ease: 'power2.out' }, '<')
        .to(logoRef.current, { scale: 1, duration: 0.34, ease: 'power2.inOut' })
        .set(ringRef.current, { scale: 0.92, opacity: 0.2 });
    }

    if (barRef.current) {
      gsap.fromTo(
        barRef.current,
        { scaleX: 0.08 },
        { scaleX: 0.78, duration: 0.75, ease: 'power2.out' },
      );
    }

    const minBeatDelay = new Promise<void>((r) => window.setTimeout(r, 650));
    const maxTimeout = new Promise<void>((r) => window.setTimeout(r, 2400));

    const assetsReady = Promise.all([
      ...PRELOAD_IMAGES.map(preloadImage),
      document.fonts?.ready.catch(() => undefined) ?? Promise.resolve(),
    ]).then(() => undefined);

    Promise.all([minBeatDelay, Promise.race([assetsReady, maxTimeout])]).then(() => {
      if (cancelled) return;
      beatTl.kill();
      if (barRef.current) {
        gsap.to(barRef.current, { scaleX: 1, duration: 0.18, ease: 'power2.out' });
      }
      gsap.to(logoRef.current, {
        scale: 1.14,
        opacity: 0,
        duration: 0.34,
        delay: 0.08,
        ease: 'power2.in',
      });
      gsap.to(overlayRef.current, {
        opacity: 0,
        duration: 0.38,
        delay: 0.14,
        ease: 'power3.inOut',
        onComplete: () => {
          if (cancelled) return;
          document.body.style.overflow = prevOverflow;
          setDone(true);
          onReady();
        },
      });
    });

    return () => {
      cancelled = true;
      beatTl.kill();
      document.body.style.overflow = prevOverflow;
    };
  }, [onReady]);

  if (done) return null;

  return (
    <div
      ref={overlayRef}
      data-testid="preloader"
      aria-label="Loading Esperanza Club"
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#050507] px-6"
    >
      <div className="relative flex items-center justify-center">
        {/* Soft pink heartbeat aura ring */}
        <div
          ref={ringRef}
          aria-hidden="true"
          className="pointer-events-none absolute h-36 w-36 rounded-full border border-[#D46D77]/60 bg-[#D46D77]/12 blur-[2px] sm:h-44 sm:w-44"
        />

        {/* Beating Esperanza Club Emblem */}
        <div ref={logoRef} className="relative z-10 flex flex-col items-center">
          <img
            src="/assets/logo-emblem.png"
            alt="Esperanza Club"
            width={180}
            height={90}
            loading="eager"
            decoding="sync"
            className="w-36 object-contain drop-shadow-[0_12px_30px_rgba(212,109,119,0.3)] sm:w-44"
          />
        </div>
      </div>

      {/* Minimal thin pink loading bar */}
      <div className="mt-8 h-[2px] w-32 overflow-hidden rounded-full bg-white/12 sm:w-40">
        <div
          ref={barRef}
          className="h-full w-full origin-left bg-[#D46D77]"
        />
      </div>
    </div>
  );
}
