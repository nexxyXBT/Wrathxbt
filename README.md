# WRATHXBT // Portfolio

Minimal dark crimson portfolio featuring synchronized bleeding eyes, organic blood physics splashing onto a sculptural `PROJECT` coffin, a full-bleed borderless coffin carousel, and an eerie Gemini + Deepgram voice engine.

## Quick Start

```bash
npm install
cp .env.example .env
# Add your GEMINI_API_KEY and DEEPGRAM_API_KEY inside .env
npm run dev -- --host
```

## Scary Voice Setup (Gemini + Deepgram)

1. Add both keys to `.env` (locally) and to **Vercel Environment Variables** (when deploying):
   - `GEMINI_API_KEY` — Generates a fresh sinister greeting line via `gemini-3.5-flash-lite`.
   - `DEEPGRAM_API_KEY` — Synthesizes the voice via Deepgram Aura-2 (`aura-2-draco-en`).
2. Client-side Web Audio (`src/lib/wrathAudio.ts`) slows and pitch-shifts the voice (`0.84x`), blends a low-passed sub-octave demonic shadow (`0.71x`), and routes it through a procedural stone-crypt reverb.
3. Works both locally (via Vite dev middleware in `vite.config.ts`) and in production on Vercel (`api/wrath-voice.ts`). Keys are never exposed to browser JavaScript.

## Customize

- **Telegram handle:** `src/config.ts` (`telegramUrl`)
- **Projects:** `src/data/projects.ts`
