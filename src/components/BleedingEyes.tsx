import React, { useEffect, useRef } from 'react';

export interface GazeTarget {
  /** Normalized horizontal gaze in [-1, 1] (-1 = far left, +1 = far right) */
  x: number;
  /** Normalized vertical gaze in [-1, 1] (-1 = up, +1 = down) */
  y: number;
}

interface BleedingEyesProps {
  /** Optional external lock-on gaze (e.g. looking down at the PROJECT coffin) */
  lockTarget: GazeTarget | null;
  /** Ref to the PROJECT coffin element directly under the eyes so blood splashes onto its lid */
  coffinRef: React.RefObject<HTMLButtonElement | null>;
  /** Dim slightly when a modal or crypt overlay is open */
  dimmed?: boolean;
}

interface Rivulet {
  xRatio: number;
  yRatio: number;
  baseWidth: number;
  curveAmp1: number;
  curveAmp2: number;
  curveFreq: number;
  curvePhase: number;
  trailLen: number;
  targetTrailLen: number;
  beadProgress: number;
  beadSpeed: number;
  beadSize: number;
  pinchStretch: number;
  cooldown: number;
}

interface FallingDrop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  stretch: number;
  opacity: number;
}

interface SplashDroplet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  life: number;
  maxLife: number;
}

interface CoffinTrickle {
  /** Relative offset inside the coffin width (0.2..0.8) */
  relX: number;
  length: number;
  maxLength: number;
  speed: number;
  width: number;
  opacity: number;
}

// 6 organic blood rivulets anchored along the lower lashlines & inner tear ducts (matching 1184x310 overlay)
const RIVULET_CONFIGS = [
  // Left eye (outer -> inner tear duct)
  { xRatio: 0.17, yRatio: 0.78, baseWidth: 3.2, targetLen: 56, speed: 0.25, c1: -4.5, c2: 2.2 },
  { xRatio: 0.25, yRatio: 0.82, baseWidth: 4.3, targetLen: 78, speed: 0.22, c1: 5.0, c2: -2.8 },
  { xRatio: 0.35, yRatio: 0.74, baseWidth: 4.8, targetLen: 92, speed: 0.27, c1: -5.5, c2: 3.0 },
  // Right eye (inner tear duct -> outer)
  { xRatio: 0.65, yRatio: 0.74, baseWidth: 4.8, targetLen: 90, speed: 0.26, c1: 5.5, c2: -3.0 },
  { xRatio: 0.75, yRatio: 0.82, baseWidth: 4.3, targetLen: 76, speed: 0.23, c1: -5.0, c2: 2.8 },
  { xRatio: 0.83, yRatio: 0.78, baseWidth: 3.2, targetLen: 54, speed: 0.24, c1: 4.5, c2: -2.2 },
];

export const BleedingEyes: React.FC<BleedingEyesProps> = ({
  lockTarget,
  coffinRef,
  dimmed = false,
}) => {
  const leftPupilRef = useRef<HTMLImageElement | null>(null);
  const rightPupilRef = useRef<HTMLImageElement | null>(null);
  const rigRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const lockRef = useRef<GazeTarget | null>(lockTarget);

  useEffect(() => {
    lockRef.current = lockTarget;
  }, [lockTarget]);

  // 1. Synchronized Saccadic Eye-Movement Loop (both pupils share exact translate3d)
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    let rafId = 0;
    let currentX = 0;
    let currentY = 0;
    let targetX = -0.78;
    let targetY = 0;

    const sequence: Array<{ x: number; y: number; holdMs: number }> = [
      { x: -0.82, y: 0.0, holdMs: 1650 },
      { x: 0.82, y: 0.0, holdMs: 1650 },
      { x: -0.78, y: 0.04, holdMs: 1400 },
      { x: 0.0, y: 0.12, holdMs: 1150 },
      { x: 0.84, y: -0.02, holdMs: 1600 },
      { x: -0.84, y: 0.0, holdMs: 1500 },
    ];
    let seqIndex = 0;
    let nextSwitchAt = performance.now() + 900;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      if (lockRef.current) {
        targetX = lockRef.current.x;
        targetY = lockRef.current.y;
      } else if (!mq.matches && now >= nextSwitchAt) {
        seqIndex = (seqIndex + 1) % sequence.length;
        const step = sequence[seqIndex];
        targetX = step.x;
        targetY = step.y;
        nextSwitchAt = now + step.holdMs;
      } else if (mq.matches) {
        targetX = 0;
        targetY = 0;
      }

      const speed = lockRef.current ? 14 : 11;
      const factor = 1 - Math.exp(-speed * dt);
      currentX += (targetX - currentX) * factor;
      currentY += (targetY - currentY) * factor;

      const microX = mq.matches ? 0 : Math.sin(now * 0.007) * 0.008;
      const microY = mq.matches ? 0 : Math.cos(now * 0.0053) * 0.006;

      const tx = (currentX + microX) * 44;
      const ty = (currentY + microY) * 16;

      const transform = `translate3d(${tx.toFixed(2)}%, ${ty.toFixed(2)}%, 0)`;
      if (leftPupilRef.current) leftPupilRef.current.style.transform = transform;
      if (rightPupilRef.current) rightPupilRef.current.style.transform = transform;

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // 2. Pure Deep-Oxblood Viscous Blood Flow -> Splashes onto the PROJECT Coffin Below
  useEffect(() => {
    const canvas = canvasRef.current;
    const rig = rigRef.current;
    if (!canvas || !rig) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    let rafId = 0;
    let vw = window.innerWidth;
    let vh = window.innerHeight;

    const rivulets: Rivulet[] = RIVULET_CONFIGS.map((cfg, idx) => ({
      xRatio: cfg.xRatio,
      yRatio: cfg.yRatio,
      baseWidth: cfg.baseWidth,
      curveAmp1: cfg.c1,
      curveAmp2: cfg.c2,
      curveFreq: 1.5 + (idx % 3) * 0.45,
      curvePhase: idx * 1.4,
      trailLen: cfg.targetLen * (0.55 + (idx % 3) * 0.14),
      targetTrailLen: cfg.targetLen,
      beadProgress: (idx * 0.19) % 0.85,
      beadSpeed: cfg.speed,
      beadSize: cfg.baseWidth * 1.32,
      pinchStretch: 0,
      cooldown: 0,
    }));

    const drops: FallingDrop[] = [];
    const splashes: SplashDroplet[] = [];
    const coffinTrickles: CoffinTrickle[] = [];

    const resize = () => {
      vw = window.innerWidth;
      vh = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.style.width = `${vw}px`;
      canvas.style.height = `${vh}px`;
      canvas.width = Math.floor(vw * dpr);
      canvas.height = Math.floor(vh * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);
    window.visualViewport?.addEventListener('resize', resize);

    const getCurveX = (r: Rivulet, t: number, scale: number) => {
      const meander =
        Math.sin(t * Math.PI * r.curveFreq + r.curvePhase) * r.curveAmp1 +
        Math.sin(t * Math.PI * 2.7 + r.curvePhase * 1.6) * r.curveAmp2;
      return meander * Math.pow(t, 0.78) * scale;
    };

    // Pure deep oxblood teardrop — ZERO white, ZERO pink, ZERO GPU shadowBlur
    const drawDarkBloodDrop = (
      x: number,
      y: number,
      radius: number,
      stretch: number,
      opacity: number
    ) => {
      const hTop = radius * (1.35 + stretch * 1.4);
      const hBot = radius * 1.08;
      const w = radius * (1.0 - Math.min(0.24, stretch * 0.12));

      ctx.save();
      ctx.globalAlpha = opacity;

      // Soft dark contact under-fill (replaces shadowBlur to prevent mobile Chromium glow glitches)
      ctx.beginPath();
      ctx.ellipse(x, y + hBot * 0.16, w * 1.15, (hTop + hBot) * 0.56, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(12, 0, 1, 0.36)';
      ctx.fill();

      // Organic teardrop silhouette
      ctx.beginPath();
      ctx.moveTo(x, y - hTop);
      ctx.bezierCurveTo(
        x + w * 0.42,
        y - hTop * 0.35,
        x + w * 1.05,
        y + hBot * 0.12,
        x,
        y + hBot
      );
      ctx.bezierCurveTo(
        x - w * 1.05,
        y + hBot * 0.12,
        x - w * 0.42,
        y - hTop * 0.35,
        x,
        y - hTop
      );
      ctx.closePath();

      // Rich venous-to-arterial dark red gradient (strictly dark red/oxblood, never white)
      const grad = ctx.createRadialGradient(
        x - w * 0.22,
        y + hBot * 0.25,
        radius * 0.1,
        x,
        y + hBot * 0.1,
        radius * 1.45
      );
      grad.addColorStop(0, '#82070e');
      grad.addColorStop(0.55, '#470207');
      grad.addColorStop(0.88, '#66040b');
      grad.addColorStop(1, '#1c0103');
      ctx.fillStyle = grad;
      ctx.fill();

      // Subtle deeper arterial sheen at lower belly (strictly dark crimson, zero white)
      ctx.globalAlpha = opacity * 0.35;
      ctx.beginPath();
      ctx.ellipse(x - w * 0.16, y + hBot * 0.42, w * 0.38, radius * 0.22, -0.25, 0, Math.PI * 2);
      ctx.fillStyle = '#a30b14';
      ctx.fill();

      ctx.restore();
    };

    const spawnDrop = (x: number, y: number, radius: number) => {
      drops.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 3.5,
        vy: 30 + Math.random() * 18,
        radius,
        stretch: 0.22,
        opacity: 0.96,
      });
    };

    const spawnSplash = (x: number, y: number, intensity = 1) => {
      const count = 4 + Math.floor(Math.random() * 3);
      for (let i = 0; i < count; i++) {
        const spread = (i / (count - 1) - 0.5) * 2;
        splashes.push({
          x: x + spread * 3,
          y,
          vx: spread * (42 + Math.random() * 44) * intensity + (Math.random() - 0.5) * 14,
          vy: -(48 + Math.random() * 68) * intensity,
          radius: 1.2 + Math.random() * 1.6,
          life: 0,
          maxLife: 0.32 + Math.random() * 0.2,
        });
      }
    };

    // Compute the exact sloped top-shoulder Y of the hexagonal coffin at a given screen X
    const getCoffinImpactY = (x: number, cRect: DOMRect): number | null => {
      const relX = (x - cRect.left) / cRect.width;
      if (relX < 0.08 || relX > 0.92) return null;
      // Top flat lid spans ~28%..72%; angled shoulders slope from 8%..28% and 72%..92%
      if (relX >= 0.28 && relX <= 0.72) {
        return cRect.top + cRect.height * 0.035;
      }
      if (relX < 0.28) {
        const t = (0.28 - relX) / 0.2;
        return cRect.top + cRect.height * (0.035 + t * 0.24);
      }
      const t = (relX - 0.72) / 0.2;
      return cRect.top + cRect.height * (0.035 + t * 0.24);
    };

    let lastFrame = performance.now();

    const render = (now: number) => {
      const dt = Math.min((now - lastFrame) / 1000, 0.05);
      lastFrame = now;

      ctx.clearRect(0, 0, vw, vh);

      const rect = rig.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) {
        rafId = requestAnimationFrame(render);
        return;
      }

      const coffinRect = coffinRef.current?.getBoundingClientRect() ?? null;
      const reduced = mq.matches;
      const scale = Math.max(0.7, Math.min(1.2, rect.width / 620));

      // A. Curved blood rivulets oozing from lower eyelids
      for (const r of rivulets) {
        const startX = rect.left + r.xRatio * rect.width;
        const startY = rect.top + r.yRatio * rect.height;
        const targetLen = r.targetTrailLen * scale;
        const baseW = r.baseWidth * Math.max(0.78, scale);

        if (!reduced) {
          r.trailLen += (targetLen - r.trailLen) * Math.min(1, dt * 0.8);

          if (r.cooldown > 0) {
            r.cooldown -= dt;
          } else if (r.beadProgress < 1) {
            const accel = 0.65 + r.beadProgress * 0.95;
            r.beadProgress += r.beadSpeed * accel * dt;
          } else {
            r.pinchStretch += dt * 1.5;
            if (r.pinchStretch >= 1) {
              const tipX = startX + getCurveX(r, 1, scale);
              const tipY = startY + r.trailLen + baseW * 2.8;
              spawnDrop(tipX, tipY, r.beadSize * Math.max(0.84, scale));

              r.trailLen = Math.max(targetLen * 0.74, r.trailLen - 8 * scale);
              r.targetTrailLen = (55 + Math.random() * 48) * scale;
              r.beadProgress = 0;
              r.pinchStretch = 0;
              r.cooldown = 0.35 + Math.random() * 0.85;
            }
          }
        }

        const steps = 16;
        const leftPts: Array<[number, number]> = [];
        const rightPts: Array<[number, number]> = [];
        const len = r.trailLen;

        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          const cx = startX + getCurveX(r, t, scale);
          const cy = startY + t * len;

          let halfW = baseW * (0.92 - t * 0.54);
          halfW *= 0.88 + 0.14 * Math.sin(t * 9.0 + r.curvePhase);

          if (r.cooldown <= 0) {
            const distToBead = Math.abs(t - Math.min(1, r.beadProgress));
            halfW += Math.exp(-Math.pow(distToBead / 0.14, 2)) * baseW * 0.72;
          }

          if (r.pinchStretch > 0 && t > 0.76) {
            const neckFactor = Math.sin(((t - 0.76) / 0.24) * Math.PI);
            halfW *= Math.max(0.28, 1 - r.pinchStretch * 0.66 * neckFactor);
          }

          halfW = Math.max(0.8, halfW);
          leftPts.push([cx - halfW, cy]);
          rightPts.push([cx + halfW, cy]);
        }

        const tipX = startX + getCurveX(r, 1, scale);
        const tipY = startY + len;

        ctx.beginPath();
        ctx.moveTo(leftPts[0][0], leftPts[0][1]);
        for (let i = 1; i < leftPts.length; i++) {
          const prev = leftPts[i - 1];
          const curr = leftPts[i];
          ctx.quadraticCurveTo(prev[0], prev[1], (prev[0] + curr[0]) / 2, (prev[1] + curr[1]) / 2);
        }
        ctx.lineTo(tipX, tipY + baseW * 0.7);
        for (let i = rightPts.length - 1; i >= 1; i--) {
          const curr = rightPts[i];
          const prev = rightPts[i - 1];
          ctx.quadraticCurveTo(curr[0], curr[1], (curr[0] + prev[0]) / 2, (curr[1] + prev[1]) / 2);
        }
        ctx.closePath();

        const rGrad = ctx.createLinearGradient(startX, startY, tipX, tipY + 10);
        rGrad.addColorStop(0, 'rgba(26, 1, 3, 0)');
        rGrad.addColorStop(0.18, 'rgba(38, 2, 5, 0.94)');
        rGrad.addColorStop(0.68, 'rgba(78, 4, 9, 0.96)');
        rGrad.addColorStop(1, 'rgba(108, 6, 13, 0.98)');
        ctx.fillStyle = rGrad;
        ctx.fill();

        const hangOffset = r.pinchStretch * baseW * 2.8;
        const tipRadius =
          baseW * (0.7 + (r.beadProgress >= 0.85 ? (r.beadProgress - 0.85) * 3.0 : 0) + r.pinchStretch * 0.28);

        if (r.pinchStretch > 0.05) {
          ctx.beginPath();
          ctx.moveTo(tipX, tipY);
          ctx.lineTo(tipX, tipY + hangOffset);
          ctx.strokeStyle = 'rgba(92, 5, 10, 0.88)';
          ctx.lineWidth = Math.max(0.9, baseW * (0.44 - r.pinchStretch * 0.32));
          ctx.stroke();
        }

        drawDarkBloodDrop(
          tipX,
          tipY + hangOffset + tipRadius * 0.35,
          Math.min(baseW * 1.4, tipRadius),
          r.pinchStretch * 0.6,
          0.96
        );
      }

      if (!reduced) {
        // B. Falling blood drops — collide & trickle on the PROJECT coffin directly below
        for (let i = drops.length - 1; i >= 0; i--) {
          const d = drops[i];
          d.vy += 300 * dt;
          d.vy *= 1 - 0.14 * dt;
          d.x += d.vx * dt;
          d.y += d.vy * dt;
          d.stretch = Math.min(1.0, d.vy / 420);

          drawDarkBloodDrop(d.x, d.y, d.radius, d.stretch, d.opacity);

          // Check impact with the PROJECT coffin lid/shoulders
          if (coffinRect && coffinRect.width > 0) {
            const impactY = getCoffinImpactY(d.x, coffinRect);
            if (impactY !== null && d.y + d.radius >= impactY && d.y - d.radius <= impactY + 26) {
              spawnSplash(d.x, impactY, 0.85);
              coffinTrickles.push({
                relX: (d.x - coffinRect.left) / coffinRect.width,
                length: 4,
                maxLength: 26 + Math.random() * 44,
                speed: 14 + Math.random() * 14,
                width: Math.max(1.8, d.radius * 0.58),
                opacity: 0.9,
              });
              if (coffinTrickles.length > 10) coffinTrickles.shift();
              drops.splice(i, 1);
              continue;
            }
          }

          // Drops outside coffin bounds splash at viewport floor
          if (d.y + d.radius >= vh - 3) {
            spawnSplash(d.x, vh - 3, 0.95);
            drops.splice(i, 1);
          }
        }

        // C. Slow dark-blood trickles running down the top edge of the PROJECT coffin
        if (coffinRect && coffinRect.width > 0) {
          for (let i = coffinTrickles.length - 1; i >= 0; i--) {
            const tr = coffinTrickles[i];
            if (tr.length < tr.maxLength) {
              tr.length += tr.speed * dt;
            } else {
              tr.opacity -= dt * 0.18;
            }

            if (tr.opacity <= 0.02) {
              coffinTrickles.splice(i, 1);
              continue;
            }

            const tx = coffinRect.left + tr.relX * coffinRect.width;
            const startY = getCoffinImpactY(tx, coffinRect) ?? coffinRect.top + 8;

            ctx.save();
            ctx.globalAlpha = tr.opacity;
            ctx.beginPath();
            ctx.moveTo(tx - tr.width * 0.7, startY);
            ctx.lineTo(tx + tr.width * 0.7, startY);
            ctx.lineTo(tx + tr.width * 0.32, startY + tr.length);
            ctx.arc(tx, startY + tr.length, tr.width * 0.45, 0, Math.PI);
            ctx.closePath();
            ctx.fillStyle = '#5c0308';
            ctx.fill();
            ctx.restore();
          }
        }

        // D. Dark oxblood splash droplets
        for (let i = splashes.length - 1; i >= 0; i--) {
          const p = splashes[i];
          p.life += dt;
          p.vy += 380 * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;

          const alpha = Math.max(0, 1 - p.life / p.maxLife);
          ctx.beginPath();
          ctx.arc(p.x, Math.min(vh - 1, p.y), p.radius, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(98, 5, 11, ${alpha * 0.92})`;
          ctx.fill();

          if (p.life >= p.maxLife || p.y > vh + 6) {
            splashes.splice(i, 1);
          }
        }
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.visualViewport?.removeEventListener('resize', resize);
    };
  }, [coffinRef]);

  return (
    <>
      {/* Full-viewport pure dark-oxblood canvas */}
      <canvas
        ref={canvasRef}
        className={`pointer-events-none fixed inset-0 z-20 h-full w-full transition-opacity duration-300 ${
          dimmed ? 'opacity-20' : 'opacity-100'
        }`}
        aria-hidden="true"
      />

      {/* 3-Layer Responsive Bleeding Eye Rig (tightened 1184x310 mask with zero frozen white drips) */}
      <div
        ref={rigRef}
        className={`hero-lead relative z-10 mx-auto w-[min(92vw,720px,105vh)] aspect-[1184/310] select-none transition-[opacity,transform] duration-250 ${
          dimmed ? 'opacity-25 scale-[0.98]' : 'opacity-100 scale-100'
        }`}
      >
        {/* LEFT EYE */}
        <div
          className="absolute overflow-hidden rounded-[48%]"
          style={{
            left: '7.8%',
            top: '26.5%',
            width: '29.0%',
            height: '56.5%',
          }}
        >
          <img
            src="/assets/sclera.png"
            alt=""
            width={440}
            height={240}
            draggable={false}
            className="h-full w-full object-cover brightness-95 contrast-105"
          />
          <div className="absolute inset-0 flex items-center justify-center">
            <img
              ref={leftPupilRef}
              src="/assets/iris-pupil.png"
              alt=""
              width={220}
              height={220}
              draggable={false}
              className="w-[46%] aspect-square object-contain will-change-transform drop-shadow-[0_0_8px_rgba(0,0,0,0.85)]"
            />
          </div>
          <div
            className="pointer-events-none absolute inset-0 rounded-[48%]"
            style={{
              boxShadow:
                'inset 0 14px 18px rgba(0,0,0,0.78), inset 0 -10px 14px rgba(55,3,7,0.58)',
            }}
          />
        </div>

        {/* RIGHT EYE */}
        <div
          className="absolute overflow-hidden rounded-[48%]"
          style={{
            left: '63.0%',
            top: '26.2%',
            width: '29.0%',
            height: '56.5%',
          }}
        >
          <img
            src="/assets/sclera.png"
            alt=""
            width={440}
            height={240}
            draggable={false}
            className="h-full w-full object-cover brightness-95 contrast-105 -scale-x-100"
          />
          <div className="absolute inset-0 flex items-center justify-center">
            <img
              ref={rightPupilRef}
              src="/assets/iris-pupil.png"
              alt=""
              width={220}
              height={220}
              draggable={false}
              className="w-[46%] aspect-square object-contain will-change-transform drop-shadow-[0_0_8px_rgba(0,0,0,0.85)]"
            />
          </div>
          <div
            className="pointer-events-none absolute inset-0 rounded-[48%]"
            style={{
              boxShadow:
                'inset 0 14px 18px rgba(0,0,0,0.78), inset 0 -10px 14px rgba(55,3,7,0.58)',
            }}
          />
        </div>

        {/* LAYER 3 (Top): Cleaned Photorealistic Eyelids & Lashes Mask */}
        <img
          src="/assets/eyes-overlay.png"
          alt="WRATHXBT bleeding eyes"
          width={1184}
          height={310}
          draggable={false}
          className="pointer-events-none relative z-10 h-full w-full object-contain"
        />
      </div>
    </>
  );
};
