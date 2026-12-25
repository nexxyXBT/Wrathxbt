import React, { useRef, useState } from 'react';

interface SkullGateProps {
  /** Fired synchronously on tap/click to unlock Web Audio & play shatter SFX */
  onBreakStart: () => void;
  /** Fired once the shatter reveal completes so the gate unmounts cleanly */
  onBreakComplete: () => void;
}

type GatePhase = 'idle' | 'cracking' | 'shattering';

export const SkullGate: React.FC<SkullGateProps> = ({ onBreakStart, onBreakComplete }) => {
  const [phase, setPhase] = useState<GatePhase>('idle');
  const triggeredRef = useRef(false);

  const triggerBreak = () => {
    if (triggeredRef.current) return;
    triggeredRef.current = true;

    // Unlock browser AudioContext & fire shatter sound synchronously inside user gesture
    onBreakStart();

    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate([18, 28, 12]);
    }

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setPhase('shattering');
      window.setTimeout(() => onBreakComplete(), 200);
      return;
    }

    // Phase 1: Fracture cracks snap across the skull (0..115ms)
    setPhase('cracking');

    // Phase 2: All 8 bone plates shatter outward (115..520ms)
    window.setTimeout(() => {
      setPhase('shattering');
    }, 115);

    // Phase 3: Unmount gate cleanly
    window.setTimeout(() => {
      onBreakComplete();
    }, 530);
  };

  const isCracking = phase === 'cracking';
  const isShattering = phase === 'shattering';

  return (
    <div
      className={`skull-gate fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden px-6 ${
        isShattering ? 'skull-gate-exit' : ''
      }`}
      role="dialog"
      aria-modal="true"
      aria-label="Enter WRATHXBT"
    >
      <button
        type="button"
        onClick={triggerBreak}
        className={`skull-btn group relative flex flex-col items-center justify-center rounded-2xl p-4 ${
          isCracking ? 'skull-cracking' : ''
        }`}
        aria-label="Break skull to enter WRATHXBT"
      >
        {/* Sculptural Flat-Faceted Anatomical Skull (8 breakable bone shards, zero gradients) */}
        <svg
          viewBox="0 0 280 330"
          className="h-[clamp(220px,38vh,300px)] w-auto overflow-visible"
          aria-hidden="true"
        >
          {/* SHARD 1: Upper-Left Cranium Plate */}
          <g
            className={`skull-shard ${isShattering ? 'shard-out' : ''}`}
            style={
              {
                '--tx': '-76px',
                '--ty': '-64px',
                '--rot': '-24deg',
                transformOrigin: '105px 86px',
              } as React.CSSProperties
            }
          >
            <path
              d="M140 22 C84 22, 46 60, 44 114 L74 128 L108 112 L134 122 L140 82 Z"
              fill="#dcd6d8"
              stroke="#12090b"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            <path
              d="M140 22 C98 24, 68 50, 56 88 L88 94 L118 74 L140 82 Z"
              fill="#f2eff0"
            />
          </g>

          {/* SHARD 2: Upper-Right Cranium Plate */}
          <g
            className={`skull-shard ${isShattering ? 'shard-out' : ''}`}
            style={
              {
                '--tx': '78px',
                '--ty': '-60px',
                '--rot': '22deg',
                transformOrigin: '175px 86px',
              } as React.CSSProperties
            }
          >
            <path
              d="M140 22 C196 22, 234 60, 236 114 L206 128 L172 112 L146 122 L140 82 Z"
              fill="#c5bec1"
              stroke="#12090b"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            <path
              d="M140 22 C172 24, 204 46, 218 82 L192 94 L162 74 L140 82 Z"
              fill="#d8d2d4"
            />
          </g>

          {/* SHARD 3: Center Brow Ridge & Glabella */}
          <g
            className={`skull-shard ${isShattering ? 'shard-out' : ''}`}
            style={
              {
                '--tx': '4px',
                '--ty': '-46px',
                '--rot': '-8deg',
                transformOrigin: '140px 116px',
              } as React.CSSProperties
            }
          >
            <path
              d="M140 82 L108 112 L120 144 L140 156 L160 144 L172 112 Z"
              fill="#e4dfe1"
              stroke="#12090b"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            <path d="M140 82 L140 156 L160 144 L172 112 Z" fill="#c9c2c5" />
          </g>

          {/* SHARD 4: Left Temple, Socket & Cheekbone */}
          <g
            className={`skull-shard ${isShattering ? 'shard-out' : ''}`}
            style={
              {
                '--tx': '-94px',
                '--ty': '14px',
                '--rot': '-30deg',
                transformOrigin: '80px 168px',
              } as React.CSSProperties
            }
          >
            <path
              d="M44 114 L38 156 L56 196 L88 214 L120 198 L120 144 L108 112 L74 128 Z"
              fill="#d4cecf"
              stroke="#12090b"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            {/* Deep Left Eye Socket */}
            <path
              d="M62 142 C72 128, 102 128, 114 146 C116 168, 104 184, 82 184 C64 182, 56 162, 62 142 Z"
              fill="#0b0405"
              stroke="#1e1315"
              strokeWidth="2.5"
            />
            {/* Sunken crimson eye ember */}
            <circle
              cx="88"
              cy="158"
              r={isCracking ? 6.5 : 4.5}
              fill={isCracking ? '#e53945' : '#9e111b'}
            />
          </g>

          {/* SHARD 5: Right Temple, Socket & Cheekbone */}
          <g
            className={`skull-shard ${isShattering ? 'shard-out' : ''}`}
            style={
              {
                '--tx': '94px',
                '--ty': '18px',
                '--rot': '28deg',
                transformOrigin: '200px 168px',
              } as React.CSSProperties
            }
          >
            <path
              d="M236 114 L242 156 L224 196 L192 214 L160 198 L160 144 L172 112 L206 128 Z"
              fill="#b9b1b4"
              stroke="#12090b"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            {/* Deep Right Eye Socket */}
            <path
              d="M218 142 C208 128, 178 128, 166 146 C164 168, 176 184, 198 184 C216 182, 224 162, 218 142 Z"
              fill="#0b0405"
              stroke="#1e1315"
              strokeWidth="2.5"
            />
            {/* Sunken crimson eye ember */}
            <circle
              cx="192"
              cy="158"
              r={isCracking ? 6.5 : 4.5}
              fill={isCracking ? '#e53945' : '#9e111b'}
            />
          </g>

          {/* SHARD 6: Nasal Cavity & Center Maxilla */}
          <g
            className={`skull-shard ${isShattering ? 'shard-out' : ''}`}
            style={
              {
                '--tx': '-16px',
                '--ty': '44px',
                '--rot': '16deg',
                transformOrigin: '140px 192px',
              } as React.CSSProperties
            }
          >
            <path
              d="M120 144 L140 156 L160 144 L160 198 L174 226 L106 226 L120 198 Z"
              fill="#cfc8ca"
              stroke="#12090b"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            {/* Inverted heart nasal cavity */}
            <path
              d="M140 166 L151 200 L142 195 L140 202 L138 195 L129 200 Z"
              fill="#0b0405"
            />
          </g>

          {/* SHARD 7: Upper Dental Row */}
          <g
            className={`skull-shard ${isShattering ? 'shard-out' : ''}`}
            style={
              {
                '--tx': '-42px',
                '--ty': '82px',
                '--rot': '-18deg',
                transformOrigin: '140px 242px',
              } as React.CSSProperties
            }
          >
            <path
              d="M92 214 L106 226 L174 226 L188 214 L182 254 L98 254 Z"
              fill="#dcd6d8"
              stroke="#12090b"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            {/* Carved tooth grooves */}
            <line x1="112" y1="228" x2="112" y2="254" stroke="#12090b" strokeWidth="2.6" />
            <line x1="126" y1="227" x2="126" y2="254" stroke="#12090b" strokeWidth="2.6" />
            <line x1="140" y1="227" x2="140" y2="254" stroke="#12090b" strokeWidth="2.8" />
            <line x1="154" y1="227" x2="154" y2="254" stroke="#12090b" strokeWidth="2.6" />
            <line x1="168" y1="228" x2="168" y2="254" stroke="#12090b" strokeWidth="2.6" />
          </g>

          {/* SHARD 8: Lower Mandible / Jawbone */}
          <g
            className={`skull-shard ${isShattering ? 'shard-out' : ''}`}
            style={
              {
                '--tx': '32px',
                '--ty': '104px',
                '--rot': '19deg',
                transformOrigin: '140px 286px',
              } as React.CSSProperties
            }
          >
            <path
              d="M84 222 L98 254 L182 254 L196 222 L202 256 L176 296 L140 304 L104 296 L78 256 Z"
              fill="#b5adb0"
              stroke="#12090b"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            <path d="M104 268 L176 268 L168 292 L140 298 L112 292 Z" fill="#9c9498" />
            <line x1="118" y1="254" x2="118" y2="270" stroke="#12090b" strokeWidth="2.4" />
            <line x1="133" y1="254" x2="133" y2="270" stroke="#12090b" strokeWidth="2.4" />
            <line x1="147" y1="254" x2="147" y2="270" stroke="#12090b" strokeWidth="2.4" />
            <line x1="162" y1="254" x2="162" y2="270" stroke="#12090b" strokeWidth="2.4" />
          </g>

          {/* Flying Bone Splinters (appear on shatter) */}
          <g className={`skull-shard ${isShattering ? 'shard-out' : 'opacity-0'}`}
             style={{ '--tx': '-118px', '--ty': '-38px', '--rot': '-65deg' } as React.CSSProperties}>
            <polygon points="82,92 94,86 90,102" fill="#e53945" />
          </g>
          <g className={`skull-shard ${isShattering ? 'shard-out' : 'opacity-0'}`}
             style={{ '--tx': '122px', '--ty': '-28px', '--rot': '70deg' } as React.CSSProperties}>
            <polygon points="196,96 210,104 198,112" fill="#dcd6d8" />
          </g>
          <g className={`skull-shard ${isShattering ? 'shard-out' : 'opacity-0'}`}
             style={{ '--tx': '-68px', '--ty': '98px', '--rot': '-52deg' } as React.CSSProperties}>
            <polygon points="104,220 116,228 102,236" fill="#dcd6d8" />
          </g>
          <g className={`skull-shard ${isShattering ? 'shard-out' : 'opacity-0'}`}
             style={{ '--tx': '88px', '--ty': '86px', '--rot': '58deg' } as React.CSSProperties}>
            <polygon points="178,214 190,224 176,230" fill="#e53945" />
          </g>

          {/* Crimson Fracture Crack Lines (snap visible during cracking phase) */}
          <g
            className={`transition-opacity duration-75 ${
              isCracking ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <path
              d="M140 22 L138 56 L142 82 L108 112 L74 128 L44 114"
              fill="none"
              stroke="#e53945"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M142 82 L172 112 L206 128 L236 114"
              fill="none"
              stroke="#e53945"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M140 156 L120 198 L106 226 M140 156 L160 198 L174 226"
              fill="none"
              stroke="#e53945"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        </svg>

        <span
          className={`mt-6 font-mono text-xs sm:text-sm tracking-[0.22em] uppercase transition-opacity duration-150 ${
            isCracking || isShattering ? 'opacity-0' : 'opacity-100'
          }`}
          style={{ color: 'var(--text-muted)' }}
        >
          Tap to break
        </span>
      </button>
    </div>
  );
};
