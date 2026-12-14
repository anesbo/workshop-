import { useEffect, useRef } from 'react';
import gsap from 'gsap';

interface FloatingGlassIconsProps {
  variant?: 'hero' | 'register';
}

interface IconTileSpec {
  id: string;
  depth: number;
  className: string;
  svgSize: string;
  glitchDur: string;
  glitchDelay: string;
  svg: React.ReactNode;
}

const HERO_TILES: IconTileSpec[] = [
  {
    id: 'h-timeline',
    depth: 42,
    className: 'left-[4%] top-[23%] h-11 w-11 sm:left-[5%] sm:top-[22%] sm:h-24 sm:w-24',
    svgSize: 'h-6 w-6 sm:h-12 sm:w-12',
    glitchDur: '1.6s',
    glitchDelay: '0.1s',
    svg: (
      <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.75">
        <rect x="6" y="10" width="36" height="28" rx="5" />
        <line x1="6" y1="18" x2="42" y2="18" strokeOpacity="0.6" />
        <rect x="10" y="22" width="11" height="5" rx="1.5" fill="#D46D77" stroke="none" />
        <rect x="24" y="22" width="13" height="5" rx="1.5" stroke="#FFFFFF" />
        <rect x="14" y="30" width="19" height="4" rx="1.5" fill="rgba(255,255,255,0.45)" stroke="none" />
        <line x1="22" y1="12" x2="22" y2="38" stroke="#EB8490" strokeWidth="2.2" />
        <polygon points="19,11 25,11 22,16" fill="#EB8490" stroke="none" />
      </svg>
    ),
  },
  {
    id: 'h-film',
    depth: -30,
    className: 'left-[8%] bottom-[20%] h-9 w-9 sm:left-[13%] sm:bottom-[18%] sm:h-16 sm:w-16',
    svgSize: 'h-5 w-5 sm:h-9 sm:w-9',
    glitchDur: '2.1s',
    glitchDelay: '0.6s',
    svg: (
      <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.8">
        <rect x="7" y="9" width="34" height="30" rx="5" />
        <line x1="14" y1="9" x2="14" y2="39" strokeOpacity="0.65" />
        <line x1="34" y1="9" x2="34" y2="39" strokeOpacity="0.65" />
        <line x1="7" y1="19" x2="14" y2="19" />
        <line x1="7" y1="29" x2="14" y2="29" />
        <line x1="34" y1="19" x2="41" y2="19" />
        <line x1="34" y1="29" x2="41" y2="29" />
        <polygon points="21,18 31,24 21,30" fill="#D46D77" stroke="none" />
      </svg>
    ),
  },
  {
    id: 'h-razor',
    depth: 26,
    className: 'left-[22%] top-[37%] hidden h-13 w-13 lg:flex',
    svgSize: 'h-7 w-7',
    glitchDur: '1.5s',
    glitchDelay: '0.9s',
    svg: (
      <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.9">
        <circle cx="15" cy="16" r="4.8" />
        <circle cx="15" cy="32" r="4.8" />
        <line x1="19" y1="18.5" x2="38" y2="32" stroke="#EB8490" strokeWidth="2.1" />
        <line x1="19" y1="29.5" x2="38" y2="16" />
      </svg>
    ),
  },
  {
    id: 'h-terminal',
    depth: -36,
    className: 'right-[5%] top-[21%] h-10 w-10 sm:right-[6%] sm:top-[19%] sm:h-18 sm:w-18',
    svgSize: 'h-5.5 w-5.5 sm:h-10 sm:w-10',
    glitchDur: '1.8s',
    glitchDelay: '0.3s',
    svg: (
      <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.8">
        <rect x="6" y="9" width="36" height="30" rx="5" />
        <line x1="6" y1="17" x2="42" y2="17" strokeOpacity="0.6" />
        <polyline points="14,23 20,27.5 14,32" stroke="#EB8490" strokeWidth="2.3" />
        <line x1="24" y1="32" x2="35" y2="32" stroke="#FFFFFF" strokeWidth="2.3" />
        <circle cx="12" cy="13" r="1.5" fill="#D46D77" stroke="none" />
        <circle cx="17" cy="13" r="1.5" fill="#FFFFFF" stroke="none" />
      </svg>
    ),
  },
  {
    id: 'h-neural',
    depth: 38,
    className: 'right-[6%] bottom-[21%] h-11 w-11 sm:right-[10%] sm:bottom-[20%] sm:h-24 sm:w-24',
    svgSize: 'h-6 w-6 sm:h-12 sm:w-12',
    glitchDur: '2.2s',
    glitchDelay: '0.7s',
    svg: (
      <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.75">
        <line x1="12" y1="16" x2="24" y2="12" strokeOpacity="0.6" />
        <line x1="12" y1="16" x2="24" y2="24" strokeOpacity="0.6" />
        <line x1="12" y1="32" x2="24" y2="24" strokeOpacity="0.6" />
        <line x1="12" y1="32" x2="24" y2="36" strokeOpacity="0.6" />
        <line x1="24" y1="12" x2="36" y2="24" stroke="#EB8490" />
        <line x1="24" y1="24" x2="36" y2="24" stroke="#EB8490" />
        <line x1="24" y1="36" x2="36" y2="24" stroke="#EB8490" />
        <circle cx="12" cy="16" r="3.4" fill="#FFFFFF" />
        <circle cx="12" cy="32" r="3.4" fill="#FFFFFF" />
        <circle cx="24" cy="12" r="3.2" fill="#D46D77" />
        <circle cx="24" cy="24" r="3.8" fill="#FFFFFF" />
        <circle cx="24" cy="36" r="3.2" fill="#D46D77" />
        <circle cx="36" cy="24" r="4.2" fill="#EB8490" />
      </svg>
    ),
  },
  {
    id: 'h-spark',
    depth: -24,
    className: 'right-[22%] top-[34%] hidden h-14 w-14 lg:flex',
    svgSize: 'h-8 w-8',
    glitchDur: '1.65s',
    glitchDelay: '1.1s',
    svg: (
      <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.8">
        <path
          d="M24 7 L27.8 20.2 L41 24 L27.8 27.8 L24 41 L20.2 27.8 L7 24 L20.2 20.2 Z"
          fill="rgba(212,109,119,0.34)"
          stroke="#EB8490"
        />
        <circle cx="24" cy="24" r="3.2" fill="#FFFFFF" stroke="none" />
      </svg>
    ),
  },
];

// Completely distinct icons & asymmetric coordinates for Section 4 (Registration)
const REGISTER_TILES: IconTileSpec[] = [
  {
    id: 'r-clapper',
    depth: -34,
    className: 'left-[3%] top-[6%] h-9 w-9 sm:left-[4%] sm:top-[14%] sm:h-17 sm:w-17',
    svgSize: 'h-5 w-5 sm:h-9 sm:w-9',
    glitchDur: '1.7s',
    glitchDelay: '0.2s',
    svg: (
      <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.8">
        <rect x="7" y="18" width="34" height="22" rx="4" />
        <path d="M7 18 L41 18 L39 10 L9 10 Z" />
        <line x1="15" y1="10" x2="19" y2="18" stroke="#EB8490" strokeWidth="2" />
        <line x1="25" y1="10" x2="29" y2="18" stroke="#EB8490" strokeWidth="2" />
        <line x1="34" y1="10" x2="37" y2="18" stroke="#EB8490" strokeWidth="2" />
      </svg>
    ),
  },
  {
    id: 'r-audio',
    depth: 36,
    className: 'left-[3%] bottom-[6%] h-10 w-10 sm:left-[8%] sm:top-[56%] sm:bottom-auto sm:h-23 sm:w-23',
    svgSize: 'h-5.5 w-5.5 sm:h-12 sm:w-12',
    glitchDur: '2.0s',
    glitchDelay: '0.5s',
    svg: (
      <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
        <line x1="10" y1="20" x2="10" y2="28" />
        <line x1="16" y1="13" x2="16" y2="35" stroke="#EB8490" />
        <line x1="22" y1="18" x2="22" y2="30" />
        <line x1="28" y1="9" x2="28" y2="39" stroke="#D46D77" />
        <line x1="34" y1="16" x2="34" y2="32" />
        <line x1="40" y1="21" x2="40" y2="27" stroke="#EB8490" />
      </svg>
    ),
  },
  {
    id: 'r-pass',
    depth: -26,
    className: 'left-[15%] bottom-[8%] hidden h-13 w-13 xl:flex',
    svgSize: 'h-7 w-7',
    glitchDur: '1.55s',
    glitchDelay: '0.85s',
    svg: (
      <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.8">
        <rect x="6" y="13" width="36" height="22" rx="4" />
        <circle cx="16" cy="24" r="3.5" fill="#D46D77" stroke="none" />
        <line x1="24" y1="20" x2="36" y2="20" />
        <line x1="24" y1="27" x2="33" y2="27" strokeOpacity="0.65" />
      </svg>
    ),
  },
  {
    id: 'r-chip',
    depth: 40,
    className: 'right-[3%] top-[6%] h-10 w-10 sm:right-[5%] sm:top-[30%] sm:h-24 sm:w-24',
    svgSize: 'h-5.5 w-5.5 sm:h-12 sm:w-12',
    glitchDur: '1.85s',
    glitchDelay: '0.35s',
    svg: (
      <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.8">
        <rect x="14" y="14" width="20" height="20" rx="4" />
        <rect x="19" y="19" width="10" height="10" rx="2" fill="rgba(212,109,119,0.4)" stroke="#EB8490" />
        <line x1="19" y1="7" x2="19" y2="14" />
        <line x1="29" y1="7" x2="29" y2="14" />
        <line x1="19" y1="34" x2="19" y2="41" />
        <line x1="29" y1="34" x2="29" y2="41" />
        <line x1="7" y1="19" x2="14" y2="19" />
        <line x1="7" y1="29" x2="14" y2="29" />
        <line x1="34" y1="19" x2="41" y2="19" />
        <line x1="34" y1="29" x2="41" y2="29" />
      </svg>
    ),
  },
  {
    id: 'r-aperture',
    depth: -32,
    className: 'right-[3%] bottom-[6%] h-9 w-9 sm:right-[12%] sm:bottom-[13%] sm:h-16 sm:w-16',
    svgSize: 'h-5 w-5 sm:h-9 sm:w-9',
    glitchDur: '2.15s',
    glitchDelay: '0.75s',
    svg: (
      <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.8">
        <circle cx="24" cy="24" r="15" />
        <circle cx="24" cy="24" r="5" stroke="#EB8490" />
        <line x1="24" y1="9" x2="29" y2="21" />
        <line x1="38" y1="19" x2="27" y2="27" />
        <line x1="30" y1="38" x2="21" y2="28" />
        <line x1="11" y1="29" x2="21" y2="21" />
      </svg>
    ),
  },
  {
    id: 'r-pen',
    depth: 28,
    className: 'right-[14%] top-[10%] hidden h-13 w-13 xl:flex',
    svgSize: 'h-7 w-7',
    glitchDur: '1.6s',
    glitchDelay: '1.05s',
    svg: (
      <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.8">
        <path d="M12 36 L19 16 L36 12 L32 29 Z" />
        <line x1="12" y1="36" x2="25" y2="23" stroke="#EB8490" />
        <circle cx="26" cy="22" r="2.6" fill="#FFFFFF" stroke="none" />
      </svg>
    ),
  },
];

/**
 * Varied-size 3D Liquid Glass icons with periodic chromatic glitch distortion
 * and active mouse-follow + 3D perspective rotation.
 */
export function FloatingGlassIcons({ variant = 'hero' }: FloatingGlassIconsProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const tilesSpec = variant === 'hero' ? HERO_TILES : REGISTER_TILES;

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;

    const tiles = Array.from(wrap.querySelectorAll<HTMLElement>('[data-glass-tile]'));

    const ambientTweens = tiles.map((el, i) =>
      gsap.to(el, {
        y: i % 2 === 0 ? -15 : 15,
        rotationZ: i % 2 === 0 ? 6 : -6,
        duration: 2.9 + (i % 3) * 0.65,
        repeat: -1,
        yoyo: true,
        ease: 'sine.inOut',
      }),
    );

    const onPointerMove = (e: PointerEvent) => {
      const cx = window.innerWidth / 2;
      const cy = window.innerHeight / 2;
      const globalNx = (e.clientX - cx) / Math.max(1, cx);
      const globalNy = (e.clientY - cy) / Math.max(1, cy);

      tiles.forEach((el) => {
        const rect = el.getBoundingClientRect();
        const tx = rect.left + rect.width / 2;
        const ty = rect.top + rect.height / 2;
        const dx = e.clientX - tx;
        const dy = e.clientY - ty;
        const dist = Math.hypot(dx, dy);
        const proximity = Math.max(0, 1 - dist / 440);

        const depth = Number(el.dataset.depth || 32);
        const pullX = globalNx * depth + (dx / Math.max(80, dist)) * proximity * 24;
        const pullY = globalNy * (depth * 0.5) + (dy / Math.max(80, dist)) * proximity * 20;

        const rotY = Math.max(-28, Math.min(28, (dx / 230) * 22));
        const rotX = Math.max(-28, Math.min(28, -(dy / 230) * 22));

        gsap.to(el, {
          x: pullX,
          marginTop: pullY * 0.35,
          rotateX: rotX,
          rotateY: rotY,
          scale: 1 + proximity * 0.14,
          duration: 0.36,
          ease: 'back.out(1.2)',
          overwrite: 'auto',
        });
      });
    };

    const onPointerLeave = () => {
      tiles.forEach((el) => {
        gsap.to(el, {
          x: 0,
          marginTop: 0,
          rotateX: 0,
          rotateY: 0,
          scale: 1,
          duration: 0.52,
          ease: 'back.out(1.25)',
        });
      });
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('pointerleave', onPointerLeave);

    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerleave', onPointerLeave);
      ambientTweens.forEach((tw) => tw.kill());
    };
  }, []);

  return (
    <div
      ref={wrapRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
      style={{ perspective: '950px' }}
    >
      {tilesSpec.map((tile) => (
        <div
          key={tile.id}
          data-glass-tile
          data-depth={tile.depth}
          className={`liquid-glass-icon pointer-events-none absolute flex items-center justify-center rounded-2xl text-white will-change-transform ${tile.className}`}
        >
          <div
            className={`glass-glitch-svg relative z-10 ${tile.svgSize}`}
            style={
              {
                '--glitch-dur': tile.glitchDur,
                '--glitch-delay': tile.glitchDelay,
              } as React.CSSProperties
            }
          >
            {tile.svg}
          </div>
        </div>
      ))}
    </div>
  );
}
