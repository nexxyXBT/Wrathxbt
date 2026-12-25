import React, { useEffect, useState } from 'react';
import { SITE_CONFIG } from '../config';

interface AboutModalProps {
  open: boolean;
  onClose: () => void;
}

export const AboutModal: React.FC<AboutModalProps> = ({ open, onClose }) => {
  const [mounted, setMounted] = useState(open);
  const [visible, setVisible] = useState(false);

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

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!mounted) return null;

  return (
    <div
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="About WRATHXBT"
      className={`void-overlay crypt-void fixed inset-0 z-40 flex flex-col items-center justify-center p-6 text-center ${
        visible ? 'opacity-100 scale-100' : 'opacity-0 scale-[0.985]'
      }`}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close about"
        className="hud-btn crypt-nav-btn fixed right-5 top-5 flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-black/40 font-mono text-sm text-neutral-200"
        style={{ top: 'max(1.25rem, env(safe-area-inset-top, 0px))' }}
      >
        ✕
      </button>

      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-w-md flex-col items-center"
      >
        <p className="font-mono text-xs font-semibold tracking-[0.28em] text-red-400/75 uppercase mb-6">
          ABOUT
        </p>

        <p className="font-mono text-3xl sm:text-4xl font-bold tracking-[-0.01em] text-neutral-100">
          {SITE_CONFIG.aboutText}
          <span className="animate-cursor ml-1.5 inline-block h-8 w-2.5 align-middle bg-[#a8111c]" />
        </p>

        <div className="mt-10">
          <a
            href={SITE_CONFIG.telegramUrl}
            target="_blank"
            rel="noreferrer"
            className="hud-btn crypt-cta inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full border border-red-400/25 bg-[#8a0b14] px-8 font-mono text-xs sm:text-sm font-bold tracking-[0.2em] text-white shadow-[0_10px_28px_rgba(110,8,16,0.5)]"
          >
            <span>TELEGRAM</span>
            <span aria-hidden="true">↗</span>
          </a>
        </div>
      </div>
    </div>
  );
};
