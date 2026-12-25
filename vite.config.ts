import { defineConfig, loadEnv, Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const FALLBACK_LINES = [
  'You stepped into Wrath’s domain. The eyes are already watching you.',
  'Nothing leaves this crypt untouched. Pick a coffin and see what I built.',
  'You hear that silence? That is what remains after Wrath passes through.',
  'Do not look away. Every drop knows your name.',
];

async function generateWrathLine(geminiKey: string, model: string): Promise<string> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(geminiKey)}`;

  const prompt = [
    'You are WRATH, a cold, ominous digital entity welcoming a visitor into WRATHXBT’s dark portfolio crypt.',
    'Write ONE short, chilling, sinister welcome line to be spoken aloud in a deep haunted voice.',
    'Rules: 8 to 15 words maximum. Plain spoken English only. No quotes, no asterisks, no stage directions, no emojis, no markdown.',
  ].join(' ');

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.95,
        maxOutputTokens: 48,
      },
    }),
  });

  if (!res.ok) {
    throw new Error(`Gemini error ${res.status}`);
  }

  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
  const cleaned = raw.replace(/[*_"`#]/g, '').replace(/\s+/g, ' ').trim();
  return cleaned || FALLBACK_LINES[0];
}

async function synthesizeDeepgramAudio(
  text: string,
  deepgramKey: string,
  voiceModel: string
): Promise<string> {
  const endpoint = `https://api.deepgram.com/v1/speak?model=${encodeURIComponent(voiceModel)}&encoding=mp3`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Token ${deepgramKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ text }),
  });

  if (!res.ok) {
    throw new Error(`Deepgram error ${res.status}`);
  }

  const arrayBuffer = await res.arrayBuffer();
  return Buffer.from(arrayBuffer).toString('base64');
}

function wrathVoiceDevPlugin(env: Record<string, string>): Plugin {
  return {
    name: 'wrath-voice-dev-api',
    configureServer(server) {
      server.middlewares.use('/api/wrath-voice', async (req, res) => {
        if (req.method !== 'GET' && req.method !== 'POST') {
          res.statusCode = 405;
          res.end(JSON.stringify({ error: 'Method not allowed' }));
          return;
        }

        const geminiKey = env.GEMINI_API_KEY || process.env.GEMINI_API_KEY || '';
        const deepgramKey = env.DEEPGRAM_API_KEY || process.env.DEEPGRAM_API_KEY || '';
        const geminiModel = env.GEMINI_MODEL || process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
        const voiceModel = env.DEEPGRAM_VOICE || process.env.DEEPGRAM_VOICE || 'aura-2-draco-en';

        let text = FALLBACK_LINES[Math.floor(Math.random() * FALLBACK_LINES.length)];
        let geminiUsed = false;

        if (geminiKey && !geminiKey.startsWith('your_')) {
          try {
            text = await generateWrathLine(geminiKey, geminiModel);
            geminiUsed = true;
          } catch (err) {
            console.warn('[wrath-voice] Gemini fallback:', err);
          }
        }

        let audioBase64: string | null = null;
        let deepgramUsed = false;

        if (deepgramKey && !deepgramKey.startsWith('your_')) {
          try {
            audioBase64 = await synthesizeDeepgramAudio(text, deepgramKey, voiceModel);
            deepgramUsed = true;
          } catch (err) {
            console.warn('[wrath-voice] Deepgram fallback:', err);
          }
        }

        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Cache-Control', 'no-store');
        res.end(
          JSON.stringify({
            text,
            audioBase64,
            mimeType: audioBase64 ? 'audio/mpeg' : null,
            provider: { gemini: geminiUsed, deepgram: deepgramUsed, voice: voiceModel },
          })
        );
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [react(), wrathVoiceDevPlugin(env)],
  };
});
