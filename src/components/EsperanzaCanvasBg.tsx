import { useEffect, useRef } from 'react';

interface Ripple {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
}

interface TrailDot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  size: number;
}

interface Props {
  interactive?: boolean;
  className?: string;
}

/**
 * Animated Esperanza Club burgundy/rose/ivory looping gradient mesh canvas
 * with responsive mouse glow, particle trail, and click shockwave ripples.
 * Shared across Section 1 (Hero) and Section 4 (Ready -> Registration Form).
 */
export function EsperanzaCanvasBg({ interactive = true, className = '' }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let rafId = 0;

    const mouse = { x: -1000, y: -1000, tx: -1000, ty: -1000, active: false };
    const ripples: Ripple[] = [];
    const trail: TrailDot[] = [];

    const resize = () => {
      const rect = canvas.parentElement?.getBoundingClientRect();
      width = Math.max(320, Math.floor(rect?.width ?? window.innerWidth));
      height = Math.max(320, Math.floor(rect?.height ?? window.innerHeight));
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const ro = new ResizeObserver(resize);
    if (canvas.parentElement) ro.observe(canvas.parentElement);

    const onPointerMove = (e: PointerEvent) => {
      if (!interactive || prefersReduced) return;
      const rect = canvas.getBoundingClientRect();
      if (e.clientY < rect.top || e.clientY > rect.bottom) {
        mouse.active = false;
        return;
      }
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      mouse.tx = x;
      mouse.ty = y;
      if (!mouse.active) {
        mouse.x = x;
        mouse.y = y;
      }
      mouse.active = true;

      if (trail.length < 36) {
        trail.push({
          x,
          y,
          vx: (Math.random() - 0.5) * 0.8,
          vy: (Math.random() - 0.5) * 0.8,
          life: 1,
          size: 1.5 + Math.random() * 2.2,
        });
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if (!interactive || prefersReduced) return;
      const rect = canvas.getBoundingClientRect();
      if (e.clientY < rect.top || e.clientY > rect.bottom) return;
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      ripples.push({
        x,
        y,
        radius: 6,
        maxRadius: Math.min(width, height) * 0.42,
        alpha: 0.55,
      });
      // Burst sparks on click
      for (let i = 0; i < 10; i++) {
        const angle = (Math.PI * 2 * i) / 10 + Math.random() * 0.3;
        const speed = 1.2 + Math.random() * 2.2;
        trail.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 1,
          size: 2.2 + Math.random() * 1.8,
        });
      }
    };

    if (interactive) {
      window.addEventListener('pointermove', onPointerMove, { passive: true });
      window.addEventListener('pointerdown', onPointerDown, { passive: true });
    }

    const startTime = performance.now();

    const draw = (now: number) => {
      const elapsed = prefersReduced ? 0 : (now - startTime) * 0.00035;

      // Deep burgundy base
      ctx.fillStyle = '#24090E';
      ctx.fillRect(0, 0, width, height);

      // 3 looping organic Esperanza palette gradient pools
      const pools = [
        {
          x: width * (0.24 + 0.16 * Math.cos(elapsed * 1.1)),
          y: height * (0.28 + 0.14 * Math.sin(elapsed * 0.9)),
          r: Math.max(width, height) * 0.58,
          color: 'rgba(104, 34, 46, 0.72)',
        },
        {
          x: width * (0.76 + 0.14 * Math.sin(elapsed * 0.8 + 1.4)),
          y: height * (0.72 + 0.15 * Math.cos(elapsed * 1.0 + 0.7)),
          r: Math.max(width, height) * 0.54,
          color: 'rgba(212, 109, 119, 0.24)',
        },
        {
          x: width * (0.52 + 0.18 * Math.cos(elapsed * 0.65 + 2.6)),
          y: height * (0.48 + 0.16 * Math.sin(elapsed * 0.75 + 2.1)),
          r: Math.max(width, height) * 0.45,
          color: 'rgba(78, 24, 34, 0.78)',
        },
      ];

      for (const p of pools) {
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
        g.addColorStop(0, p.color);
        g.addColorStop(1, 'rgba(36, 9, 14, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, width, height);
      }

      // Subtle architectural grid lines
      ctx.strokeStyle = 'rgba(245, 238, 232, 0.032)';
      ctx.lineWidth = 1;
      const step = 72;
      ctx.beginPath();
      for (let gx = 0; gx < width; gx += step) {
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, height);
      }
      for (let gy = 0; gy < height; gy += step) {
        ctx.moveTo(0, gy);
        ctx.lineTo(width, gy);
      }
      ctx.stroke();

      // Interactive pointer light halo & crosshair accents
      if (interactive && mouse.active) {
        mouse.x += (mouse.tx - mouse.x) * 0.16;
        mouse.y += (mouse.ty - mouse.y) * 0.16;

        const halo = ctx.createRadialGradient(mouse.x, mouse.y, 0, mouse.x, mouse.y, 240);
        halo.addColorStop(0, 'rgba(228, 132, 142, 0.22)');
        halo.addColorStop(0.45, 'rgba(212, 109, 119, 0.08)');
        halo.addColorStop(1, 'rgba(36, 9, 14, 0)');
        ctx.fillStyle = halo;
        ctx.fillRect(0, 0, width, height);

        // Crisp subtle reticle ring around pointer
        ctx.strokeStyle = 'rgba(245, 238, 232, 0.18)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(mouse.x, mouse.y, 18, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Trail particles
      for (let i = trail.length - 1; i >= 0; i--) {
        const pt = trail[i];
        pt.x += pt.vx;
        pt.y += pt.vy;
        pt.life -= 0.025;
        if (pt.life <= 0) {
          trail.splice(i, 1);
          continue;
        }
        ctx.fillStyle = `rgba(245, 238, 232, ${pt.life * 0.48})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size * pt.life, 0, Math.PI * 2);
        ctx.fill();
      }

      // Click shockwave ripples
      for (let i = ripples.length - 1; i >= 0; i--) {
        const r = ripples[i];
        r.radius += (r.maxRadius - r.radius) * 0.08 + 2.4;
        r.alpha *= 0.935;
        if (r.alpha < 0.015 || r.radius >= r.maxRadius) {
          ripples.splice(i, 1);
          continue;
        }
        ctx.strokeStyle = `rgba(245, 238, 232, ${r.alpha})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(212, 109, 119, ${r.alpha * 0.85})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.radius * 0.72, 0, Math.PI * 2);
        ctx.stroke();
      }

      if (!prefersReduced) {
        rafId = requestAnimationFrame(draw);
      }
    };

    rafId = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      if (interactive) {
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerdown', onPointerDown);
      }
    };
  }, [interactive]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
    />
  );
}
