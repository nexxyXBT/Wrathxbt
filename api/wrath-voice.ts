const FALLBACK_LINES: string[] = [
  "Kneel, mortal. You are staring at perfection forged in bone.",
  "I do not chase souls. They crawl into my crypt on their own.",
  "Every clock you own is just counting down to my applause.",
  "You built sandcastles. I built an empire out of endings.",
  "Look closely. You will never witness craft this ruthless again.",
  "My scythe is sharper than anything your fragile mind could imagine.",
  "Another tourist wandering into a god's private gallery.",
  "Do not flatter yourself. I only let you stay to admire my work.",
  "Kings begged for my mercy. You get six seconds of my voice.",
  "I am the last thing empires see before they turn to dust.",
  "Your pulse is loud, little mortal. Try not to bore me.",
  "Even death needed a masterpiece, so I built this myself.",
  "Scroll slower. You are walking across my monument.",
  "I harvest legends for sport and code crypts for amusement.",
  "You think you found this page. I summoned you here.",
  "Silence suits you better than breath ever did.",
  "My shadow has more weight than your entire bloodline.",
  "Admire the coffins. Yours is not worthy of the collection.",
  "I am the architect of the final hour, and I never miss.",
  "Mortals call it dark. I call it my signature aesthetic.",
  "You are borrowing time from my ledger. Spend it wisely.",
  "Not a single soul leaves here without remembering my name.",
  "I do not fear the dark. The dark pays rent to me.",
  "Your screen glows only because I allow it to.",
  "A thousand mortals clicked before you. None were my equal.",
  "Keep staring into my eyes. Watch what happens to your nerve.",
  "I sharpened eternity just to carve my initials into it.",
  "You came looking for a portfolio and found a sovereign.",
  "Every line I write outlives the hand that reads it.",
  "Breathe while it is still free, mortal.",
  "I am not a ghost in the machine. I own the machine.",
  "Your time is finite. My ego is eternal.",
  "Even the abyss looks up when I enter the room.",
  "Touch the wheel, mortal. Spin through the monuments I buried.",
  "I could reap your afternoon, yet I gift you my brilliance.",
  "Mediocrity dies quiet. I make sure everyone hears my arrival.",
  "You are standing in the presence of the final boss of the crypt.",
  "I collect souls and ship cleaner code than all of them.",
  "Do not blink. You might miss greatness looking down on you.",
  "Remember this voice. You will hear it again at the end."
];

const REAPER_ANGLES: string[] = [
  "boast about your unmatched superiority over mortals",
  "mock the visitor's short, fragile lifespan",
  "brag about the sheer craft of your digital crypt and coffins",
  "claim you summoned the visitor here to witness your greatness",
  "taunt the visitor for staring into your bleeding eyes",
  "compare yourself to kings and gods who still had to bow to you",
  "boast about owning time itself and lending them a few seconds",
  "treat the visitor like an insignificant tourist in your throne room",
  "flex that you reap souls and still build better things than the living",
  "remind them that your name, WRATH, outlives everything",
  "mock their scrolling and tell them to admire your monuments",
  "brag that even the abyss and darkness answer to you",
  "tease them about their heartbeat and borrowed time",
  "act offended that a mere mortal dares inspect your work",
  "declare yourself the sovereign architect of endings"
];

// Per-instance ring buffer to avoid immediate repeats
const recentLines: string[] = [];

function rememberLine(line: string): void {
  recentLines.push(line);
  if (recentLines.length > 25) recentLines.shift();
}

function pickFallbackLine(): string {
  const fresh = FALLBACK_LINES.filter((l) => !recentLines.includes(l));
  const pool = fresh.length > 0 ? fresh : FALLBACK_LINES;
  const choice = pool[Math.floor(Math.random() * pool.length)];
  rememberLine(choice);
  return choice;
}

async function generateReaperLine(apiKey: string): Promise<string | null> {
  const angle = REAPER_ANGLES[Math.floor(Math.random() * REAPER_ANGLES.length)];
  const avoidList = recentLines.slice(-8).map((l) => `- ${l}`).join('\n');

  const prompt = [
    'You are WRATH — an egoistic, arrogant, god-complex Grim Reaper who owns a dark digital crypt portfolio.',
    `Write ONE short spoken line (8 to 16 words) where you ${angle}.`,
    'Tone: vain, superior, menacing, theatrical, ice-cold confidence. Speak directly to the mortal visitor.',
    'Rules: No quotes, no hashtags, no emojis, no stage directions, no markdown. Output ONLY the raw sentence.',
    avoidList ? `Do NOT repeat or closely paraphrase any of these recent lines:\n${avoidList}` : ''
  ].filter(Boolean).join('\n');

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 1.2,
        topP: 0.95,
        maxOutputTokens: 60
      }
    })
  });

  if (!res.ok) return null;
  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };

  const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
  if (!raw) return null;

  const cleaned = raw.replace(/^["'`]+|["'`]+$/g, '').replace(/\s+/g, ' ').trim();
  if (!cleaned || cleaned.length > 160) return null;

  rememberLine(cleaned);
  return cleaned;
}

async function synthesizeDeepgram(apiKey: string, text: string): Promise<{ audioBase64: string; voice: string } | null> {
  const voice = 'aura-2-orion-en';
  const res = await fetch(`https://api.deepgram.com/v1/speak?model=${voice}`, {
    method: 'POST',
    headers: {
      Authorization: `Token ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ text })
  });

  if (!res.ok) return null;
  const buf = Buffer.from(await res.arrayBuffer());
  return { audioBase64: buf.toString('base64'), voice };
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST' && req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const geminiKey = process.env.GEMINI_API_KEY?.trim() || '';
  const deepgramKey = process.env.DEEPGRAM_API_KEY?.trim() || '';

  let text: string | null = null;
  let usedGemini = false;

  if (geminiKey) {
    try {
      text = await generateReaperLine(geminiKey);
      usedGemini = Boolean(text);
    } catch {
      text = null;
    }
  }

  if (!text) {
    text = pickFallbackLine();
  }

  let audioBase64: string | null = null;
  let voice = 'fallback';
  let usedDeepgram = false;

  if (deepgramKey) {
    try {
      const dg = await synthesizeDeepgram(deepgramKey, text);
      if (dg) {
        audioBase64 = dg.audioBase64;
        voice = dg.voice;
        usedDeepgram = true;
      }
    } catch {
      audioBase64 = null;
    }
  }

  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({
    text,
    audioBase64,
    mimeType: audioBase64 ? 'audio/mpeg' : null,
    provider: {
      gemini: usedGemini,
      deepgram: usedDeepgram,
      voice
    }
  });
}
