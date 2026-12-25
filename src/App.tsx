import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BleedingEyes, GazeTarget } from './components/BleedingEyes';
import { ArchiveDrawer } from './components/ArchiveDrawer';
import { AboutModal } from './components/AboutModal';
import { SITE_CONFIG } from './config';
import { WrathVoiceEngine, WrathVoicePayload } from './lib/wrathAudio';

type ActivePanel = 'none' | 'archive' | 'about';
type VoiceState = 'loading' | 'armed' | 'speaking' | 'idle' | 'muted';

export const App: React.FC = () => {
  const [panel, setPanel] = useState<ActivePanel>('none');
  const [lockTarget, setLockTarget] = useState<GazeTarget | null>(null);
  const [voiceState, setVoiceState] = useState<VoiceState>('loading');
  const [whisperText, setWhisperText] = useState<string>('');

  const coffinRef = useRef<HTMLButtonElement | null>(null);
  const engineRef = useRef<WrathVoiceEngine | null>(null);
  const payloadRef = useRef<WrathVoicePayload | null>(null);
  const mutedRef = useRef(false);
  const hasSpokenRef = useRef(false);

  const speakNow = useCallback(async (payload: WrathVoicePayload) => {
    if (mutedRef.current) return false;
    const engine = engineRef.current;
    if (!engine) return false;

    const started = await engine.playPayload(payload, () => {
      setVoiceState((prev) => (prev === 'muted' ? 'muted' : 'idle'));
    });

    if (started) {
      hasSpokenRef.current = true;
      setWhisperText(payload.text);
      setVoiceState('speaking');
    }
    return started;
  }, []);

  // Prefetch Gemini + Deepgram scary voice immediately on open; autoplay or unlock on first tap/key
  useEffect(() => {
    const engine = new WrathVoiceEngine();
    engineRef.current = engine;
    let cancelled = false;

    const unlockAndSpeak = async () => {
      if (cancelled || mutedRef.current || hasSpokenRef.current) return;
      if (!payloadRef.current) return;
      const ok = await speakNow(payloadRef.current);
      if (ok) {
        window.removeEventListener('pointerdown', unlockAndSpeak);
        window.removeEventListener('keydown', unlockAndSpeak);
      }
    };

    engine
      .fetchVoice()
      .then(async (payload) => {
        if (cancelled) return;
        payloadRef.current = payload;

        const started = await speakNow(payload);
        if (!started && !cancelled && !mutedRef.current) {
          setVoiceState('armed');
          window.addEventListener('pointerdown', unlockAndSpeak, { passive: true });
          window.addEventListener('keydown', unlockAndSpeak, { passive: true });
        }
      })
      .catch(() => {
        if (!cancelled) setVoiceState('idle');
      });

    return () => {
      cancelled = true;
      window.removeEventListener('pointerdown', unlockAndSpeak);
      window.removeEventListener('keydown', unlockAndSpeak);
      engine.stop();
    };
  }, [speakNow]);

  const handleVoiceToggle = async () => {
    const engine = engineRef.current;
    if (!engine) return;

    if (voiceState === 'speaking') {
      mutedRef.current = true;
      engine.stop();
      setVoiceState('muted');
      return;
    }

    mutedRef.current = false;

    if (voiceState === 'armed' && payloadRef.current) {
      await speakNow(payloadRef.current);
      return;
    }

    setVoiceState('loading');
    try {
      const fresh = await engine.fetchVoice();
      payloadRef.current = fresh;
      await speakNow(fresh);
    } catch {
      setVoiceState('idle');
    }
  };

  const voiceLabel =
    voiceState === 'speaking'
      ? 'Mute voice'
      : voiceState === 'armed'
        ? 'Sound'
        : voiceState === 'muted'
          ? 'Muted'
          : voiceState === 'loading'
            ? 'Loading'
            : 'Speak';

  return (
    <main className="wrath-bg safe-shell relative flex w-full flex-col items-center justify-between overflow-hidden">
      {/* Minimal Top-Right Sound Control (44px+ hit target, neutral iron surface, no infinite pulse) */}
      <button
        type="button"
        onClick={handleVoiceToggle}
        aria-pressed={voiceState === 'speaking'}
        aria-label={voiceState === 'speaking' ? 'Mute WRATH voice' : 'Play WRATH voice'}
        className="hud-btn crypt-surface-btn fixed right-4 z-30 flex h-11 items-center gap-2 rounded-full px-4 font-mono text-xs font-semibold tracking-[0.06em]"
        style={{ top: 'max(1.25rem, env(safe-area-inset-top, 0px))' }}
      >
        <span
          className="h-2 w-2 rounded-full transition-colors duration-150"
          style={{
            backgroundColor:
              voiceState === 'speaking'
                ? 'var(--accent-ink)'
                : voiceState === 'armed'
                  ? 'var(--text)'
                  : 'var(--line)',
          }}
          aria-hidden="true"
        />
        <span>{voiceLabel}</span>
      </button>

      {/* TOP: ONLY WRATHXBT (+ fleeting spoken whisper caption >= 12px) */}
      <header
        className="hero-support relative z-10 flex flex-col items-center text-center"
        style={{ '--delay': '60ms' } as React.CSSProperties}
      >
        <h1 className="wrath-slash font-display text-[clamp(2.85rem,7vw,5rem)]">
          {SITE_CONFIG.brand}
        </h1>

        <p
          aria-live="polite"
          className={`mt-2 min-h-[1.35rem] max-w-md px-4 font-mono text-xs sm:text-sm italic tracking-[0.02em] transition-opacity duration-300 ${
            voiceState === 'speaking' && whisperText ? 'opacity-100' : 'opacity-0'
          }`}
          style={{
            color: 'var(--text)',
            textShadow: '0 2px 10px rgba(0, 0, 0, 0.95)',
          }}
        >
          {whisperText}
        </p>
      </header>

      {/* CENTER: BLEEDING EYES + PROJECT COFFIN DIRECTLY BELOW THE BLOOD */}
      <section className="relative z-10 flex w-full flex-1 flex-col items-center justify-center gap-[clamp(1.1rem,3.2vh,2.4rem)]">
        <BleedingEyes
          lockTarget={lockTarget}
          coffinRef={coffinRef}
          dimmed={panel !== 'none'}
        />

        {/* Sculptural PROJECT Coffin positioned directly underneath where the blood drops */}
        <button
          ref={coffinRef}
          type="button"
          onClick={() => setPanel('archive')}
          onMouseEnter={() => setLockTarget({ x: 0, y: 0.72 })}
          onMouseLeave={() => setLockTarget(null)}
          onPointerDown={() => setLockTarget({ x: 0, y: 0.72 })}
          onPointerUp={() => setLockTarget(null)}
          className={`coffin-trigger hero-support relative z-10 flex w-[clamp(144px,24vh,204px)] aspect-[640/980] items-center justify-center rounded-sm ${
            panel !== 'none' ? 'opacity-20 pointer-events-none' : 'opacity-100'
          }`}
          style={{ '--delay': '110ms' } as React.CSSProperties}
          aria-label="Open Projects"
        >
          <img
            src="/assets/coffin.png"
            alt=""
            width={640}
            height={980}
            draggable={false}
            className="pointer-events-none absolute inset-0 h-full w-full object-contain drop-shadow-[0_22px_34px_rgba(0,0,0,0.92)]"
          />

          <span
            className="coffin-label pointer-events-none relative z-10 font-display text-[clamp(1.65rem,3.6vh,2.35rem)] tracking-[0.06em]"
            style={{
              textShadow: '0 2px 8px rgba(0, 0, 0, 0.98)',
            }}
          >
            {SITE_CONFIG.coffinLabel}
          </span>
        </button>
      </section>

      {/* BOTTOM: ONLY ABOUT (44px+ tap target, gated hover) */}
      <footer
        className="hero-support relative z-30 text-center"
        style={{ '--delay': '140ms' } as React.CSSProperties}
      >
        <button
          type="button"
          onClick={() => setPanel('about')}
          onMouseEnter={() => setLockTarget({ x: 0, y: 0.95 })}
          onMouseLeave={() => setLockTarget(null)}
          className="hud-btn hero-about-btn min-h-[44px] rounded-full px-6 font-mono text-base sm:text-lg font-bold tracking-[0.22em]"
          style={{ textShadow: '0 2px 10px rgba(0, 0, 0, 0.95)' }}
        >
          ABOUT
        </button>
      </footer>

      {/* FULL-BLEED BORDERLESS OVERLAYS */}
      <ArchiveDrawer open={panel === 'archive'} onClose={() => setPanel('none')} />
      <AboutModal open={panel === 'about'} onClose={() => setPanel('none')} />
    </main>
  );
};

export default App;
