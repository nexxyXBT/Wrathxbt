import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BleedingEyes, GazeTarget } from './components/BleedingEyes';
import { ArchiveDrawer } from './components/ArchiveDrawer';
import { AboutModal } from './components/AboutModal';
import { SkullGate } from './components/SkullGate';
import { SITE_CONFIG } from './config';
import { WrathVoiceEngine, WrathVoicePayload } from './lib/wrathAudio';

type ActivePanel = 'none' | 'archive' | 'about';

const VOICE_INTERVAL_MS = 6000;

export const App: React.FC = () => {
  const [entered, setEntered] = useState(false);
  const [panel, setPanel] = useState<ActivePanel>('none');
  const [lockTarget, setLockTarget] = useState<GazeTarget | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [whisperText, setWhisperText] = useState<string>('');

  const coffinRef = useRef<HTMLButtonElement | null>(null);
  const engineRef = useRef<WrathVoiceEngine | null>(null);
  const nextPayloadRef = useRef<WrathVoicePayload | null>(null);
  const historyRef = useRef<WrathVoicePayload[]>([]);
  const timerRef = useRef<number | null>(null);
  const isFetchingRef = useRef(false);
  const isSpeakingRef = useRef(false);
  const activeSessionRef = useRef(false);
  const mountedRef = useRef(true);

  const clearVoiceTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  /** Prefetch next fresh Gemini + Deepgram voice line in the background */
  const prefetchNext = useCallback(async () => {
    const engine = engineRef.current;
    if (!engine || isFetchingRef.current) return;
    isFetchingRef.current = true;
    try {
      const payload = await engine.fetchVoice();
      if (!mountedRef.current) return;
      nextPayloadRef.current = payload;
      if (payload.audioBase64) {
        historyRef.current = [...historyRef.current.slice(-5), payload];
      }
    } catch {
      // Fallback to a cached spoken payload if network/API hiccups
      if (historyRef.current.length > 0 && !nextPayloadRef.current) {
        const idx = Math.floor(Math.random() * historyRef.current.length);
        nextPayloadRef.current = historyRef.current[idx];
      }
    } finally {
      isFetchingRef.current = false;
    }
  }, []);

  /** Speak one line, then wait 6 seconds before speaking the next */
  const speakCycle = useCallback(async () => {
    if (!mountedRef.current || !activeSessionRef.current) return;
    if (document.hidden || isSpeakingRef.current) return;

    const engine = engineRef.current;
    if (!engine) return;

    let payload = nextPayloadRef.current;
    nextPayloadRef.current = null;

    if (!payload) {
      await prefetchNext();
      payload = nextPayloadRef.current;
      nextPayloadRef.current = null;
    }

    if (!payload || !mountedRef.current || !activeSessionRef.current || document.hidden) {
      // Retry in 6s if still active
      clearVoiceTimer();
      timerRef.current = window.setTimeout(() => {
        void speakCycle();
      }, VOICE_INTERVAL_MS);
      return;
    }

    isSpeakingRef.current = true;
    setWhisperText(payload.text);
    setIsSpeaking(true);

    // Immediately prefetch the next line while this one plays so the 6s cadence stays crisp
    void prefetchNext();

    const started = await engine.playPayload(payload, () => {
      if (!mountedRef.current) return;
      isSpeakingRef.current = false;
      setIsSpeaking(false);

      if (activeSessionRef.current && !document.hidden) {
        clearVoiceTimer();
        timerRef.current = window.setTimeout(() => {
          void speakCycle();
        }, VOICE_INTERVAL_MS);
      }
    });

    if (!started && mountedRef.current) {
      isSpeakingRef.current = false;
      setIsSpeaking(false);
    }
  }, [clearVoiceTimer, prefetchNext]);

  // Initialize engine & prefetch the first greeting while the Skull Gate is on screen
  useEffect(() => {
    mountedRef.current = true;
    const engine = new WrathVoiceEngine();
    engineRef.current = engine;

    void prefetchNext();

    const handleVisibility = () => {
      if (!activeSessionRef.current) return;
      if (document.hidden) {
        clearVoiceTimer();
        engine.stop();
        isSpeakingRef.current = false;
        setIsSpeaking(false);
      } else {
        clearVoiceTimer();
        timerRef.current = window.setTimeout(() => {
          void speakCycle();
        }, 1200);
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      mountedRef.current = false;
      activeSessionRef.current = false;
      clearVoiceTimer();
      document.removeEventListener('visibilitychange', handleVisibility);
      engine.stop();
    };
  }, [clearVoiceTimer, prefetchNext, speakCycle]);

  // Called synchronously when the user taps/clicks the Skull Gate
  const handleSkullBreakStart = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    activeSessionRef.current = true;

    // Permanently unlock Chrome/Safari AudioContext on this exact user tap
    void engine.unlock().then(() => {
      engine.playSkullShatter();
    });

    // Speak the first prefetched WRATH greeting right as the shards clear
    clearVoiceTimer();
    timerRef.current = window.setTimeout(() => {
      void speakCycle();
    }, 420);
  }, [clearVoiceTimer, speakCycle]);

  const handleSkullBreakComplete = useCallback(() => {
    setEntered(true);
  }, []);

  return (
    <main className="wrath-bg safe-shell relative flex w-full flex-col items-center justify-between overflow-hidden">
      {/* TOP: ONLY WRATHXBT (zero overlapping audio pill!) + fleeting spoken whisper */}
      <header
        className={`relative z-10 flex flex-col items-center text-center ${
          entered ? 'hero-support' : 'opacity-0'
        }`}
        style={{ '--delay': '40ms' } as React.CSSProperties}
      >
        <h1 className="wrath-slash font-display text-[clamp(2.85rem,7vw,5rem)]">
          {SITE_CONFIG.brand}
        </h1>

        <p
          aria-live="polite"
          className={`mt-2 min-h-[1.35rem] max-w-md px-4 font-mono text-xs sm:text-sm italic tracking-[0.02em] transition-opacity duration-300 ${
            isSpeaking && whisperText ? 'opacity-100' : 'opacity-0'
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
          dimmed={panel !== 'none' || !entered}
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
          className={`coffin-trigger relative z-10 flex w-[clamp(144px,24vh,204px)] aspect-[640/980] items-center justify-center rounded-sm ${
            entered ? 'hero-support' : 'opacity-0 pointer-events-none'
          } ${panel !== 'none' ? 'opacity-20 pointer-events-none' : ''}`}
          style={{ '--delay': '90ms' } as React.CSSProperties}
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
            className="coffin-label pointer-events-none relative z-10 font-display text-[clamp(1.05rem,2.2vh,1.45rem)] tracking-[0.04em]"
            style={{
              textShadow: '0 2px 8px rgba(0, 0, 0, 0.98)',
            }}
          >
            {SITE_CONFIG.coffinLabel}
          </span>
        </button>
      </section>

      {/* BOTTOM: ONLY ABOUT */}
      <footer
        className={`relative z-30 text-center ${entered ? 'hero-support' : 'opacity-0'}`}
        style={{ '--delay': '130ms' } as React.CSSProperties}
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

      {/* SKULL ENTRY GATE (bypasses Chrome autoplay block, shatters on tap) */}
      {!entered && (
        <SkullGate
          onBreakStart={handleSkullBreakStart}
          onBreakComplete={handleSkullBreakComplete}
        />
      )}
    </main>
  );
};

export default App;
