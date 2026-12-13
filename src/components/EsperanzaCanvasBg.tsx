import { useEffect, useRef } from 'react';

interface TriSplash {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vrot: number;
  life: number;
  filled: boolean;
  pink: boolean;
}

interface MeshVertex {
  bx: number;
  by: number;
  x: number;
  y: number;
  phase: number;
  amp: number;
}

interface Props {
  interactive?: boolean;
  className?: string;
}

/**
 * Pure Black background featuring:
 *  - Attached random-sized geometric triangle mesh grid
 *  - Subtle curvy random flowing pink & white spline lines (minimal soft glow)
 *  - Tight, refined mouse-follow glow
 *  - Small crisp rotating triangle splashes on click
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

    let cols = 0;
    let rows = 0;
    let verts: MeshVertex[] = [];
    let triFlip: boolean[] = [];

    const mouse = { x: -1000, y: -1000, tx: -1000, ty: -1000, active: false };
    const splashes: TriSplash[] = [];

    // Deterministic pseudo-random helper so triangle grid is organically varied without flickering
    const seededRand = (seed: number) => {
      const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
      return s - Math.floor(s);
    };

    const buildTriMesh = () => {
      const cell = width < 640 ? 96 : 118;
      cols = Math.ceil(width / cell) + 2;
      rows = Math.ceil(height / cell) + 2;
      verts = [];
      triFlip = [];

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const idx = r * cols + c;
          const jitterX = (seededRand(idx * 3.1) - 0.5) * cell * 0.72;
          const jitterY = (seededRand(idx * 7.3) - 0.5) * cell * 0.72;
          const bx = (c - 0.5) * cell + jitterX;
          const by = (r - 0.5) * cell + jitterY;
          verts.push({
            bx,
            by,
            x: bx,
            y: by,
            phase: seededRand(idx * 11.7) * Math.PI * 2,
            amp: 4 + seededRand(idx * 5.9) * 7,
          });
          triFlip.push(seededRand(idx * 13.3) > 0.5);
        }
      }
    };

    const resize = () => {
      const rect = canvas.parentElement?.getBoundingClientRect();
      width = Math.max(320, Math.floor(rect?.width ?? window.innerWidth));
      height = Math.max(320, Math.floor(rect?.height ?? window.innerHeight));
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      buildTriMesh();
    };
    resize();

    const ro = new ResizeObserver(resize);
    if (canvas.parentElement) ro.observe(canvas.parentElement);

    const onPointerMove = (e: PointerEvent) => {
      if (!interactive) return;
      const rect = canvas.getBoundingClientRect();
      if (e.clientY < rect.top - 30 || e.clientY > rect.bottom + 30) {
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
    };

    const onPointerDown = (e: PointerEvent) => {
      if (!interactive) return;
      const rect = canvas.getBoundingClientRect();
      if (e.clientY < rect.top || e.clientY > rect.bottom) return;
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      // Small crisp triangle splash burst (10 tiny triangles)
      for (let i = 0; i < 10; i++) {
        const angle = (Math.PI * 2 * i) / 10 + (Math.random() - 0.5) * 0.45;
        const speed = 1.4 + Math.random() * 2.8;
        splashes.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: 3.5 + Math.random() * 5.2,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 0.22,
          life: 1,
          filled: i % 2 === 0,
          pink: i % 3 !== 0,
        });
      }
    };

    if (interactive) {
      window.addEventListener('pointermove', onPointerMove, { passive: true });
      window.addEventListener('pointerdown', onPointerDown, { passive: true });
    }

    const startTime = performance.now();

    const drawCurvyLines = (t: number) => {
      // 4 organic random-feeling curvy Bezier ribbons gliding softly across the dark canvas
      const curves = [
        { yBase: 0.22, amp: 58, freq: 1.1, speed: 0.7, color: 'rgba(212, 109, 119, 0.22)', w: 1.4 },
        { yBase: 0.46, amp: 76, freq: 0.85, speed: -0.55, color: 'rgba(255, 255, 255, 0.08)', w: 1.1 },
        { yBase: 0.68, amp: 64, freq: 1.3, speed: 0.62, color: 'rgba(212, 109, 119, 0.16)', w: 1.25 },
        { yBase: 0.82, amp: 48, freq: 0.95, speed: -0.45, color: 'rgba(235, 132, 144, 0.12)', w: 0.9 },
      ];

      ctx.save();
      ctx.lineCap = 'round';
      for (let ci = 0; ci < curves.length; ci++) {
        const c = curves[ci];
        ctx.strokeStyle = c.color;
        ctx.lineWidth = c.w;
        ctx.beginPath();
        const segs = 9;
        for (let s = 0; s <= segs; s++) {
          const px = (s / segs) * width;
          const wave =
            Math.sin(s * c.freq + t * c.speed + ci * 1.9) * c.amp +
            Math.cos(s * 0.65 - t * c.speed * 0.8 + ci) * (c.amp * 0.42);
          const py = height * c.yBase + wave;
          if (s === 0) {
            ctx.moveTo(px, py);
          } else {
            const prevPx = ((s - 1) / segs) * width;
            const prevWave =
              Math.sin((s - 1) * c.freq + t * c.speed + ci * 1.9) * c.amp +
              Math.cos((s - 1) * 0.65 - t * c.speed * 0.8 + ci) * (c.amp * 0.42);
            const prevPy = height * c.yBase + prevWave;
            const cpx = (prevPx + px) * 0.5;
            ctx.quadraticCurveTo(prevPx, prevPy, cpx, (prevPy + py) * 0.5);
          }
        }
        ctx.stroke();
      }
      ctx.restore();
    };

    const draw = (now: number) => {
      const t = (now - startTime) * 0.0007;

      // Pure black canvas base
      ctx.fillStyle = '#050507';
      ctx.fillRect(0, 0, width, height);

      // Subtle reduced ambient pink corner warmth (much quieter than before)
      const subtleGlow = ctx.createRadialGradient(
        width * (0.3 + 0.1 * Math.cos(t * 0.5)),
        height * (0.35 + 0.1 * Math.sin(t * 0.45)),
        0,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.55,
      );
      subtleGlow.addColorStop(0, 'rgba(212, 109, 119, 0.085)');
      subtleGlow.addColorStop(1, 'rgba(5, 5, 7, 0)');
      ctx.fillStyle = subtleGlow;
      ctx.fillRect(0, 0, width, height);

      // Attached random-sized geometric triangle mesh grid
      for (let i = 0; i < verts.length; i++) {
        const v = verts[i];
        v.x = v.bx + Math.cos(t * 0.7 + v.phase) * v.amp;
        v.y = v.by + Math.sin(t * 0.6 + v.phase) * v.amp;
      }

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.042)';
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      for (let r = 0; r < rows - 1; r++) {
        for (let c = 0; c < cols - 1; c++) {
          const i00 = r * cols + c;
          const i10 = i00 + 1;
          const i01 = i00 + cols;
          const i11 = i01 + 1;

          const p00 = verts[i00];
          const p10 = verts[i10];
          const p01 = verts[i01];
          const p11 = verts[i11];

          // Shared edges
          ctx.moveTo(p00.x, p00.y);
          ctx.lineTo(p10.x, p10.y);
          ctx.moveTo(p00.x, p00.y);
          ctx.lineTo(p01.x, p01.y);

          // Random diagonal attaching two triangles per quad
          if (triFlip[i00]) {
            ctx.moveTo(p00.x, p00.y);
            ctx.lineTo(p11.x, p11.y);
          } else {
            ctx.moveTo(p10.x, p10.y);
            ctx.lineTo(p01.x, p01.y);
          }
        }
      }
      ctx.stroke();

      // Subtle pink highlight on triangles right under the mouse pointer
      if (interactive && mouse.active) {
        mouse.x += (mouse.tx - mouse.x) * 0.24;
        mouse.y += (mouse.ty - mouse.y) * 0.24;

        ctx.strokeStyle = 'rgba(212, 109, 119, 0.22)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let r = 0; r < rows - 1; r++) {
          for (let c = 0; c < cols - 1; c++) {
            const i00 = r * cols + c;
            const p00 = verts[i00];
            if (Math.abs(p00.x - mouse.x) > 125 || Math.abs(p00.y - mouse.y) > 125) continue;
            const p10 = verts[i00 + 1];
            const p01 = verts[i00 + cols];
            const p11 = verts[i00 + cols + 1];
            ctx.moveTo(p00.x, p00.y);
            ctx.lineTo(p10.x, p10.y);
            ctx.lineTo(p11.x, p11.y);
            ctx.lineTo(p01.x, p01.y);
            ctx.closePath();
          }
        }
        ctx.stroke();
      }

      // Curvy organic flowing background lines
      drawCurvyLines(t);

      // Small refined mouse-follow glow
      if (interactive && mouse.active) {
        const smallHalo = ctx.createRadialGradient(mouse.x, mouse.y, 0, mouse.x, mouse.y, 92);
        smallHalo.addColorStop(0, 'rgba(235, 132, 144, 0.24)');
        smallHalo.addColorStop(0.45, 'rgba(212, 109, 119, 0.08)');
        smallHalo.addColorStop(1, 'rgba(5, 5, 7, 0)');
        ctx.fillStyle = smallHalo;
        ctx.fillRect(mouse.x - 96, mouse.y - 96, 192, 192);

        // Tiny crisp white-pink cursor dot
        ctx.fillStyle = 'rgba(212, 109, 119, 0.85)';
        ctx.beginPath();
        ctx.arc(mouse.x, mouse.y, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }

      // Small crisp triangle splashes on click
      for (let i = splashes.length - 1; i >= 0; i--) {
        const sp = splashes[i];
        sp.x += sp.vx;
        sp.y += sp.vy;
        sp.vx *= 0.94;
        sp.vy *= 0.94;
        sp.rot += sp.vrot;
        sp.life -= 0.032;
        if (sp.life <= 0) {
          splashes.splice(i, 1);
          continue;
        }
        const s = sp.size * (0.45 + 0.55 * sp.life);
        ctx.save();
        ctx.translate(sp.x, sp.y);
        ctx.rotate(sp.rot);
        ctx.beginPath();
        ctx.moveTo(0, -s);
        ctx.lineTo(s * 0.86, s * 0.65);
        ctx.lineTo(-s * 0.86, s * 0.65);
        ctx.closePath();

        const col = sp.pink
          ? `rgba(212, 109, 119, ${sp.life * 0.9})`
          : `rgba(255, 255, 255, ${sp.life * 0.85})`;
        if (sp.filled) {
          ctx.fillStyle = col;
          ctx.fill();
        } else {
          ctx.strokeStyle = col;
          ctx.lineWidth = 1.25;
          ctx.stroke();
        }
        ctx.restore();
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
