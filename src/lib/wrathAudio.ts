export interface WrathVoicePayload {
  text: string;
  audioBase64: string | null;
  mimeType: string | null;
  provider?: {
    gemini: boolean;
    deepgram: boolean;
    voice: string;
  };
}

function base64ToArrayBuffer(b64: string): ArrayBuffer {
  const binary = atob(b64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

/** Synthesize a dark stone-crypt reverb impulse response procedurally */
function createCryptImpulse(ctx: AudioContext, duration = 2.4, decay = 2.8): AudioBuffer {
  const rate = ctx.sampleRate;
  const length = Math.floor(rate * duration);
  const impulse = ctx.createBuffer(2, length, rate);

  for (let ch = 0; ch < 2; ch++) {
    const channelData = impulse.getChannelData(ch);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const env = Math.pow(1 - i / length, decay);
      // One-pole low-pass filtered noise so the crypt echo sounds dark & cavernous, not bright
      const white = Math.random() * 2 - 1;
      last = last * 0.72 + white * 0.28;
      channelData[i] = last * env;
    }
  }
  return impulse;
}

/** Subtle analog grit saturation curve */
function createGritCurve(amount = 18): Float32Array<ArrayBuffer> {
  const samples = 1024;
  const buffer = new ArrayBuffer(samples * 4);
  const curve = new Float32Array(buffer);
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / samples - 1;
    curve[i] = ((3 + amount) * x * 20 * (Math.PI / 180)) / (Math.PI + amount * Math.abs(x));
  }
  return curve;
}

export class WrathVoiceEngine {
  private ctx: AudioContext | null = null;
  private activeNodes: AudioNode[] = [];

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    return this.ctx;
  }

  public stop(): void {
    for (const node of this.activeNodes) {
      try {
        if ('stop' in node && typeof (node as AudioScheduledSourceNode).stop === 'function') {
          (node as AudioScheduledSourceNode).stop();
        }
        node.disconnect();
      } catch {
        // Ignore already-stopped nodes
      }
    }
    this.activeNodes = [];
  }

  public async fetchVoice(): Promise<WrathVoicePayload> {
    const res = await fetch('/api/wrath-voice', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });
    if (!res.ok) {
      throw new Error(`Voice endpoint failed (${res.status})`);
    }
    return (await res.json()) as WrathVoicePayload;
  }

  /**
   * Plays the Deepgram audio through a scary demonic FX chain (low pitch + sub-octave shadow + crypt reverb).
   * Returns true if playback started immediately, or false if the browser blocked autoplay.
   */
  public async playPayload(
    payload: WrathVoicePayload,
    onEnded?: () => void
  ): Promise<boolean> {
    const ctx = this.ensureContext();

    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        return false;
      }
    }

    if ((ctx.state as string) !== 'running') {
      return false;
    }

    this.stop();

    // If Deepgram audio is missing (keys not configured yet), play an eerie crypt sub-drone so audio still feels alive
    if (!payload.audioBase64) {
      console.info(
        '[WRATHXBT] Add GEMINI_API_KEY and DEEPGRAM_API_KEY to .env to enable the live Gemini + Deepgram scary voice.'
      );
      this.playCryptDroneFallback(ctx, onEnded);
      return true;
    }

    const audioData = base64ToArrayBuffer(payload.audioBase64);
    const decoded = await ctx.decodeAudioData(audioData);

    // Master output bus
    const masterGain = ctx.createGain();
    masterGain.gain.value = 0.92;

    // Dark vocal EQ (boost sub warmth, tame harsh highs)
    const lowShelf = ctx.createBiquadFilter();
    lowShelf.type = 'lowshelf';
    lowShelf.frequency.value = 170;
    lowShelf.gain.value = 5.5;

    const highCut = ctx.createBiquadFilter();
    highCut.type = 'lowpass';
    highCut.frequency.value = 4200;

    // Subtle sinister grit
    const shaper = ctx.createWaveShaper();
    shaper.curve = createGritCurve(14);
    shaper.oversample = '2x';

    // Cavernous crypt reverb
    const convolver = ctx.createConvolver();
    convolver.buffer = createCryptImpulse(ctx, 2.3, 2.6);

    const dryGain = ctx.createGain();
    dryGain.gain.value = 0.78;
    const wetGain = ctx.createGain();
    wetGain.gain.value = 0.42;

    lowShelf.connect(highCut);
    highCut.connect(shaper);
    shaper.connect(dryGain);
    shaper.connect(convolver);
    convolver.connect(wetGain);
    dryGain.connect(masterGain);
    wetGain.connect(masterGain);
    masterGain.connect(ctx.destination);

    // Layer 1: Primary deep slowed baritone (0.84x pitch & cadence)
    const mainVoice = ctx.createBufferSource();
    mainVoice.buffer = decoded;
    mainVoice.playbackRate.value = 0.84;
    mainVoice.connect(lowShelf);

    // Layer 2: Demonic sub-octave shadow whisper (0.71x pitch, low-passed, 26ms eerie pre-delay)
    const shadowVoice = ctx.createBufferSource();
    shadowVoice.buffer = decoded;
    shadowVoice.playbackRate.value = 0.71;

    const shadowFilter = ctx.createBiquadFilter();
    shadowFilter.type = 'lowpass';
    shadowFilter.frequency.value = 360;

    const shadowGain = ctx.createGain();
    shadowGain.gain.value = 0.44;

    shadowVoice.connect(shadowFilter);
    shadowFilter.connect(shadowGain);
    shadowGain.connect(convolver);
    shadowGain.connect(masterGain);

    // Subtle dark sub-bass presence swell underneath the spoken line
    const droneOsc = ctx.createOscillator();
    droneOsc.type = 'sawtooth';
    droneOsc.frequency.value = 46;
    const droneFilter = ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = 110;
    const droneGain = ctx.createGain();
    const estDuration = decoded.duration / 0.84;
    const now = ctx.currentTime;
    droneGain.gain.setValueAtTime(0.001, now);
    droneGain.gain.exponentialRampToValueAtTime(0.08, now + 0.45);
    droneGain.gain.setValueAtTime(0.08, now + Math.max(0.6, estDuration - 0.5));
    droneGain.gain.exponentialRampToValueAtTime(0.0001, now + estDuration + 1.1);

    droneOsc.connect(droneFilter);
    droneFilter.connect(droneGain);
    droneGain.connect(masterGain);

    this.activeNodes = [mainVoice, shadowVoice, droneOsc, masterGain];

    mainVoice.onended = () => {
      window.setTimeout(() => {
        onEnded?.();
      }, 900);
    };

    mainVoice.start(now);
    shadowVoice.start(now + 0.026);
    droneOsc.start(now);
    droneOsc.stop(now + estDuration + 1.2);

    return true;
  }

  private playCryptDroneFallback(ctx: AudioContext, onEnded?: () => void): void {
    const now = ctx.currentTime;
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(55, now);
    osc1.frequency.exponentialRampToValueAtTime(38, now + 3.2);
    osc2.frequency.setValueAtTime(58.5, now);
    osc2.frequency.exponentialRampToValueAtTime(41, now + 3.2);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 160;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.14, now + 0.6);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 3.4);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    this.activeNodes = [osc1, osc2, gain];
    osc1.onended = () => onEnded?.();
    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 3.5);
    osc2.stop(now + 3.5);
  }
}
