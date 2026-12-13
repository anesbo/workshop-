import { useEffect, useRef } from 'react';

interface Ripple {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  size: number;
  pink: boolean;
}

interface TrailPoint {
  x: number;
  y: number;
  age: number;
}

interface Props {
  interactive?: boolean;
  className?: string;
}

/**
 * Pure Black background with looping Pink (#D46D77) & subtle White gradient pools,
 * plus bold real-time mouse-follow ribbon, magnetic dual-ring cursor tracker,
 * and multi-ring shockwave bursts on click.
 */
export function EsperanzaCanvasBg({ interactive = true, className = '' }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let rafId = 0;

    const mouse = { x: -1000, y: -1000, tx: -1000, ty: -1000, active: false, down: false };
    const ripples: Ripple[] = [];
    const sparks: Spark[] = [];
    const ribbon: TrailPoint[] = [];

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
      if (!interactive) return;
      const rect = canvas.getBoundingClientRect();
      if (e.clientY < rect.top - 40 || e.clientY > rect.bottom + 40) {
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

      ribbon.push({ x, y, age: 1 });
      if (ribbon.length > 26) ribbon.shift();

      if (sparks.length < 70) {
        sparks.push({
          x: x + (Math.random() - 0.5) * 12,
          y: y + (Math.random() - 0.5) * 12,
          vx: (Math.random() - 0.5) * 1.4,
          vy: (Math.random() - 0.5) * 1.4 - 0.3,
          life: 1,
          size: 2 + Math.random() * 2.6,
          pink: Math.random() > 0.35,
        });
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if (!interactive) return;
      const rect = canvas.getBoundingClientRect();
      if (e.clientY < rect.top || e.clientY > rect.bottom) return;
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      mouse.down = true;
      ripples.push({
        x,
        y,
        radius: 8,
        maxRadius: Math.min(width, height) * 0.48,
        alpha: 0.9,
      });
      for (let i = 0; i < 18; i++) {
        const angle = (Math.PI * 2 * i) / 18 + Math.random() * 0.2;
        const speed = 2.2 + Math.random() * 3.6;
        sparks.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 1,
          size: 2.5 + Math.random() * 2.5,
          pink: i % 2 === 0,
        });
      }
    };

    const onPointerUp = () => {
      mouse.down = false;
    };

    if (interactive) {
      window.addEventListener('pointermove', onPointerMove, { passive: true });
      window.addEventListener('pointerdown', onPointerDown, { passive: true });
      window.addEventListener('pointerup', onPointerUp, { passive: true });
    }

    const startTime = performance.now();

    const draw = (now: number) => {
      const t = (now - startTime) * 0.0005;

      // Pure black canvas base
      ctx.fillStyle = '#050507';
      ctx.fillRect(0, 0, width, height);

      // Looping animated Pink (#D46D77) & subtle White gradient pools on Black
      const pools = [
        {
          x: width * (0.22 + 0.18 * Math.cos(t * 1.15)),
          y: height * (0.28 + 0.16 * Math.sin(t * 0.95)),
          r: Math.max(width, height) * 0.52,
          color: 'rgba(212, 109, 119, 0.24)',
        },
        {
          x: width * (0.78 + 0.15 * Math.sin(t * 0.85 + 1.5)),
          y: height * (0.72 + 0.16 * Math.cos(t * 1.05 + 0.7)),
          r: Math.max(width, height) * 0.48,
          color: 'rgba(235, 132, 144, 0.18)',
        },
        {
          x: width * (0.5 + 0.2 * Math.cos(t * 0.7 + 2.8)),
          y: height * (0.52 + 0.18 * Math.sin(t * 0.8 + 2.0)),
          r: Math.max(width, height) * 0.42,
          color: 'rgba(255, 255, 255, 0.055)',
        },
      ];

      for (const p of pools) {
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
        g.addColorStop(0, p.color);
        g.addColorStop(1, 'rgba(5, 5, 7, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, width, height);
      }

      // Crisp architectural hairline grid
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.032)';
      ctx.lineWidth = 1;
      const step = 68;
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

      // Luminous mouse ribbon trail
      if (ribbon.length > 1) {
        for (let i = 1; i < ribbon.length; i++) {
          const p0 = ribbon[i - 1];
          const p1 = ribbon[i];
          p1.age *= 0.92;
          const alpha = Math.max(0, (i / ribbon.length) * p1.age * 0.65);
          ctx.strokeStyle = `rgba(212, 109, 119, ${alpha})`;
          ctx.lineWidth = (i / ribbon.length) * 4.2;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();
        }
        while (ribbon.length > 0 && ribbon[0].age < 0.04) ribbon.shift();
      }

      // Interactive pointer light aura + rotating orbital reticle
      if (interactive && mouse.active) {
        mouse.x += (mouse.tx - mouse.x) * 0.22;
        mouse.y += (mouse.ty - mouse.y) * 0.22;

        const halo = ctx.createRadialGradient(mouse.x, mouse.y, 0, mouse.x, mouse.y, 290);
        halo.addColorStop(0, 'rgba(235, 132, 144, 0.34)');
        halo.addColorStop(0.38, 'rgba(212, 109, 119, 0.14)');
        halo.addColorStop(1, 'rgba(5, 5, 7, 0)');
        ctx.fillStyle = halo;
        ctx.fillRect(0, 0, width, height);

        const ringR = mouse.down ? 16 : 26;
        ctx.save();
        ctx.translate(mouse.x, mouse.y);
        ctx.rotate(t * 2.4);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.lineWidth = 1.3;
        ctx.setLineDash([7, 6]);
        ctx.beginPath();
        ctx.arc(0, 0, ringR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = 'rgba(212, 109, 119, 0.9)';
        ctx.beginPath();
        ctx.arc(mouse.x, mouse.y, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Sparks & mouse particles
      for (let i = sparks.length - 1; i >= 0; i--) {
        const pt = sparks[i];
        pt.x += pt.vx;
        pt.y += pt.vy;
        pt.vx *= 0.97;
        pt.vy *= 0.97;
        pt.life -= 0.022;
        if (pt.life <= 0) {
          sparks.splice(i, 1);
          continue;
        }
        ctx.fillStyle = pt.pink
          ? `rgba(235, 132, 144, ${pt.life * 0.85})`
          : `rgba(255, 255, 255, ${pt.life * 0.75})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size * pt.life, 0, Math.PI * 2);
        ctx.fill();
      }

      // Click multi-ring shockwave ripples
      for (let i = ripples.length - 1; i >= 0; i--) {
        const r = ripples[i];
        r.radius += (r.maxRadius - r.radius) * 0.085 + 3.2;
        r.alpha *= 0.93;
        if (r.alpha < 0.02 || r.radius >= r.maxRadius) {
          ripples.splice(i, 1);
          continue;
        }
        ctx.strokeStyle = `rgba(255, 255, 255, ${r.alpha})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(212, 109, 119, ${r.alpha * 0.95})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.radius * 0.72, 0, Math.PI * 2);
        ctx.stroke();
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      if (interactive) {
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerdown', onPointerDown);
        window.removeEventListener('pointerup', onPointerUp);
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
