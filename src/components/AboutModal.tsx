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
      const timer = window.setTimeout(() => setMounted(false), 240);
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
        visible ? 'opacity-100 scale-100' : 'opacity-0 scale-[0.97]'
      }`}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close about"
        className="hud-btn crypt-surface-btn fixed right-5 flex h-11 w-11 items-center justify-center rounded-full font-mono text-sm"
        style={{ top: 'max(1.25rem, env(safe-area-inset-top, 0px))' }}
      >
        ✕
      </button>

      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-w-md flex-col items-center"
      >
        <h2
          className="font-mono text-3xl sm:text-4xl font-bold tracking-[-0.02em]"
          style={{ color: 'var(--text)' }}
        >
          {SITE_CONFIG.aboutText}
        </h2>

        <div className="mt-10">
          <a
            href={SITE_CONFIG.telegramUrl}
            target="_blank"
            rel="noreferrer"
            className="hud-btn crypt-cta inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full px-8 font-mono text-sm font-semibold tracking-[0.06em]"
          >
            <span>Message on Telegram</span>
            <span aria-hidden="true">↗</span>
          </a>
        </div>
      </div>
    </div>
  );
};
