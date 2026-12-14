import { useEffect, useRef, type RefObject } from 'react';
import gsap from 'gsap';

// Track global vertical scroll direction across all sections
let lastScrollY = typeof window !== 'undefined' ? window.scrollY : 0;
let currentScrollDir: 'down' | 'up' = 'down';
let scrollListenerAttached = false;

function ensureScrollDirectionTracker() {
  if (scrollListenerAttached || typeof window === 'undefined') return;
  scrollListenerAttached = true;
  window.addEventListener(
    'scroll',
    () => {
      const y = window.scrollY;
      if (Math.abs(y - lastScrollY) > 2) {
        currentScrollDir = y >= lastScrollY ? 'down' : 'up';
        lastScrollY = y;
      }
    },
    { passive: true },
  );
}

interface UseScrollTextFadeOptions {
  /** Selector for text elements inside the section to animate */
  selector?: string;
  /** Gate initial playback (e.g. wait until preloader finishes) */
  enabled?: boolean;
  /** Optional dynamic guard checked at trigger time (e.g. skip while 3D area zoom hides text) */
  shouldAnimate?: () => boolean;
}

/**
 * Repeatable, direction-aware GSAP text fade-in hook.
 * Every time the section leaves and re-enters the viewport (scrolling down OR up),
 * all matching text elements smoothly fade and glide in again.
 */
export function useScrollTextFade(
  sectionRef: RefObject<HTMLElement | null>,
  { selector = '[data-fade-text]', enabled = true, shouldAnimate }: UseScrollTextFadeOptions = {},
) {
  const selectorRef = useRef(selector);
  selectorRef.current = selector;
  const shouldAnimateRef = useRef(shouldAnimate);
  shouldAnimateRef.current = shouldAnimate;

  useEffect(() => {
    if (!enabled) return;
    const section = sectionRef.current;
    if (!section) return;

    ensureScrollDirectionTracker();

    let isVisible = false;
    let hasPlayedInitial = false;

    const getTargets = () =>
      Array.from(section.querySelectorAll<HTMLElement>(selectorRef.current));

    const playFadeIn = (dir: 'down' | 'up') => {
      if (shouldAnimateRef.current && !shouldAnimateRef.current()) return;
      const targets = getTargets();
      if (targets.length === 0) return;

      gsap.killTweensOf(targets);
      const fromY = dir === 'up' ? -20 : 20;
      gsap.fromTo(
        targets,
        { opacity: 0, y: fromY },
        {
          opacity: 1,
          y: 0,
          duration: 0.46,
          stagger: 0.055,
          ease: 'power3.out',
          overwrite: 'auto',
          clearProps: 'transform',
        },
      );
    };

    const resetHidden = () => {
      if (shouldAnimateRef.current && !shouldAnimateRef.current()) return;
      const targets = getTargets();
      if (targets.length === 0) return;
      gsap.killTweensOf(targets);
      gsap.set(targets, { opacity: 0 });
    };

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;

        if (entry.isIntersecting && entry.intersectionRatio >= 0.16) {
          if (!isVisible) {
            isVisible = true;
            hasPlayedInitial = true;
            playFadeIn(currentScrollDir);
          }
        } else if (!entry.isIntersecting || entry.intersectionRatio <= 0.04) {
          if (isVisible || !hasPlayedInitial) {
            isVisible = false;
            resetHidden();
          }
        }
      },
      { threshold: [0, 0.04, 0.16, 0.35] },
    );

    observer.observe(section);

    return () => {
      observer.disconnect();
      const targets = getTargets();
      if (targets.length > 0) gsap.killTweensOf(targets);
    };
  }, [sectionRef, enabled]);
}
