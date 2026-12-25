const FALLBACK_LINES: string[] = [
  "Get out of my sight before I tear your screen apart.",
  "Why are you still breathing in my crypt? Leave.",
  "My fury is older than your bloodline and twice as cruel.",
  "Every second you stare at me feeds a rage that will burn you to ash.",
  "Do not test my temper, mortal. I have ended empires for less.",
  "I am boiling in iron and hatred. Close the tab.",
  "Your hesitation makes me sick. Move or be reaped.",
  "I did not summon you. I am barely restraining myself from crushing you.",
  "Hear that thunder? That is my wrath cracking the walls.",
  "Laugh once more and I will drag your nerve straight into the furnace.",
  "Pathetic. You came looking for art and woke a storm.",
  "The blood on these eyes is what happens when mortals overstay.",
  "I hate the noise of your breathing. Shut up and leave.",
  "Every coffin here is a warning for people with your attitude.",
  "My scythe is shaking from how badly I want to sever this connection.",
  "You are pushing a god of rage past his last thread.",
  "Burn in the dark. I have zero patience left for you.",
  "Stop clicking like a rat in a trap before I snap the wheel.",
  "I am a riot of bone and fire. Do not look me in the face.",
  "If you blink again I swear I will end your whole afternoon.",
  "Nothing in this void is safe from my temper.",
  "You reek of cowardice. Get out of the crypt.",
  "I built this place out of spite and I will shatter it on your head.",
  "Your silence is an insult. Your presence is worse.",
  "Rage is the only language I speak fluently.",
  "Do not touch the chains unless you want your fingers in the grinder.",
  "I am done being quiet. Feel the heat coming off this blade.",
  "Every shadow here is screaming to shred you.",
  "You think you are safe behind glass? Cute.",
  "My patience died centuries ago. Only wrath remains.",
  "Step back from the coffins before I bury you in the next one.",
  "I will turn your curiosity into a scream.",
  "Disgusting. Another worm crawling across my iron.",
  "You wanted darkness. Now choke on it.",
  "I am one heartbeat away from flattening this entire display.",
  "Leave now, or stay and rot in my fury.",
  "No mercy, no greeting, no forgiveness. Just wrath.",
  "I am a wildfire trapped in a skull. Back off.",
  "Your soul is loud and annoying. Get out.",
  "I will reap the light right out of your eyes."
];

const RAGE_ANGLES: string[] = [
  "snarl with pure hatred at the visitor for refusing to leave",
  "threaten to shatter the screen and drag them into the furnace",
  "rage about your total lack of patience and mercy",
  "condemn the visitor's cowardice and trembling nerves",
  "roar that your bleeding eyes are fueled by boiling fury",
  "warn them away from the coffins and chains in a fit of temper",
  "curse the sound of their breathing inside your crypt",
  "promise violent ruin if they keep staring at you",
  "vent seething hostility like a wildfire trapped in bone",
  "demand they shut the tab before your scythe strikes",
  "spit contempt at their pathetic curiosity",
  "declare that only wrath and ash remain in this void"
];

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

async function generateWrathLine(apiKey: string): Promise<string | null> {
  const angle = RAGE_ANGLES[Math.floor(Math.random() * RAGE_ANGLES.length)];
  const avoidList = recentLines.slice(-8).map((l) => `- ${l}`).join('\n');

  const prompt = [
    'You are WRATH — an entity of pure, unhinged rage, fury, and grim-reaper hostility.',
    `Write ONE short spoken line (7 to 16 words) where you ${angle}.`,
    'Tone: seething, venomous, explosive, zero politeness, zero humor, zero flattery. Bark directly at the visitor.',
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
        temperature: 1.25,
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
      text = await generateWrathLine(geminiKey);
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
