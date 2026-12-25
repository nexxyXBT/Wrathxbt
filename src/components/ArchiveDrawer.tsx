import React, { useCallback, useEffect, useRef, useState } from 'react';
import { PROJECTS, ProjectItem } from '../data/projects';

interface ArchiveDrawerProps {
  open: boolean;
  onClose: () => void;
}

function project(initialVelocityPxPerSec: number, decelerationRate = 0.998): number {
  return ((initialVelocityPxPerSec / 1000) * decelerationRate) / (1 - decelerationRate);
}

function rubberband(overshoot: number, dimension: number, constant = 0.55): number {
  return (overshoot * dimension * constant) / (dimension + constant * Math.abs(overshoot));
}

export const ArchiveDrawer: React.FC<ArchiveDrawerProps> = ({ open, onClose }) => {
  const [mounted, setMounted] = useState(open);
  const [visible, setVisible] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const overlayRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<Array<HTMLDivElement | null>>([]);

  // Continuous carousel spring state (direct DOM transform writes, 0 React re-renders per frame)
  const springRef = useRef({
    pos: 0,
    vel: 0,
    target: 0,
    isDragging: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    startPos: 0,
    dragLockedAxis: null as 'x' | 'y' | null,
    moved: false,
    samples: [] as Array<{ x: number; t: number }>,
    lastWheelAt: 0,
  });

  // Vertical swipe-down-to-dismiss on top header area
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
      const timer = window.setTimeout(() => setMounted(false), 300);
      return () => window.clearTimeout(timer);
    }
  }, [open]);

  const snapTo = useCallback((idx: number, withVel = 0) => {
    const clamped = Math.max(0, Math.min(PROJECTS.length - 1, idx));
    springRef.current.target = clamped;
    if (withVel !== 0) {
      springRef.current.vel = withVel;
    }
    setActiveIndex(clamped);
  }, []);

  // PC keyboard support (Left / Right / Enter / Esc)
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        snapTo(springRef.current.target + 1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        snapTo(springRef.current.target - 1);
      } else if (e.key === 'Enter') {
        const current = PROJECTS[Math.round(springRef.current.target)];
        if (current) {
          window.open(current.url, '_blank', 'noopener,noreferrer');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose, snapTo]);

  // Critically damped spring loop for the floating coffins
  useEffect(() => {
    if (!mounted) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    let rafId = 0;
    let lastTime = performance.now();

    const applyCardTransforms = (pos: number) => {
      const stageWidth = stageRef.current?.clientWidth || window.innerWidth;
      const isDesktop = window.innerWidth >= 768;
      const spacing = isDesktop
        ? Math.min(310, stageWidth * 0.27)
        : Math.min(242, stageWidth * 0.64);

      for (let i = 0; i < PROJECTS.length; i++) {
        const el = cardRefs.current[i];
        if (!el) continue;

        const d = i - pos;
        const absD = Math.abs(d);
        const tx = d * spacing;
        const ty = Math.min(34, absD * 16);
        const scale = Math.max(0.7, 1 - absD * (isDesktop ? 0.16 : 0.19));
        const opacity = Math.max(0, 1 - absD * (isDesktop ? 0.4 : 0.62));
        const bright = Math.max(0.42, 1 - absD * 0.4);

        el.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
        el.style.opacity = opacity.toFixed(3);
        el.style.filter = `brightness(${bright.toFixed(2)})`;
        el.style.zIndex = String(20 - Math.round(absD * 5));
        el.style.pointerEvents = absD < 1.65 ? 'auto' : 'none';
      }
    };

    applyCardTransforms(springRef.current.pos);

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      const s = springRef.current;

      if (!s.isDragging) {
        if (mq.matches) {
          s.pos = s.target;
          s.vel = 0;
        } else {
          const omega = 18.5;
          const x = s.pos - s.target;
          const accel = -omega * omega * x - 2 * omega * s.vel;
          s.vel += accel * dt;
          s.pos += s.vel * dt;

          if (Math.abs(x) < 0.001 && Math.abs(s.vel) < 0.001) {
            s.pos = s.target;
            s.vel = 0;
          }
        }
      }

      applyCardTransforms(s.pos);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [mounted]);

  const onStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const s = springRef.current;
    s.isDragging = true;
    s.pointerId = e.pointerId;
    s.startX = e.clientX;
    s.startY = e.clientY;
    s.startPos = s.pos;
    s.vel = 0;
    s.moved = false;
    s.dragLockedAxis = null;
    s.samples = [{ x: e.clientX, t: performance.now() }];
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = springRef.current;
    if (!s.isDragging || e.pointerId !== s.pointerId) return;

    const dx = e.clientX - s.startX;
    const dy = e.clientY - s.startY;

    if (!s.dragLockedAxis && (Math.abs(dx) > 6 || Math.abs(dy) > 6)) {
      s.dragLockedAxis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
    }
    if (s.dragLockedAxis === 'y') return;

    if (Math.abs(dx) > 6) s.moved = true;

    const stageWidth = stageRef.current?.clientWidth || window.innerWidth;
    const isDesktop = window.innerWidth >= 768;
    const spacing = isDesktop
      ? Math.min(310, stageWidth * 0.27)
      : Math.min(242, stageWidth * 0.64);

    let rawPos = s.startPos - dx / spacing;
    const maxIdx = PROJECTS.length - 1;

    if (rawPos < 0) {
      rawPos = -rubberband(-rawPos * spacing, spacing, 0.55) / spacing;
    } else if (rawPos > maxIdx) {
      rawPos = maxIdx + rubberband((rawPos - maxIdx) * spacing, spacing, 0.55) / spacing;
    }

    s.pos = rawPos;

    const now = performance.now();
    s.samples.push({ x: e.clientX, t: now });
    while (s.samples.length > 2 && now - s.samples[0].t > 90) {
      s.samples.shift();
    }
  };

  const onStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = springRef.current;
    if (!s.isDragging || e.pointerId !== s.pointerId) return;
    s.isDragging = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    const stageWidth = stageRef.current?.clientWidth || window.innerWidth;
    const isDesktop = window.innerWidth >= 768;
    const spacing = isDesktop
      ? Math.min(310, stageWidth * 0.27)
      : Math.min(242, stageWidth * 0.64);

    let vxPxPerSec = 0;
    if (s.samples.length >= 2) {
      const first = s.samples[0];
      const last = s.samples[s.samples.length - 1];
      const dtSec = Math.max(0.008, (last.t - first.t) / 1000);
      vxPxPerSec = (last.x - first.x) / dtSec;
    }

    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (mq.matches) {
      snapTo(Math.round(s.pos));
      return;
    }

    const projectedDx = project(vxPxPerSec, 0.996);
    const projectedIndex = s.pos - projectedDx / spacing;
    const rawTarget = Math.round(projectedIndex);
    const baseIdx = Math.round(s.startPos);
    const bounded = Math.max(baseIdx - 2, Math.min(baseIdx + 2, rawTarget));
    const finalTarget = Math.max(0, Math.min(PROJECTS.length - 1, bounded));

    const velIndexPerSec = Math.max(-12, Math.min(12, -vxPxPerSec / spacing));
    snapTo(finalTarget, velIndexPerSec);
  };

  const onStageWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (Math.abs(delta) < 14) return;
    const now = performance.now();
    if (now - springRef.current.lastWheelAt < 260) return;
    springRef.current.lastWheelAt = now;
    snapTo(springRef.current.target + (delta > 0 ? 1 : -1));
  };

  // Swipe-down gesture on top zone to dismiss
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
    if (springRef.current.moved) return;
    if (idx !== activeIndex) {
      snapTo(idx);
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
      aria-label="Projects Crypt"
      className={`void-overlay crypt-void fixed inset-0 z-40 flex flex-col justify-between overflow-hidden ${
        visible ? 'opacity-100 scale-100' : 'opacity-0 scale-[0.985]'
      }`}
      style={{
        paddingTop: 'max(1.25rem, env(safe-area-inset-top, 0px))',
        paddingBottom: 'max(1.5rem, env(safe-area-inset-bottom, 0px))',
        paddingLeft: 'max(1.25rem, env(safe-area-inset-left, 0px))',
        paddingRight: 'max(1.25rem, env(safe-area-inset-right, 0px))',
      }}
    >
      {/* Borderless Top Bar (Swipe-down dismissable) */}
      <header
        onPointerDown={onTopPointerDown}
        onPointerMove={onTopPointerMove}
        onPointerUp={onTopPointerUp}
        onPointerCancel={onTopPointerUp}
        className="drag-handle relative z-30 mx-auto flex w-full max-w-5xl items-center justify-between px-1 py-1"
        style={{ touchAction: 'pan-x' }}
      >
        <div className="flex items-baseline gap-3">
          <h2 className="font-display text-3xl sm:text-4xl tracking-[0.02em] text-neutral-100 leading-none">
            PROJECTS
          </h2>
          <span className="font-mono text-xs sm:text-sm font-semibold tracking-[0.2em] text-red-400/80">
            {activeProject.roman} / V
          </span>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close projects"
          className="hud-btn crypt-nav-btn flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-black/40 font-mono text-sm text-neutral-200"
        >
          ✕
        </button>
      </header>

      {/* Full-Bleed Edge-to-Edge Floating Coffins Stage (NO square frame!) */}
      <div
        ref={stageRef}
        onPointerDown={onStagePointerDown}
        onPointerMove={onStagePointerMove}
        onPointerUp={onStagePointerUp}
        onPointerCancel={onStagePointerUp}
        onWheel={onStageWheel}
        className="no-select relative flex flex-1 cursor-grab items-center justify-center overflow-hidden active:cursor-grabbing"
        style={{ touchAction: 'pan-y' }}
      >
        {/* Subtle crimson ambient glow directly behind the hero coffin */}
        <div
          className="pointer-events-none absolute left-1/2 top-1/2 h-[340px] w-[340px] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-60 md:h-[440px] md:w-[440px]"
          style={{
            background:
              'radial-gradient(circle, rgba(145, 10, 20, 0.32) 0%, rgba(70, 4, 10, 0.1) 48%, rgba(0, 0, 0, 0) 72%)',
          }}
          aria-hidden="true"
        />

        {/* Soft edge fades into full-screen darkness */}
        <div
          className="pointer-events-none absolute inset-y-0 left-0 z-30 w-10 bg-gradient-to-r from-[#050001] to-transparent md:w-28"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute inset-y-0 right-0 z-30 w-10 bg-gradient-to-l from-[#050001] to-transparent md:w-28"
          aria-hidden="true"
        />

        {/* Floating Prev / Next Controls (Desktop & wide screens) */}
        <button
          type="button"
          onClick={() => snapTo(activeIndex - 1)}
          disabled={activeIndex === 0}
          aria-label="Previous project"
          className="hud-btn crypt-nav-btn absolute left-4 md:left-8 z-30 hidden h-12 w-12 items-center justify-center rounded-full border border-white/15 bg-black/45 font-mono text-lg text-neutral-200 backdrop-blur-md disabled:opacity-20 sm:flex"
        >
          ←
        </button>

        <button
          type="button"
          onClick={() => snapTo(activeIndex + 1)}
          disabled={activeIndex === PROJECTS.length - 1}
          aria-label="Next project"
          className="hud-btn crypt-nav-btn absolute right-4 md:right-8 z-30 hidden h-12 w-12 items-center justify-center rounded-full border border-white/15 bg-black/45 font-mono text-lg text-neutral-200 backdrop-blur-md disabled:opacity-20 sm:flex"
        >
          →
        </button>

        {/* Sculptural Coffins Floating in Full Viewport */}
        {PROJECTS.map((project, idx) => {
          const isSingleLongWord = !project.title.includes(' ') && project.title.length >= 8;
          return (
            <div
              key={project.id}
              ref={(el) => {
                cardRefs.current[idx] = el;
              }}
              onClick={() => handleCoffinClick(idx, project)}
              role="button"
              tabIndex={idx === activeIndex ? 0 : -1}
              aria-label={
                idx === activeIndex
                  ? `Open ${project.title}`
                  : `Focus ${project.title}`
              }
              className="absolute flex w-[clamp(224px,52vw,290px)] md:w-[clamp(250px,38vh,310px)] aspect-[640/980] cursor-pointer items-center justify-center will-change-transform focus:outline-none"
            >
              <img
                src="/assets/coffin.png"
                alt=""
                draggable={false}
                className="pointer-events-none h-full w-full object-contain drop-shadow-[0_28px_46px_rgba(0,0,0,0.95)]"
              />

              <div className="pointer-events-none absolute top-[36.5%] bottom-[35.5%] left-[27%] right-[27%] flex flex-col items-center justify-center gap-1.5 text-center">
                <span className="font-mono text-[11px] font-semibold tracking-[0.26em] text-[#8d1720]">
                  {project.roman}
                </span>
                <h3
                  className={`font-display uppercase leading-[1.03] text-[#d61a26] ${
                    isSingleLongWord
                      ? 'text-[clamp(1.35rem,4vw,1.85rem)] tracking-[-0.015em]'
                      : 'text-[clamp(1.65rem,4.8vw,2.25rem)] tracking-[0.02em]'
                  }`}
                  style={{
                    textShadow:
                      '0 2px 10px rgba(0, 0, 0, 0.98), 0 0 16px rgba(135, 10, 20, 0.35)',
                  }}
                >
                  {project.title}
                </h3>
              </div>
            </div>
          );
        })}
      </div>

      {/* Borderless Bottom Metadata & Roman Rail */}
      <footer className="relative z-30 flex flex-col items-center gap-4 pt-2 text-center">
        <div
          key={activeProject.id}
          className="meta-swap flex w-full max-w-md flex-col items-center gap-3.5"
        >
          <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 font-mono text-xs sm:text-sm text-neutral-300">
            <span>{activeProject.subtitle}</span>
            <span className="text-red-500/50">•</span>
            <span className="text-red-300/80">{activeProject.domain}</span>
          </div>

          <a
            href={activeProject.url}
            target="_blank"
            rel="noreferrer"
            className="hud-btn crypt-cta inline-flex min-h-[46px] min-w-[216px] items-center justify-center gap-2 rounded-full border border-red-400/25 bg-[#8a0b14] px-7 font-mono text-xs sm:text-sm font-bold tracking-[0.18em] text-white shadow-[0_10px_28px_rgba(110,8,16,0.5)]"
          >
            <span>ENTER PROJECT</span>
            <span aria-hidden="true">↗</span>
          </a>
        </div>

        <div className="flex items-center gap-1.5" role="tablist" aria-label="Select project">
          {PROJECTS.map((p, idx) => {
            const active = idx === activeIndex;
            return (
              <button
                key={p.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => snapTo(idx)}
                className={`hud-btn flex h-9 min-w-[40px] items-center justify-center rounded-full px-2.5 font-mono text-xs font-semibold tracking-[0.14em] ${
                  active
                    ? 'bg-red-900/55 text-red-100 border border-red-400/35'
                    : 'text-neutral-500 hover:text-neutral-200 border border-transparent'
                }`}
              >
                {p.roman}
              </button>
            );
          })}
        </div>
      </footer>
    </div>
  );
};
