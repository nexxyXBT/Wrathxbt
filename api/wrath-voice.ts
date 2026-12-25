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

  if (!res.ok) throw new Error(`Gemini error ${res.status}`);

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

  if (!res.ok) throw new Error(`Deepgram error ${res.status}`);

  const arrayBuffer = await res.arrayBuffer();
  return Buffer.from(arrayBuffer).toString('base64');
}

export default async function handler(
  req: { method?: string },
  res: {
    status: (code: number) => { json: (body: unknown) => void };
    setHeader: (name: string, value: string) => void;
  }
) {
  if (req.method !== 'GET' && req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const geminiKey = process.env.GEMINI_API_KEY || '';
  const deepgramKey = process.env.DEEPGRAM_API_KEY || '';
  const geminiModel = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
  const voiceModel = process.env.DEEPGRAM_VOICE || 'aura-2-draco-en';

  let text = FALLBACK_LINES[Math.floor(Math.random() * FALLBACK_LINES.length)];
  let geminiUsed = false;

  if (geminiKey) {
    try {
      text = await generateWrathLine(geminiKey, geminiModel);
      geminiUsed = true;
    } catch {
      // Fallback to curated eerie line
    }
  }

  let audioBase64: string | null = null;
  let deepgramUsed = false;

  if (deepgramKey) {
    try {
      audioBase64 = await synthesizeDeepgramAudio(text, deepgramKey, voiceModel);
      deepgramUsed = true;
    } catch {
      // Client falls back to eerie ambient synth
    }
  }

  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({
    text,
    audioBase64,
    mimeType: audioBase64 ? 'audio/mpeg' : null,
    provider: { gemini: geminiUsed, deepgram: deepgramUsed, voice: voiceModel },
  });
}
