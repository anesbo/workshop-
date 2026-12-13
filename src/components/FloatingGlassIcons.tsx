import { useEffect, useRef } from 'react';
import gsap from 'gsap';

interface FloatingGlassIconsProps {
  variant?: 'hero' | 'register';
}

/**
 * 3D Liquid Glass Video Editing & AI Prompting icons on the background.
 * Continuously float AND actively rotate in 3D + magnetically lean toward the mouse pointer.
 */
export function FloatingGlassIcons({ variant = 'hero' }: FloatingGlassIconsProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;

    const tiles = Array.from(wrap.querySelectorAll<HTMLElement>('[data-glass-tile]'));

    // Continuous 3D ambient floating bob & gentle tilt
    const ambientTweens = tiles.map((el, i) =>
      gsap.to(el, {
        y: i % 2 === 0 ? -16 : 16,
        rotationZ: i % 2 === 0 ? 5 : -5,
        duration: 2.8 + (i % 3) * 0.7,
        repeat: -1,
        yoyo: true,
        ease: 'sine.inOut',
      }),
    );

    // Interactive mouse follow + 3D perspective rotation toward cursor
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
        const proximity = Math.max(0, 1 - dist / 460);

        const depth = Number(el.dataset.depth || 34);
        const pullX = globalNx * depth + (dx / Math.max(80, dist)) * proximity * 26;
        const pullY = globalNy * (depth * 0.55) + (dy / Math.max(80, dist)) * proximity * 22;

        // 3D look-at rotation toward cursor
        const rotY = Math.max(-28, Math.min(28, (dx / 240) * 22));
        const rotX = Math.max(-28, Math.min(28, -(dy / 240) * 22));

        gsap.to(el, {
          x: pullX,
          marginTop: pullY * 0.4,
          rotateX: rotX,
          rotateY: rotY,
          scale: 1 + proximity * 0.14,
          duration: 0.32,
          ease: 'power2.out',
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
          duration: 0.5,
          ease: 'power3.out',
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

  const baseCls =
    'liquid-glass-icon pointer-events-none absolute flex h-16 w-16 items-center justify-center rounded-2xl text-white sm:h-20 sm:w-20 will-change-transform';

  const positions =
    variant === 'hero'
      ? [
          'left-[5%] top-[24%]',
          'left-[11%] bottom-[20%]',
          'left-[20%] top-[35%] hidden lg:flex',
          'right-[5%] top-[24%]',
          'right-[11%] bottom-[20%]',
          'right-[20%] top-[35%] hidden lg:flex',
        ]
      : [
          'left-[4%] top-[20%]',
          'left-[7%] bottom-[16%]',
          'left-[16%] top-[52%] hidden xl:flex',
          'right-[4%] top-[20%]',
          'right-[7%] bottom-[16%]',
          'right-[16%] top-[52%] hidden xl:flex',
        ];

  return (
    <div
      ref={wrapRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
      style={{ perspective: '950px' }}
    >
      {/* 1. Video Editing: Multi-track Timeline & Playhead */}
      <div data-glass-tile data-depth="38" className={`${baseCls} ${positions[0]}`}>
        <svg viewBox="0 0 48 48" className="relative z-10 h-10 w-10 drop-shadow-[0_4px_10px_rgba(212,109,119,0.5)]" fill="none" stroke="currentColor" strokeWidth="1.8">
          <rect x="6" y="10" width="36" height="28" rx="5" />
          <line x1="6" y1="18" x2="42" y2="18" strokeOpacity="0.6" />
          <rect x="10" y="22" width="11" height="5" rx="1.5" fill="#D46D77" stroke="none" />
          <rect x="24" y="22" width="13" height="5" rx="1.5" stroke="#FFFFFF" />
          <rect x="14" y="30" width="19" height="4" rx="1.5" fill="rgba(255,255,255,0.45)" stroke="none" />
          <line x1="22" y1="12" x2="22" y2="38" stroke="#EB8490" strokeWidth="2.2" />
          <polygon points="19,11 25,11 22,16" fill="#EB8490" stroke="none" />
        </svg>
      </div>

      {/* 2. Video Editing: Film Frame & Play */}
      <div data-glass-tile data-depth="-32" className={`${baseCls} ${positions[1]}`}>
        <svg viewBox="0 0 48 48" className="relative z-10 h-10 w-10 drop-shadow-[0_4px_10px_rgba(212,109,119,0.5)]" fill="none" stroke="currentColor" strokeWidth="1.8">
          <rect x="7" y="9" width="34" height="30" rx="5" />
          <line x1="14" y1="9" x2="14" y2="39" strokeOpacity="0.65" />
          <line x1="34" y1="9" x2="34" y2="39" strokeOpacity="0.65" />
          <line x1="7" y1="19" x2="14" y2="19" />
          <line x1="7" y1="29" x2="14" y2="29" />
          <line x1="34" y1="19" x2="41" y2="19" />
          <line x1="34" y1="29" x2="41" y2="29" />
          <polygon points="21,18 31,24 21,30" fill="#D46D77" stroke="none" />
        </svg>
      </div>

      {/* 3. Video Editing: Precision Razor / Cut */}
      <div data-glass-tile data-depth="28" className={`${baseCls} ${positions[2]}`}>
        <svg viewBox="0 0 48 48" className="relative z-10 h-10 w-10 drop-shadow-[0_4px_10px_rgba(212,109,119,0.5)]" fill="none" stroke="currentColor" strokeWidth="1.8">
          <circle cx="15" cy="16" r="4.8" />
          <circle cx="15" cy="32" r="4.8" />
          <line x1="19" y1="18.5" x2="38" y2="32" stroke="#EB8490" strokeWidth="2.1" />
          <line x1="19" y1="29.5" x2="38" y2="16" />
        </svg>
      </div>

      {/* 4. AI Prompting: Prompt Terminal >_ */}
      <div data-glass-tile data-depth="-38" className={`${baseCls} ${positions[3]}`}>
        <svg viewBox="0 0 48 48" className="relative z-10 h-10 w-10 drop-shadow-[0_4px_10px_rgba(212,109,119,0.5)]" fill="none" stroke="currentColor" strokeWidth="1.8">
          <rect x="6" y="9" width="36" height="30" rx="5" />
          <line x1="6" y1="17" x2="42" y2="17" strokeOpacity="0.6" />
          <polyline points="14,23 20,27.5 14,32" stroke="#EB8490" strokeWidth="2.3" />
          <line x1="24" y1="32" x2="35" y2="32" stroke="#FFFFFF" strokeWidth="2.3" />
          <circle cx="12" cy="13" r="1.5" fill="#D46D77" stroke="none" />
          <circle cx="17" cy="13" r="1.5" fill="#FFFFFF" stroke="none" />
        </svg>
      </div>

      {/* 5. AI Prompting: Neural Network Graph */}
      <div data-glass-tile data-depth="34" className={`${baseCls} ${positions[4]}`}>
        <svg viewBox="0 0 48 48" className="relative z-10 h-10 w-10 drop-shadow-[0_4px_10px_rgba(212,109,119,0.5)]" fill="none" stroke="currentColor" strokeWidth="1.75">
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
      </div>

      {/* 6. AI Prompting: Prism Spark Vector */}
      <div data-glass-tile data-depth="-28" className={`${baseCls} ${positions[5]}`}>
        <svg viewBox="0 0 48 48" className="relative z-10 h-10 w-10 drop-shadow-[0_4px_10px_rgba(212,109,119,0.5)]" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path
            d="M24 7 L27.8 20.2 L41 24 L27.8 27.8 L24 41 L20.2 27.8 L7 24 L20.2 20.2 Z"
            fill="rgba(212,109,119,0.34)"
            stroke="#EB8490"
          />
          <circle cx="24" cy="24" r="3.2" fill="#FFFFFF" stroke="none" />
        </svg>
      </div>
    </div>
  );
}
