// minigames-website worker: serves the static site from ASSETS, plus one tiny
// API route — GET /api/craft?a=<name>&b=<name> -> { "name": "...", "emoji": "..." }
// Results come from Groq (needs the GROQ_API_KEY secret); without it the route
// answers 503 {"error":"unconfigured"} and the site behaves exactly as before.

const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';
const GROQ_MODEL = 'openai/gpt-oss-120b';
// Groq rate-limits each model separately: when the main model is busy (429), the smaller
// one answers instead, then the main model gets one more try after a short pause.
const GROQ_FALLBACK = 'openai/gpt-oss-20b';
// The answer must read like a real word list, not a fantasy novel: early versions
// invented coinages ("Flamekin", "Stormsteel") and adjective + noun blends ("Charged Fog").
const SYSTEM_PROMPT = [
  'You are the crafting engine of a family-friendly element-combining game.',
  'Given two elements, answer with the one thing most people would think of first when they hear the two together.',
  'Rules for the result:',
  '1. It must be a real, existing, well-known thing: a common English word or an established name you would find in a dictionary or an encyclopedia.',
  '2. Never invent words. Never glue two words into a new one (not "Flamekin", "Stormsteel", "Ashwood", "Duststorm").',
  '3. Never describe with an adjective + noun (not "Charged Fog", "Static Dust", "Misty Peak", "Magma Tree"). Use the real word instead.',
  '4. Prefer simple everyday nouns that a 10-year-old knows. One word is best. Use two or three words only for an established name such as "Hot Air Balloon", "Ice Cream" or "Black Hole".',
  '5. Avoid rare, literary or technical words (not "Leviathan", "Ignimbrite", "Pyroclast") and brand or product names: pick the everyday word instead ("Sea Monster", "Rock").',
  '6. Good results are things, animals, foods, jobs, places, inventions, sports, weather, myths and famous characters or people, when they clearly fit.',
  '7. Move the game forward: the result should differ from both inputs. Return an input only when nothing else fits.',
  '8. Family friendly: nothing violent, sexual, hateful, drug-related or about real politics.',
  'Examples: Cloud + Metal = Airplane; Tree + Smoke = Wildfire; Human + Fire = Firefighter; Wind + Stone = Sand; Plant + Lava = Ash;',
  'Bird + Volcano = Phoenix; Steam + Mountain = Geyser; Mud + Fire = Brick; Energy + Mist = Rainbow; Dust + Lightning = Static.',
  'Reply ONLY with a JSON object {"name": "...", "emoji": "..."}: the name in Title Case, the emoji exactly one emoji that best represents it.',
].join('\n');

function json(body, status, headers) {
  return new Response(JSON.stringify(body), {
    status: status || 200,
    headers: Object.assign({ 'Content-Type': 'application/json' }, headers || {}),
  });
}

// Element names: 1-40 chars after trim, no control chars or markup characters.
function cleanName(raw) {
  if (typeof raw !== 'string') return null;
  const s = raw.trim();
  if (s.length < 1 || s.length > 40) return null;
  if (/[\u0000-\u001f\u007f<>"`\\]/.test(s)) return null;
  return s;
}

// First user-perceived character, so a ZWJ emoji such as 🧑‍🚒 stays whole.
function firstGrapheme(str) {
  if (typeof Intl !== 'undefined' && Intl.Segmenter) {
    const it = new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(str)[Symbol.iterator]().next();
    return it.done ? '' : it.value.segment;
  }
  return Array.from(str)[0] || '';
}

// Pull the first {...} JSON object out of a model reply and validate it.
function parseResult(text) {
  if (typeof text !== 'string') return null;
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) return null;
  let obj;
  try { obj = JSON.parse(m[0]); } catch (e) { return null; }
  if (!obj || typeof obj.name !== 'string' || typeof obj.emoji !== 'string') return null;
  const name = obj.name.replace(/[<>"`\\]/g, '').replace(/\s+/g, ' ').trim().slice(0, 40);
  if (!name || name.split(' ').length > 3) return null;
  // Emoji: first grapheme-ish cluster, and it must contain no letters or digits.
  const emoji = firstGrapheme(obj.emoji.trim());
  if (!emoji || emoji.length > 16 || /[\p{L}\p{N}]/u.test(emoji)) return null;
  return { name: name, emoji: emoji };
}

async function craft(url, env, ctx) {
  const a = cleanName(url.searchParams.get('a'));
  const b = cleanName(url.searchParams.get('b'));
  if (!a || !b) return json({ error: 'bad_input' }, 400);

  const cache = caches.default;
  const hit = await cache.match(url.toString());
  if (hit) return hit;

  if (!env.GROQ_API_KEY) return json({ error: 'unconfigured' }, 503);

  // gpt-oss is a reasoning model: without reasoning_effort "low" it can spend
  // the whole token budget on hidden reasoning and return empty content, so
  // keep the effort low and the budget comfortably above it. One retry covers
  // transient upstream errors and the occasional empty reply.
  async function askGroq(model) {
    const res = await fetch(GROQ_URL, {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer ' + env.GROQ_API_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: model,
        temperature: 0.2,
        max_tokens: 400,
        reasoning_effort: 'low',
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: a + ' + ' + b },
        ],
      }),
    });
    if (!res.ok) throw new Error('upstream ' + res.status); // covers Groq 429 and other upstream errors
    const data = await res.json();
    return parseResult(data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content);
  }

  let out = null;
  let failure = 'bad_result';
  const plan = [[GROQ_MODEL, 0], [GROQ_FALLBACK, 0], [GROQ_MODEL, 900]];
  for (let i = 0; i < plan.length && !out; i++) {
    if (plan[i][1]) await new Promise(r => setTimeout(r, plan[i][1]));
    try {
      out = await askGroq(plan[i][0]);
      failure = 'bad_result';
    } catch (e) {
      failure = 'busy';
    }
  }
  if (!out) return json({ error: failure }, failure === 'busy' ? 503 : 502);

  // A pair's result never changes: cache forever at the edge and in browsers.
  const response = json(out, 200, { 'Cache-Control': 'public, max-age=31536000, immutable' });
  ctx.waitUntil(cache.put(url.toString(), response.clone()));
  return response;
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === '/api/craft') {
      if (request.method !== 'GET') return json({ error: 'bad_input' }, 400);
      return craft(url, env, ctx);
    }
    return env.ASSETS.fetch(request);
  },
};
