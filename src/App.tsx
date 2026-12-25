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

        // Try speaking immediately on open (succeeds if browser allows autoplay)
        const started = await speakNow(payload);
        if (!started && !cancelled && !mutedRef.current) {
          // Arm instant unlock on first tap / click / keypress anywhere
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

  // Top-right sound button: tap to play/replay a fresh Gemini+Deepgram whisper, or stop if speaking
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

    // If armed with prefetched greeting, play it immediately on this tap
    if (voiceState === 'armed' && payloadRef.current) {
      await speakNow(payloadRef.current);
      return;
    }

    // Otherwise fetch a fresh Gemini + Deepgram scary line and speak
    setVoiceState('loading');
    try {
      const fresh = await engine.fetchVoice();
      payloadRef.current = fresh;
      await speakNow(fresh);
    } catch {
      setVoiceState('idle');
    }
  };

  return (
    <main className="wrath-bg safe-shell relative flex w-full flex-col items-center justify-between overflow-hidden">
      {/* Minimal Top-Right Sound Control (44x44px hit target) */}
      <button
        type="button"
        onClick={handleVoiceToggle}
        aria-label={
          voiceState === 'speaking'
            ? 'Mute WRATH voice'
            : voiceState === 'armed'
              ? 'Enable WRATH voice'
              : 'Speak WRATH voice'
        }
        className="hud-btn fixed right-4 z-30 flex h-11 items-center gap-2 rounded-full border border-red-400/20 bg-black/45 px-3.5 font-mono text-[11px] font-semibold tracking-[0.16em] text-red-100/85 backdrop-blur-md"
        style={{ top: 'max(1.25rem, env(safe-area-inset-top, 0px))' }}
      >
        <span
          className={`h-2 w-2 rounded-full ${
            voiceState === 'speaking'
              ? 'voice-dot bg-red-500 shadow-[0_0_10px_rgba(239,68,68,0.95)]'
              : voiceState === 'armed'
                ? 'voice-dot bg-red-400/80'
                : voiceState === 'muted'
                  ? 'bg-neutral-600'
                  : 'bg-red-800'
          }`}
        />
        <span>
          {voiceState === 'speaking'
            ? 'VOICE'
            : voiceState === 'armed'
              ? 'SOUND'
              : voiceState === 'muted'
                ? 'MUTED'
                : voiceState === 'loading'
                  ? '...'
                  : 'SPEAK'}
        </span>
      </button>

      {/* TOP: ONLY WRATHXBT (+ fleeting whisper subtitle while WRATH speaks) */}
      <header
        className="hero-support relative z-10 flex flex-col items-center text-center"
        style={{ '--delay': '90ms' } as React.CSSProperties}
      >
        <h1 className="wrath-slash font-display text-[clamp(2.85rem,7vw,5rem)] text-neutral-100">
          {SITE_CONFIG.brand}
        </h1>

        <p
          aria-live="polite"
          className={`mt-2 min-h-[1.25rem] max-w-md px-4 font-mono text-[11px] sm:text-xs italic tracking-[0.06em] text-red-200/75 transition-opacity duration-500 ${
            voiceState === 'speaking' && whisperText ? 'opacity-100' : 'opacity-0'
          }`}
          style={{ textShadow: '0 2px 10px rgba(0,0,0,0.95)' }}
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
          className={`coffin-trigger hero-support group relative z-10 flex w-[clamp(144px,24vh,204px)] aspect-[640/980] items-center justify-center focus:outline-none ${
            panel !== 'none' ? 'opacity-20 pointer-events-none' : 'opacity-100'
          }`}
          style={{ '--delay': '170ms' } as React.CSSProperties}
          aria-label="Open Projects"
        >
          <img
            src="/assets/coffin.png"
            alt=""
            draggable={false}
            className="pointer-events-none absolute inset-0 h-full w-full object-contain drop-shadow-[0_22px_34px_rgba(0,0,0,0.92)]"
          />

          <span
            className="pointer-events-none relative z-10 font-display text-[clamp(1.65rem,3.6vh,2.35rem)] tracking-[0.06em] text-[#b3101b] transition-colors duration-200 group-hover:text-[#d61a26]"
            style={{
              textShadow: '0 2px 8px rgba(0, 0, 0, 0.98), 0 0 14px rgba(105, 6, 14, 0.55)',
            }}
          >
            {SITE_CONFIG.coffinLabel}
          </span>
        </button>
      </section>

      {/* BOTTOM: ONLY ABOUT */}
      <footer
        className="hero-support relative z-30 text-center"
        style={{ '--delay': '230ms' } as React.CSSProperties}
      >
        <button
          type="button"
          onClick={() => setPanel('about')}
          onMouseEnter={() => setLockTarget({ x: 0, y: 0.95 })}
          onMouseLeave={() => setLockTarget(null)}
          className="hud-btn min-h-[44px] px-6 font-mono text-base sm:text-lg font-bold tracking-[0.26em] text-neutral-200 hover:text-[#d61a26]"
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
