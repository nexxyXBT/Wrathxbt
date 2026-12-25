import React, { useCallback, useEffect, useRef, useState } from 'react';
import { PROJECTS, ProjectItem } from '../data/projects';

interface ArchiveDrawerProps {
  open: boolean;
  onClose: () => void;
}

const COUNT = PROJECTS.length;
const RADIANS_PER_NOTCH = (Math.PI * 2) / COUNT;
const DEGREES_PER_NOTCH = 360 / COUNT;
const TEETH_COUNT = 20;

const GEAR_TEETH_ANGLES = Array.from({ length: TEETH_COUNT }, (_, i) => (i * 360) / TEETH_COUNT);

function wrapIndex(index: number, period: number): number {
  return ((index % period) + period) % period;
}

function wrapDelta(raw: number, period: number): number {
  let d = ((raw % period) + period) % period;
  if (d > period / 2) d -= period;
  return d;
}

/** Apple exponential-decay momentum projection */
function projectMomentum(initialVelocity: number, decelerationRate = 0.992): number {
  return ((initialVelocity / 1000) * decelerationRate) / (1 - decelerationRate);
}

/** Procedural forged-iron ratchet detent click via Web Audio (no external files) */
function playRatchetClick(
  audioCtxRef: React.MutableRefObject<AudioContext | null>,
  speedNorm: number
): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioCtx();
    }
    const ctx = audioCtxRef.current;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    if (ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const gainScale = 0.55 + Math.min(0.45, speedNorm * 0.45);

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    const baseFreq = 250 + Math.min(180, speedNorm * 140);
    osc.frequency.setValueAtTime(baseFreq * 1.45, now);
    osc.frequency.exponentialRampToValueAtTime(88, now + 0.048);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1120;
    filter.Q.value = 2.6;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.13 * gainScale, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.068);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.072);

    const ping = ctx.createOscillator();
    ping.type = 'sine';
    ping.frequency.setValueAtTime(1620 + Math.random() * 140, now);
    ping.frequency.exponentialRampToValueAtTime(900, now + 0.032);

    const pingGain = ctx.createGain();
    pingGain.gain.setValueAtTime(0.038 * gainScale, now);
    pingGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.038);

    ping.connect(pingGain);
    pingGain.connect(ctx.destination);
    ping.start(now);
    ping.stop(now + 0.04);
  } catch {
    // Ignore audio errors on restricted devices
  }
}

/**
 * Draws a forged-iron chain along a quadratic Bezier curve with alternating
 * broadside oval links and edge-on bridge capsules.
 */
function drawIronChain(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  cx: number,
  cy: number,
  x1: number,
  y1: number,
  options: {
    linkSpacing: number;
    linkLen: number;
    linkWidth: number;
    strokeWidth: number;
    phaseOffset?: number;
    opacity?: number;
  }
): void {
  const {
    linkSpacing,
    linkLen,
    linkWidth,
    strokeWidth,
    phaseOffset = 0,
    opacity = 1,
  } = options;

  const SAMPLES = 24;
  const ptsX = new Float32Array(SAMPLES + 1);
  const ptsY = new Float32Array(SAMPLES + 1);
  const cumLen = new Float32Array(SAMPLES + 1);

  for (let i = 0; i <= SAMPLES; i++) {
    const t = i / SAMPLES;
    const inv = 1 - t;
    ptsX[i] = inv * inv * x0 + 2 * inv * t * cx + t * t * x1;
    ptsY[i] = inv * inv * y0 + 2 * inv * t * cy + t * t * y1;
    if (i > 0) {
      cumLen[i] = cumLen[i - 1] + Math.hypot(ptsX[i] - ptsX[i - 1], ptsY[i] - ptsY[i - 1]);
    }
  }

  const totalLen = cumLen[SAMPLES];
  if (totalLen < linkSpacing * 0.5) return;

  const sampleAtDist = (dist: number): { x: number; y: number; ang: number } => {
    const clamped = Math.max(0, Math.min(totalLen, dist));
    let idx = 1;
    while (idx < SAMPLES && cumLen[idx] < clamped) idx++;
    const segLen = Math.max(0.0001, cumLen[idx] - cumLen[idx - 1]);
    const localT = (clamped - cumLen[idx - 1]) / segLen;
    return {
      x: ptsX[idx - 1] + (ptsX[idx] - ptsX[idx - 1]) * localT,
      y: ptsY[idx - 1] + (ptsY[idx] - ptsY[idx - 1]) * localT,
      ang: Math.atan2(ptsY[idx] - ptsY[idx - 1], ptsX[idx] - ptsX[idx - 1]),
    };
  };

  ctx.save();
  ctx.globalAlpha = opacity;

  // Cast shadow beneath chain
  ctx.beginPath();
  ctx.moveTo(x0, y0 + 3);
  ctx.quadraticCurveTo(cx, cy + 4, x1, y1 + 3);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.62)';
  ctx.lineWidth = linkWidth * 1.15;
  ctx.lineCap = 'round';
  ctx.stroke();

  const cycle = linkSpacing * 2;
  const wrappedPhase = ((phaseOffset % cycle) + cycle) % cycle;
  const startStep = Math.floor(-wrappedPhase / linkSpacing) - 1;
  const endStep = Math.ceil((totalLen - wrappedPhase) / linkSpacing) + 1;

  // Pass 1: broadside hollow oval links
  for (let s = startStep; s <= endStep; s++) {
    if (Math.abs(s % 2) !== 0) continue;
    const d = s * linkSpacing + wrappedPhase;
    if (d < -linkLen * 0.35 || d > totalLen + linkLen * 0.35) continue;

    const pt = sampleAtDist(d);
    ctx.save();
    ctx.translate(pt.x, pt.y);
    ctx.rotate(pt.ang);

    ctx.beginPath();
    ctx.ellipse(0, 0, linkLen * 0.54, linkWidth * 0.5, 0, 0, Math.PI * 2);
    ctx.strokeStyle = '#241d1f';
    ctx.lineWidth = strokeWidth + 1.3;
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(0, 0, linkLen * 0.54, linkWidth * 0.5, 0, 0, Math.PI * 2);
    ctx.strokeStyle = '#705f63';
    ctx.lineWidth = strokeWidth * 0.68;
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(0, -0.4, linkLen * 0.54, linkWidth * 0.48, 0, Math.PI * 1.12, Math.PI * 1.88);
    ctx.strokeStyle = 'rgba(222, 202, 204, 0.6)';
    ctx.lineWidth = Math.max(0.9, strokeWidth * 0.36);
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(0, 0.3, linkLen * 0.54, linkWidth * 0.48, 0, Math.PI * 0.14, Math.PI * 0.86);
    ctx.strokeStyle = 'rgba(158, 17, 27, 0.5)';
    ctx.lineWidth = Math.max(0.9, strokeWidth * 0.38);
    ctx.stroke();

    ctx.restore();
  }

  // Pass 2: edge-on forged capsules bridging broadside links
  for (let s = startStep; s <= endStep; s++) {
    if (Math.abs(s % 2) !== 1) continue;
    const d = s * linkSpacing + wrappedPhase;
    if (d < -linkLen * 0.35 || d > totalLen + linkLen * 0.35) continue;

    const pt = sampleAtDist(d);
    ctx.save();
    ctx.translate(pt.x, pt.y);
    ctx.rotate(pt.ang);

    const half = linkLen * 0.46;
    ctx.beginPath();
    ctx.moveTo(-half, 0);
    ctx.lineTo(half, 0);
    ctx.strokeStyle = '#181214';
    ctx.lineWidth = strokeWidth + 2.2;
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-half, 0);
    ctx.lineTo(half, 0);
    ctx.strokeStyle = '#78666a';
    ctx.lineWidth = strokeWidth * 0.86;
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-half * 0.72, -0.55);
    ctx.lineTo(half * 0.72, -0.55);
    ctx.strokeStyle = 'rgba(235, 214, 216, 0.56)';
    ctx.lineWidth = Math.max(0.8, strokeWidth * 0.32);
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.restore();
  }

  ctx.restore();
}

export const ArchiveDrawer: React.FC<ArchiveDrawerProps> = ({ open, onClose }) => {
  const [mounted, setMounted] = useState(open);
  const [visible, setVisible] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const overlayRef = useRef<HTMLDivElement | null>(null);
  const rigRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const chainCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const cardRefs = useRef<Array<HTMLDivElement | null>>([]);
  const wheelBoxRef = useRef<HTMLDivElement | null>(null);
  const wheelRotorRef = useRef<SVGGElement | null>(null);
  const pawlRef = useRef<SVGGElement | null>(null);
  const ccwCueRef = useRef<HTMLSpanElement | null>(null);
  const cwCueRef = useRef<HTMLSpanElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const mechRef = useRef({
    pos: 0, // unbounded notch position (+ = clockwise / forward, - = anticlockwise / back)
    vel: 0,
    prevVel: 0,
    target: 0,
    lastDetent: 0,
    lastTooth: 0,
    pawlAngle: 0,
    pawlVel: 0,
    chainBounce: 0,
    chainBounceVel: 0,
    lastWheelInputAt: 0,
    spinDir: 0,
    lastCanvasW: 0,
    lastCanvasH: 0,

    // Direct coffin-stage horizontal drag
    stageDragging: false,
    stagePointerId: -1,
    stageStartX: 0,
    stageStartY: 0,
    stageStartPos: 0,
    stageMoved: false,
    stageLockedAxis: null as 'x' | 'y' | null,
    stageSamples: [] as Array<{ v: number; t: number }>,

    // Circular wheel dial drag
    wheelDragging: false,
    wheelPointerId: -1,
    wheelPrevAngle: 0,
    wheelSamples: [] as Array<{ v: number; t: number }>,
  });

  const dismissDragRef = useRef({
    active: false,
    pointerId: -1,
    startY: 0,
    currentY: 0,
    startTime: 0,
  });

  useEffect(() => {
    if (open) {
      setMounted(true);
      const id = requestAnimationFrame(() => {
        requestAnimationFrame(() => setVisible(true));
      });
      return () => cancelAnimationFrame(id);
    } else {
      setVisible(false);
      const timer = window.setTimeout(() => setMounted(false), 260);
      return () => window.clearTimeout(timer);
    }
  }, [open]);

  const snapToNotch = useCallback((rawNotch: number, releaseVel = 0, instant = false) => {
    const notch = Math.round(rawNotch);
    const m = mechRef.current;
    m.target = notch;
    if (instant) {
      // Keyboard shortcuts get zero animation delay (Emil Standard 2)
      m.pos = notch;
      m.vel = 0;
      m.lastDetent = notch;
    } else if (releaseVel !== 0) {
      m.vel = releaseVel;
    }
    setActiveIndex(wrapIndex(notch, COUNT));
  }, []);

  const jumpToProject = useCallback(
    (projectIdx: number) => {
      const current = mechRef.current.target;
      const diff = wrapDelta(projectIdx - wrapIndex(current, COUNT), COUNT);
      snapToNotch(current + diff);
    },
    [snapToNotch]
  );

  // PC keyboard navigation: instant zero-latency step on ArrowLeft / ArrowRight, Enter opens, Esc closes
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        snapToNotch(mechRef.current.target + 1, 0, true);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        snapToNotch(mechRef.current.target - 1, 0, true);
      } else if (e.key === 'Enter') {
        const current = PROJECTS[wrapIndex(mechRef.current.target, COUNT)];
        if (current) {
          window.open(current.url, '_blank', 'noopener,noreferrer');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose, snapToNotch]);

  // Unified 60/120fps physics + forged-iron chain canvas + wheel & pawl loop (GPU-only DOM transforms)
  useEffect(() => {
    if (!mounted) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    let rafId = 0;
    let lastTime = performance.now();

    const syncCanvasSize = (rigEl: HTMLDivElement, canvas: HTMLCanvasElement) => {
      const w = Math.max(1, rigEl.clientWidth);
      const h = Math.max(1, rigEl.clientHeight);
      const m = mechRef.current;
      if (m.lastCanvasW === w && m.lastCanvasH === h) return;
      m.lastCanvasW = w;
      m.lastCanvasH = h;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      const ctx = canvas.getContext('2d');
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const renderFrame = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      const m = mechRef.current;
      const reduced = mq.matches;
      const isManual = m.stageDragging || m.wheelDragging;

      // 1. Weighted iron winch spring settle when released
      if (!isManual) {
        if (reduced) {
          m.pos = m.target;
          m.vel = 0;
        } else {
          const omega = 15.2;
          const zeta = 0.92;
          const err = m.pos - m.target;
          const accelSpring = -omega * omega * err - 2 * zeta * omega * m.vel;
          m.vel += accelSpring * dt;
          m.pos += m.vel * dt;

          if (Math.abs(err) < 0.001 && Math.abs(m.vel) < 0.002) {
            m.pos = m.target;
            m.vel = 0;
          }
        }
      }

      const accel = dt > 0.0001 ? (m.vel - m.prevVel) / dt : 0;
      m.prevVel = m.vel;

      if (Math.abs(m.vel) > 0.14) {
        m.spinDir = m.vel > 0 ? 1 : -1;
      } else if (!isManual) {
        m.spinDir = 0;
      }

      // 2. Integer detent detection (updates project, chain kick, haptic + ratchet clink)
      const currentNotch = Math.round(m.pos);
      if (currentNotch !== m.lastDetent) {
        const dir = Math.sign(currentNotch - m.lastDetent) || 1;
        m.lastDetent = currentNotch;
        setActiveIndex(wrapIndex(currentNotch, COUNT));

        if (!reduced) {
          m.chainBounceVel += dir * 64;
          if (isManual || Math.abs(m.vel) > 0.25) {
            playRatchetClick(audioCtxRef, Math.min(1, Math.abs(m.vel) / 4));
            if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
              navigator.vibrate(9);
            }
          }
        }
      }

      // 20-tooth ratchet pawl kick
      const toothPos = Math.floor(m.pos * (TEETH_COUNT / COUNT));
      if (toothPos !== m.lastTooth) {
        const toothDir = Math.sign(toothPos - m.lastTooth) || 1;
        m.lastTooth = toothPos;
        if (!reduced) {
          m.pawlVel = -toothDir * 280;
        }
      }

      // 3. Pawl spring-damper
      if (reduced) {
        m.pawlAngle = 0;
        m.pawlVel = 0;
      } else {
        const pAcc = -36 * 36 * m.pawlAngle - 2 * 0.55 * 36 * m.pawlVel;
        m.pawlVel += pAcc * dt;
        m.pawlAngle = Math.max(-24, Math.min(24, m.pawlAngle + m.pawlVel * dt));
      }

      // 4. Chain sag bounce spring
      if (reduced) {
        m.chainBounce = 0;
        m.chainBounceVel = 0;
      } else {
        const cAcc = -16 * 16 * m.chainBounce - 2 * 0.44 * 16 * m.chainBounceVel;
        m.chainBounceVel += cAcc * dt;
        m.chainBounce += m.chainBounceVel * dt;
      }

      // 5. Update SVG wheel rotor + striker pawl + WCAG-passing direction cues directly
      if (wheelRotorRef.current) {
        const wheelDeg = m.pos * DEGREES_PER_NOTCH;
        wheelRotorRef.current.setAttribute('transform', `rotate(${wheelDeg.toFixed(2)} 120 120)`);
      }
      if (pawlRef.current) {
        pawlRef.current.setAttribute('transform', `rotate(${m.pawlAngle.toFixed(2)} 120 14)`);
      }
      if (ccwCueRef.current) {
        ccwCueRef.current.style.opacity = m.spinDir < 0 ? '1' : '0.78';
        ccwCueRef.current.style.color = m.spinDir < 0 ? 'var(--accent-ink)' : 'var(--text-muted)';
      }
      if (cwCueRef.current) {
        cwCueRef.current.style.opacity = m.spinDir > 0 ? '1' : '0.78';
        cwCueRef.current.style.color = m.spinDir > 0 ? 'var(--accent-ink)' : 'var(--text-muted)';
      }

      // 6. Untransformed coordinate measurements
      const rigEl = rigRef.current;
      const stageEl = stageRef.current;
      const canvas = chainCanvasRef.current;
      if (!rigEl || !stageEl || !canvas) {
        rafId = requestAnimationFrame(renderFrame);
        return;
      }

      syncCanvasSize(rigEl, canvas);

      const rigRect = rigEl.getBoundingClientRect();
      const stageRect = stageEl.getBoundingClientRect();
      const sx = rigEl.offsetWidth > 0 ? rigRect.width / rigEl.offsetWidth : 1;
      const sy = rigEl.offsetHeight > 0 ? rigRect.height / rigEl.offsetHeight : 1;

      const rigW = rigEl.clientWidth || window.innerWidth;
      const rigH = rigEl.clientHeight || 460;
      const stageW = stageEl.clientWidth || window.innerWidth;
      const stageCenterX = (stageRect.left - rigRect.left + stageRect.width / 2) / sx;
      const stageCenterY = (stageRect.top - rigRect.top + stageRect.height / 2) / sy;

      const isDesktop = window.innerWidth >= 768;
      const spacing = isDesktop
        ? Math.min(290, stageW * 0.255)
        : Math.min(254, stageW * 0.67);

      const sampleCard = cardRefs.current[0];
      const baseCoffinW = sampleCard ? sampleCard.offsetWidth : isDesktop ? 210 : 172;
      const baseCoffinH = sampleCard ? sampleCard.offsetHeight : baseCoffinW * (980 / 640);

      const swayDeg = reduced
        ? 0
        : Math.max(-6.4, Math.min(6.4, m.vel * 2.0 + accel * 0.08));
      const swayRad = (swayDeg * Math.PI) / 180;

      // GPU-ONLY updates: transform + opacity only (zero per-frame CSS filter!)
      for (let i = 0; i < COUNT; i++) {
        const el = cardRefs.current[i];
        if (!el) continue;

        const d = wrapDelta(i - m.pos, COUNT);
        const absD = Math.abs(d);
        const tx = d * spacing;
        const ty = Math.min(28, absD * (isDesktop ? 14 : 12));
        const scale = Math.max(0.76, 1 - absD * (isDesktop ? 0.14 : 0.16));
        const opacity = isDesktop
          ? Math.max(0, 1 - Math.max(0, absD - 0.12) * 0.56)
          : Math.max(0, 1 - Math.max(0, absD - 0.12) * 0.62);

        const wrapFade = absD > 2.1 ? Math.max(0, (2.45 - absD) / 0.35) : 1;
        const finalOpacity = opacity * wrapFade;

        el.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) rotate(${swayDeg.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
        el.style.opacity = finalOpacity.toFixed(3);
        el.style.zIndex = String(24 - Math.round(absD * 5));
        el.style.pointerEvents = absD < 1.55 ? 'auto' : 'none';
      }

      // 7. Render forged iron chains locked to exact coffin.png bevels + wheel sprockets
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, rigW, rigH);

        const tension = Math.min(1, Math.abs(m.vel) * 0.46);
        const baseUpperSag = isDesktop ? 22 : 18;
        const baseLowerSag = isDesktop ? 34 : 26;
        const upperSag = Math.max(
          3,
          baseUpperSag * (1 - tension * 0.72) + Math.abs(m.chainBounce) * 0.32
        );
        const lowerSag = Math.max(
          6,
          baseLowerSag * (1 - tension * 0.65) + Math.abs(m.chainBounce) * 0.45
        );

        const linkScale = Math.max(0.84, Math.min(1.12, baseCoffinW / 185));
        const linkSpacing = 12 * linkScale;
        const linkLen = 17.5 * linkScale;
        const linkWidth = 8.4 * linkScale;
        const strokeWidth = 2.6 * linkScale;

        const frac = m.pos - Math.floor(m.pos);
        const getSlotShackles = (slot: number) => {
          const d = slot - frac;
          const absD = Math.abs(d);
          const cx = stageCenterX + d * spacing;
          const cy = stageCenterY + Math.min(28, absD * (isDesktop ? 14 : 12));
          const cardScale = Math.max(0.76, 1 - absD * (isDesktop ? 0.14 : 0.16));

          const cosA = Math.cos(swayRad);
          const sinA = Math.sin(swayRad);
          const mapLocal = (lx: number, ly: number) => {
            const px = lx * cardScale;
            const py = ly * cardScale;
            return {
              x: cx + px * cosA - py * sinA,
              y: cy + px * sinA + py * cosA,
            };
          };

          return {
            upperL: mapLocal(-baseCoffinW * 0.45, -baseCoffinH * 0.208),
            upperR: mapLocal(baseCoffinW * 0.45, -baseCoffinH * 0.208),
            lowerL: mapLocal(-baseCoffinW * 0.352, baseCoffinH * 0.107),
            lowerR: mapLocal(baseCoffinW * 0.352, baseCoffinH * 0.107),
          };
        };

        // A. Vertical drive chains tucked behind active coffin lower flank -> wheel rim
        const wheelEl = wheelBoxRef.current;
        if (wheelEl) {
          const wRect = wheelEl.getBoundingClientRect();
          const wcx = (wRect.left - rigRect.left + wRect.width / 2) / sx;
          const wcy = (wRect.top - rigRect.top + wRect.height / 2) / sy;
          const wRadius = (wRect.width / sx) * 0.355;
          const driveScrollPx = m.pos * RADIANS_PER_NOTCH * (wRadius * 1.45);
          const topY = stageCenterY + baseCoffinH * 0.11;
          const topSpread = wRadius * 0.88;

          drawIronChain(
            ctx,
            wcx - topSpread,
            topY,
            wcx - wRadius * 0.96,
            (topY + wcy) * 0.54,
            wcx - wRadius * 0.94,
            wcy + 2,
            {
              linkSpacing: linkSpacing * 0.94,
              linkLen: linkLen * 0.88,
              linkWidth: linkWidth * 0.86,
              strokeWidth: strokeWidth * 0.88,
              phaseOffset: -driveScrollPx,
              opacity: 0.72,
            }
          );

          drawIronChain(
            ctx,
            wcx + topSpread,
            topY,
            wcx + wRadius * 0.96,
            (topY + wcy) * 0.54,
            wcx + wRadius * 0.94,
            wcy + 2,
            {
              linkSpacing: linkSpacing * 0.94,
              linkLen: linkLen * 0.88,
              linkWidth: linkWidth * 0.86,
              strokeWidth: strokeWidth * 0.88,
              phaseOffset: driveScrollPx,
              opacity: 0.72,
            }
          );
        }

        // B. Continuous horizontal forged-iron chains binding coffins -3 .. +3
        const slots = [-3, -2, -1, 0, 1, 2, 3].map((slot) => getSlotShackles(slot));
        for (let s = 0; s < slots.length - 1; s++) {
          const leftCard = slots[s];
          const rightCard = slots[s + 1];

          drawIronChain(
            ctx,
            leftCard.lowerR.x,
            leftCard.lowerR.y,
            (leftCard.lowerR.x + rightCard.lowerL.x) * 0.5,
            (leftCard.lowerR.y + rightCard.lowerL.y) * 0.5 + lowerSag,
            rightCard.lowerL.x,
            rightCard.lowerL.y,
            {
              linkSpacing: linkSpacing * 0.96,
              linkLen: linkLen * 0.9,
              linkWidth: linkWidth * 0.88,
              strokeWidth: strokeWidth * 0.88,
              phaseOffset: 0,
              opacity: 0.74,
            }
          );

          drawIronChain(
            ctx,
            leftCard.upperR.x,
            leftCard.upperR.y,
            (leftCard.upperR.x + rightCard.upperL.x) * 0.5,
            (leftCard.upperR.y + rightCard.upperL.y) * 0.5 + upperSag,
            rightCard.upperL.x,
            rightCard.upperL.y,
            {
              linkSpacing,
              linkLen,
              linkWidth,
              strokeWidth,
              phaseOffset: 0,
              opacity: 0.96,
            }
          );
        }

        // Edge opacity mask via destination-out so chains dissolve cleanly without gradient boxes
        const fadeW = isDesktop ? 88 : 28;
        ctx.save();
        ctx.globalCompositeOperation = 'destination-out';
        const leftMask = ctx.createLinearGradient(0, 0, fadeW, 0);
        leftMask.addColorStop(0, 'rgba(0, 0, 0, 1)');
        leftMask.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = leftMask;
        ctx.fillRect(0, 0, fadeW, rigH);

        const rightMask = ctx.createLinearGradient(rigW - fadeW, 0, rigW, 0);
        rightMask.addColorStop(0, 'rgba(0, 0, 0, 0)');
        rightMask.addColorStop(1, 'rgba(0, 0, 0, 1)');
        ctx.fillStyle = rightMask;
        ctx.fillRect(rigW - fadeW, 0, fadeW, rigH);
        ctx.restore();
      }

      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => {
      cancelAnimationFrame(rafId);
      mechRef.current.lastCanvasW = 0;
      mechRef.current.lastCanvasH = 0;
    };
  }, [mounted]);

  // --- CIRCULAR WHEEL DIAL GESTURE (Clockwise = Forward, Anticlockwise = Back) ---
  const getWheelAngle = (
    clientX: number,
    clientY: number
  ): { angle: number; dist: number } | null => {
    const el = wheelBoxRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const dx = clientX - (rect.left + rect.width / 2);
    const dy = clientY - (rect.top + rect.height / 2);
    return {
      angle: Math.atan2(dy, dx),
      dist: Math.hypot(dx, dy),
    };
  };

  const onWheelPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const info = getWheelAngle(e.clientX, e.clientY);
    if (!info) return;
    const m = mechRef.current;
    m.wheelDragging = true;
    m.wheelPointerId = e.pointerId;
    m.wheelPrevAngle = info.angle;
    m.vel = 0;
    m.wheelSamples = [{ v: m.pos, t: performance.now() }];
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onWheelPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const m = mechRef.current;
    if (!m.wheelDragging || e.pointerId !== m.wheelPointerId) return;
    const info = getWheelAngle(e.clientX, e.clientY);
    if (!info) return;

    if (info.dist < 14) {
      m.wheelPrevAngle = info.angle;
      return;
    }

    let delta = info.angle - m.wheelPrevAngle;
    if (delta > Math.PI) delta -= Math.PI * 2;
    if (delta < -Math.PI) delta += Math.PI * 2;
    m.wheelPrevAngle = info.angle;

    m.pos += delta / RADIANS_PER_NOTCH;

    const now = performance.now();
    m.wheelSamples.push({ v: m.pos, t: now });
    while (m.wheelSamples.length > 2 && now - m.wheelSamples[0].t > 95) {
      m.wheelSamples.shift();
    }
    if (m.wheelSamples.length >= 2) {
      const first = m.wheelSamples[0];
      const last = m.wheelSamples[m.wheelSamples.length - 1];
      const dtSec = Math.max(0.01, (last.t - first.t) / 1000);
      m.vel = Math.max(-14, Math.min(14, (last.v - first.v) / dtSec));
    }
  };

  const onWheelPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const m = mechRef.current;
    if (!m.wheelDragging || e.pointerId !== m.wheelPointerId) return;
    m.wheelDragging = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      snapToNotch(Math.round(m.pos), 0, true);
      return;
    }

    const projectedShift = projectMomentum(m.vel * 160, 0.992) / 160;
    const rawTarget = Math.round(m.pos + Math.max(-2, Math.min(2, projectedShift)));
    snapToNotch(rawTarget, Math.max(-10, Math.min(10, m.vel)));
  };

  // --- DIRECT COFFIN STAGE HORIZONTAL DRAG ---
  const onStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const m = mechRef.current;
    m.stageDragging = true;
    m.stagePointerId = e.pointerId;
    m.stageStartX = e.clientX;
    m.stageStartY = e.clientY;
    m.stageStartPos = m.pos;
    m.stageMoved = false;
    m.stageLockedAxis = null;
    m.vel = 0;
    m.stageSamples = [{ v: m.pos, t: performance.now() }];
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const m = mechRef.current;
    if (!m.stageDragging || e.pointerId !== m.stagePointerId) return;

    const dx = e.clientX - m.stageStartX;
    const dy = e.clientY - m.stageStartY;
    if (!m.stageLockedAxis && (Math.abs(dx) > 6 || Math.abs(dy) > 6)) {
      m.stageLockedAxis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
    }
    if (m.stageLockedAxis === 'y') return;
    if (Math.abs(dx) > 6) m.stageMoved = true;

    const stageW = stageRef.current?.clientWidth || window.innerWidth;
    const isDesktop = window.innerWidth >= 768;
    const spacing = isDesktop
      ? Math.min(290, stageW * 0.255)
      : Math.min(254, stageW * 0.67);

    m.pos = m.stageStartPos - dx / spacing;

    const now = performance.now();
    m.stageSamples.push({ v: m.pos, t: now });
    while (m.stageSamples.length > 2 && now - m.stageSamples[0].t > 95) {
      m.stageSamples.shift();
    }
    if (m.stageSamples.length >= 2) {
      const first = m.stageSamples[0];
      const last = m.stageSamples[m.stageSamples.length - 1];
      const dtSec = Math.max(0.01, (last.t - first.t) / 1000);
      m.vel = Math.max(-12, Math.min(12, (last.v - first.v) / dtSec));
    }
  };

  const onStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const m = mechRef.current;
    if (!m.stageDragging || e.pointerId !== m.stagePointerId) return;
    m.stageDragging = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      snapToNotch(Math.round(m.pos), 0, true);
      return;
    }

    const projectedShift = projectMomentum(m.vel * 160, 0.992) / 160;
    const rawTarget = Math.round(m.pos + Math.max(-2, Math.min(2, projectedShift)));
    snapToNotch(rawTarget, Math.max(-10, Math.min(10, m.vel)));
  };

  // Mouse wheel / trackpad scroll on PC drives wheel & chains
  const onRigWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (Math.abs(delta) < 14) return;
    const now = performance.now();
    if (now - mechRef.current.lastWheelInputAt < 230) return;
    mechRef.current.lastWheelInputAt = now;
    snapToNotch(mechRef.current.target + (delta > 0 ? 1 : -1));
  };

  // Swipe-down gesture on top header to dismiss
  const onTopPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dismissDragRef.current;
    d.active = true;
    d.pointerId = e.pointerId;
    d.startY = e.clientY;
    d.currentY = 0;
    d.startTime = performance.now();
    overlayRef.current?.setAttribute('data-swiping', 'true');
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onTopPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dismissDragRef.current;
    if (!d.active || e.pointerId !== d.pointerId) return;
    const el = overlayRef.current;
    if (!el) return;
    const rawDy = Math.max(0, e.clientY - d.startY);
    d.currentY = rawDy;
    const h = window.innerHeight || 700;
    el.style.transform = `translate3d(0, ${(rawDy * 0.45).toFixed(1)}px, 0)`;
    el.style.opacity = Math.max(0.2, 1 - rawDy / (h * 0.7)).toFixed(3);
  };

  const onTopPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dismissDragRef.current;
    if (!d.active || e.pointerId !== d.pointerId) return;
    d.active = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    const el = overlayRef.current;
    el?.removeAttribute('data-swiping');
    if (el) {
      el.style.transform = '';
      el.style.opacity = '';
    }
    const elapsed = Math.max(16, performance.now() - d.startTime);
    const velocityPxMs = d.currentY / elapsed;
    if (d.currentY > 110 || (d.currentY > 36 && velocityPxMs > 0.14)) {
      onClose();
    }
  };

  const handleCoffinClick = (idx: number, project: ProjectItem) => {
    if (mechRef.current.stageMoved) return;
    if (idx !== activeIndex) {
      jumpToProject(idx);
      return;
    }
    window.open(project.url, '_blank', 'noopener,noreferrer');
  };

  if (!mounted) return null;

  const activeProject = PROJECTS[activeIndex];

  return (
    <div
      ref={overlayRef}
      role="dialog"
      aria-modal="true"
      aria-label="Projects"
      className={`void-overlay crypt-void fixed inset-0 z-40 flex flex-col justify-between overflow-hidden ${
        visible ? 'opacity-100 scale-100' : 'opacity-0 scale-[0.97]'
      }`}
      style={{
        paddingTop: 'max(1rem, env(safe-area-inset-top, 0px))',
        paddingBottom: 'max(1rem, env(safe-area-inset-bottom, 0px))',
        paddingLeft: 'max(1rem, env(safe-area-inset-left, 0px))',
        paddingRight: 'max(1rem, env(safe-area-inset-right, 0px))',
      }}
    >
      {/* Top Bar (Clean heading without decorative numbering + 44px close button) */}
      <header
        onPointerDown={onTopPointerDown}
        onPointerMove={onTopPointerMove}
        onPointerUp={onTopPointerUp}
        onPointerCancel={onTopPointerUp}
        className="drag-handle relative z-30 mx-auto flex w-full max-w-5xl shrink-0 items-center justify-between px-1 py-1"
        style={{ touchAction: 'pan-x' }}
      >
        <h2
          className="font-display text-2xl sm:text-3xl tracking-[0.02em] leading-none"
          style={{ color: 'var(--text)' }}
        >
          PROJECTS
        </h2>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close projects"
          className="hud-btn crypt-surface-btn flex h-11 w-11 items-center justify-center rounded-full font-mono text-sm"
        >
          ✕
        </button>
      </header>

      {/* Combined Chained-Coffins Stage + Flat-Faceted Forged Iron Crypt Wheel */}
      <div
        ref={rigRef}
        onWheel={onRigWheel}
        className="relative flex min-h-0 w-full flex-1 flex-col items-center justify-center"
      >
        {/* Synchronized Forged Iron Chains Canvas */}
        <canvas
          ref={chainCanvasRef}
          className="pointer-events-none absolute inset-0 z-10 h-full w-full"
          aria-hidden="true"
        />

        {/* Upper Stage: Endless Line of Chained Coffins (no glowing blob!) */}
        <div
          ref={stageRef}
          onPointerDown={onStagePointerDown}
          onPointerMove={onStagePointerMove}
          onPointerUp={onStagePointerUp}
          onPointerCancel={onStagePointerUp}
          className="no-select relative z-20 flex w-full min-h-[190px] max-h-[385px] flex-1 cursor-grab items-center justify-center active:cursor-grabbing"
          style={{ touchAction: 'pan-y' }}
        >
          <button
            type="button"
            onClick={() => snapToNotch(mechRef.current.target - 1)}
            aria-label="Previous project"
            className="hud-btn crypt-surface-btn absolute left-3 md:left-7 z-30 hidden h-12 w-12 items-center justify-center rounded-full font-mono text-lg sm:flex"
          >
            ↺
          </button>

          <button
            type="button"
            onClick={() => snapToNotch(mechRef.current.target + 1)}
            aria-label="Next project"
            className="hud-btn crypt-surface-btn absolute right-3 md:right-7 z-30 hidden h-12 w-12 items-center justify-center rounded-full font-mono text-lg sm:flex"
          >
            ↻
          </button>

          {PROJECTS.map((project, idx) => (
            <div
              key={project.id}
              ref={(el) => {
                cardRefs.current[idx] = el;
              }}
              onClick={() => handleCoffinClick(idx, project)}
              role="button"
              tabIndex={idx === activeIndex ? 0 : -1}
              aria-label={
                idx === activeIndex ? `Open ${project.title}` : `Rotate to ${project.title}`
              }
              className="absolute flex w-[clamp(154px,23.5vh,210px)] md:w-[clamp(182px,28.5vh,236px)] aspect-[640/980] cursor-pointer items-center justify-center rounded-sm will-change-transform"
            >
              {/* Riveted iron shackle rings pinned to coffin.png shoulder (5%) & lower flank (14.8%) */}
              <span
                className="pointer-events-none absolute left-[5%] top-[29.2%] z-20 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#7e6d71] bg-[#160f11]"
                aria-hidden="true"
              />
              <span
                className="pointer-events-none absolute right-[5%] top-[29.2%] z-20 h-3.5 w-3.5 translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#7e6d71] bg-[#160f11]"
                aria-hidden="true"
              />
              <span
                className="pointer-events-none absolute left-[14.8%] top-[60.7%] z-20 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#68575b] bg-[#160f11]"
                aria-hidden="true"
              />
              <span
                className="pointer-events-none absolute right-[14.8%] top-[60.7%] z-20 h-3 w-3 translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#68575b] bg-[#160f11]"
                aria-hidden="true"
              />

              <img
                src="/assets/coffin.png"
                alt=""
                width={640}
                height={980}
                draggable={false}
                className="pointer-events-none h-full w-full object-contain drop-shadow-[0_20px_32px_rgba(0,0,0,0.9)]"
              />

              {/* Project preview image clipped flush inside the recessed trapezoidal coffin plaque */}
              <div
                className="pointer-events-none absolute z-10 overflow-hidden bg-[#120406]"
                style={{
                  left: '25.94%',
                  top: '36.53%',
                  width: '48.12%',
                  height: '28.16%',
                  clipPath: 'polygon(0% 0%, 100% 0%, 90.9% 100%, 9.1% 100%)',
                }}
              >
                <img
                  src={project.preview}
                  alt={`${project.title} preview`}
                  width={616}
                  height={552}
                  loading="eager"
                  decoding="async"
                  draggable={false}
                  className="h-full w-full object-cover"
                />
                {/* Recessed bevel shadow frame so the preview sits inside the carved wood */}
                <span
                  className="pointer-events-none absolute inset-0"
                  style={{
                    boxShadow: 'inset 0 4px 10px rgba(0, 0, 0, 0.72), inset 0 -4px 8px rgba(0, 0, 0, 0.55)',
                  }}
                  aria-hidden="true"
                />
              </div>
            </div>
          ))}
        </div>

        {/* Lower Deck: Interactive Flat-Faceted Forged-Iron Crypt Winch Wheel (zero SVG gradients) */}
        <div className="relative z-30 flex shrink-0 items-center justify-center gap-5 pt-0.5 pb-1 sm:gap-7">
          <span
            ref={ccwCueRef}
            className="wheel-cue pointer-events-none select-none font-mono text-lg sm:text-xl"
            style={{ opacity: 0.78 }}
            aria-hidden="true"
          >
            ↺
          </span>

          <div
            ref={wheelBoxRef}
            onPointerDown={onWheelPointerDown}
            onPointerMove={onWheelPointerMove}
            onPointerUp={onWheelPointerUp}
            onPointerCancel={onWheelPointerUp}
            role="slider"
            tabIndex={0}
            aria-label="Turn wheel clockwise for next project or anticlockwise for previous project"
            aria-valuemin={1}
            aria-valuemax={COUNT}
            aria-valuenow={activeIndex + 1}
            aria-valuetext={activeProject.title}
            className="wheel-hit relative h-[clamp(124px,18vh,164px)] w-[clamp(124px,18vh,164px)] cursor-grab touch-none select-none rounded-full active:cursor-grabbing"
          >
            <svg
              viewBox="0 0 240 240"
              className="pointer-events-none relative h-full w-full overflow-visible"
              aria-hidden="true"
            >
              {/* Flat forged iron base collar */}
              <circle
                cx="120"
                cy="120"
                r="102"
                fill="#110f12"
                stroke="#3d373b"
                strokeWidth="1.2"
              />

              {/* Rotating Wheel Assembly (flat stepped bevel facets, zero gradients) */}
              <g ref={wheelRotorRef}>
                {GEAR_TEETH_ANGLES.map((deg) => (
                  <polygon
                    key={deg}
                    points="115.5,24 124.5,24 126.5,33 113.5,33"
                    transform={`rotate(${deg} 120 120)`}
                    fill="#2b262a"
                    stroke="#686266"
                    strokeWidth="0.9"
                  />
                ))}

                {PROJECTS.map((proj, idx) => {
                  const deg = -idx * DEGREES_PER_NOTCH;
                  const isActive = idx === activeIndex;
                  return (
                    <g key={proj.id} transform={`rotate(${deg} 120 120)`}>
                      {/* Two-tone flat chamfered spoke */}
                      <polygon
                        points="114.5,100 116,28 120,28 120,100"
                        fill="#4a4347"
                      />
                      <polygon
                        points="120,100 120,28 124,28 125.5,100"
                        fill="#231f22"
                      />
                      {/* Extended capstan crank peg */}
                      <rect
                        x="114.5"
                        y="6"
                        width="11"
                        height="22"
                        rx="5"
                        fill={isActive ? '#331115' : '#262225'}
                        stroke={isActive ? '#e53945' : '#686266'}
                        strokeWidth="1.5"
                      />
                      {/* Forged iron spoke rivet (active spoke glows crimson) */}
                      <circle
                        cx="120"
                        cy="56"
                        r="6.5"
                        fill={isActive ? '#9e111b' : '#161417'}
                        stroke={isActive ? '#e53945' : '#686266'}
                        strokeWidth="1.5"
                      />
                      <circle
                        cx="120"
                        cy="56"
                        r="2"
                        fill={isActive ? '#f2eff0' : '#a8a2a6'}
                      />
                    </g>
                  );
                })}

                {/* Flat stepped forged-iron outer rim */}
                <circle
                  cx="120"
                  cy="120"
                  r="86"
                  fill="none"
                  stroke="#272326"
                  strokeWidth="12"
                />
                <circle
                  cx="120"
                  cy="120"
                  r="91"
                  fill="none"
                  stroke="#686266"
                  strokeWidth="1.4"
                />
                <circle
                  cx="120"
                  cy="120"
                  r="80.5"
                  fill="none"
                  stroke="#9e111b"
                  strokeWidth="1.6"
                />
              </g>

              {/* Fixed Forged-Iron Center Axle Cap (solid hardware, zero decorative numerals) */}
              <circle
                cx="120"
                cy="120"
                r="26"
                fill="#161417"
                stroke="#686266"
                strokeWidth="2"
              />
              <circle
                cx="120"
                cy="120"
                r="17"
                fill="#221e21"
                stroke="#9e111b"
                strokeWidth="1.5"
              />
              <polygon
                points="120,111 128,115.5 128,124.5 120,129 112,124.5 112,115.5"
                fill="#121013"
                stroke="#686266"
                strokeWidth="1.2"
              />

              {/* Fixed 12 o'clock Striker Pawl */}
              <g ref={pawlRef} transform="rotate(0 120 14)">
                <polygon
                  points="114,4 126,4 120,25"
                  fill="#9e111b"
                  stroke="#f2eff0"
                  strokeWidth="0.9"
                />
                <circle cx="120" cy="10" r="2.8" fill="#161417" stroke="#a8a2a6" strokeWidth="1" />
              </g>
            </svg>
          </div>

          <span
            ref={cwCueRef}
            className="wheel-cue pointer-events-none select-none font-mono text-lg sm:text-xl"
            style={{ opacity: 0.78 }}
            aria-hidden="true"
          >
            ↻
          </span>
        </div>
      </div>

      {/* Bottom Metadata (no middot pills, no remounting @keyframes) + Concrete CTA + 44px Mechanical Notches */}
      <footer className="relative z-30 flex shrink-0 flex-col items-center gap-2.5 pt-1 text-center">
        <div className="flex w-full max-w-md flex-col items-center gap-2.5">
          <div className="space-y-0.5">
            <h3
              className="font-display text-xl sm:text-2xl tracking-[0.04em] leading-none"
              style={{ color: 'var(--text)' }}
            >
              {activeProject.title}
            </h3>
            <p
              className="font-mono text-xs sm:text-sm"
              style={{ color: 'var(--text-muted)' }}
            >
              {activeProject.subtitle}
            </p>
          </div>

          <a
            href={activeProject.url}
            target="_blank"
            rel="noreferrer"
            className="hud-btn crypt-cta inline-flex min-h-[44px] min-w-[206px] items-center justify-center gap-2 rounded-full px-6 font-mono text-xs sm:text-sm font-semibold tracking-[0.08em]"
          >
            <span>Open {activeProject.title.toLowerCase()}</span>
            <span aria-hidden="true">↗</span>
          </a>
        </div>

        {/* 5 Accessible 44x44px Mechanical Position Notches (zero decorative numbering) */}
        <div className="flex items-center gap-1" role="tablist" aria-label="Select project">
          {PROJECTS.map((p, idx) => {
            const active = idx === activeIndex;
            return (
              <button
                key={p.id}
                type="button"
                role="tab"
                aria-selected={active}
                aria-current={active ? 'true' : undefined}
                aria-label={p.title}
                onClick={() => jumpToProject(idx)}
                className="notch-btn hud-btn flex h-11 w-11 items-center justify-center rounded-full"
              >
                <span
                  className="notch-bar block h-1 w-5 rounded-full transition-colors duration-150"
                  style={{
                    backgroundColor: active ? 'var(--accent-ink)' : 'var(--line)',
                  }}
                />
              </button>
            );
          })}
        </div>
      </footer>
    </div>
  );
};
