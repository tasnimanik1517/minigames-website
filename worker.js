import { DurableObject } from 'cloudflare:workers';

// minigames-website worker: serves the static site from ASSETS, plus two API routes.
// GET /api/room/<game>/<CODE> (WebSocket): a room where friends play online, see GameRoom below.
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

// New pairs one visitor may ask the AI for (CRAFT_LIMIT in wrangler.jsonc), so a script cannot use up the
// Groq quota for everyone. Pairs already in the cache are answered before this and never count. The game
// treats the refusal like any failed mix. Worker Previews have no limiter and allow everything.
async function craftAllowed(request, env) {
  if (!env.CRAFT_LIMIT) return true;
  let ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  // One IPv6 connection owns a whole /64, so the limit is per /64 there.
  if (ip.includes(':')) {
    const [head, tail] = ip.split('::');
    const parts = head ? head.split(':') : [];
    if (tail !== undefined) {
      const end = tail ? tail.split(':') : [];
      while (parts.length + end.length < 8) parts.push('0');
      parts.push(...end);
    }
    ip = parts.slice(0, 4).join(':');
  }
  const { success } = await env.CRAFT_LIMIT.limit({ key: ip });
  return success;
}

async function craft(request, url, env, ctx) {
  const a = cleanName(url.searchParams.get('a'));
  const b = cleanName(url.searchParams.get('b'));
  if (!a || !b) return json({ error: 'bad_input' }, 400);

  const cache = caches.default;
  const hit = await cache.match(url.toString());
  if (hit) return hit;

  if (!env.GROQ_API_KEY) return json({ error: 'unconfigured' }, 503);
  if (!(await craftAllowed(request, env))) return json({ error: 'busy' }, 429, { 'Retry-After': '60', 'Cache-Control': 'no-store' });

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

/* ---------- voice chat connection help ----------
 * Players' browsers talk to each other directly (WebRTC). A free public STUN server helps them find
 * each other. Some mobile networks still block a direct link; a TURN relay fixes that. Cloudflare's
 * TURN service is used only when TURN_KEY_ID and TURN_KEY_API_TOKEN are set as Worker secrets
 * (Realtime > TURN Server in the Cloudflare dashboard); without them, voice works on most networks. */
const STUN_ONLY = { iceServers: [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }] };
async function iceServers(env) {
  const plain = () => json(STUN_ONLY, 200, { 'Cache-Control': 'no-store' });
  if (!env.TURN_KEY_ID || !env.TURN_KEY_API_TOKEN) return plain();
  try {
    const res = await fetch('https://rtc.live.cloudflare.com/v1/turn/keys/' + env.TURN_KEY_ID + '/credentials/generate-ice-servers', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + env.TURN_KEY_API_TOKEN, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ttl: 6 * 60 * 60 }),
    });
    if (!res.ok) return plain();
    const data = await res.json();
    const list = data && (Array.isArray(data.iceServers) ? data.iceServers : data.iceServers ? [data.iceServers] : null);
    if (!list || !list.length) return plain();
    return json({ iceServers: list }, 200, { 'Cache-Control': 'no-store' });
  } catch (e) {
    return plain();
  }
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const room = ROOM_PATH.exec(url.pathname);
    if (room) return openRoom(request, env, url, room[1], room[2]);
    if (url.pathname === '/api/ice') return iceServers(env);
    const join = JOIN_PATH.exec(url.pathname);
    if (join && ONLINE_GAMES.has(join[2])) {
      const page = await joinPage(env, url, join[1], join[2], join[3].toUpperCase());
      if (page) return page;
    }
    if (url.pathname === '/api/craft') {
      if (request.method !== 'GET') return json({ error: 'bad_input' }, 400);
      return craft(request, url, env, ctx);
    }
    const res = await env.ASSETS.fetch(request);
    // Anything that is not a page of this site answers 410 Gone instead of 404. Search Console lists
    // thousands of URLs left over from the domain's previous owner; 410 tells Google and Bing those
    // pages are gone for good, so they drop out of the index sooner. Visitors still see the normal
    // "page not found" page with links to games.
    if (res.status === 404) {
      const h = new Headers(res.headers);
      h.set('X-Robots-Tag', 'noindex');
      h.set('Cache-Control', 'public, max-age=3600');
      return new Response(request.method === 'HEAD' ? null : res.body, { status: 410, statusText: 'Gone', headers: h });
    }
    // Copies on workers.dev (preview links, the default workers.dev address) stay out of search
    // results; only minigames.website is indexed.
    if (url.hostname.endsWith('.workers.dev')) {
      const h = new Headers(res.headers);
      h.set('X-Robots-Tag', 'noindex');
      return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
    }
    return res;
  },
};

/* ---------- online rooms ----------
 * One Durable Object per game + code ("tic-tac-toe:K7XQ2M"). The first browser to connect
 * takes seat 0, the next seat 1, and so on up to `seats` (2-4). The room only relays: each
 * move a player sends is passed to the others and kept in a short log, so a player who
 * reloads or loses signal gets the game back. `seal` messages stay hidden until every seat
 * has sent one (Rock Paper Scissors: nobody sees the other's pick first). A `msg` with `to` goes to one
 * seat only (a card game deals each player's hand that way). Rooms forget
 * everything a day after their last message. */
const ROOM_PATH = /^\/api\/room\/([a-z0-9-]{1,40})\/([A-Z0-9]{4,8})$/;

/* ---------- invite links: /<lang>/<game>/join/<CODE> ----------
 * A link pasted into Messenger, WhatsApp, Telegram and the like is shown as a preview card. Tapping the
 * card opens the page's og:url, and a game page's og:url is the game itself, without the room. So the
 * invite link is an address of its own: this answers it with the game's preview (title, picture) and an
 * og:url that is the invite link again, then sends the browser on to the room (/<lang>/<game>/?room=CODE).
 * Preview robots do not run scripts, so they never open the room. */
const JOIN_PATH = /^\/(?:([a-z]{2,3}(?:-[a-z]{2,4})?)\/)?([a-z0-9-]{1,40})\/join\/([A-Za-z0-9]{4,8})\/?$/;
async function joinPage(env, url, lang, game, code) {
  let path = (lang ? '/' + lang : '') + '/' + game + '/';
  let res = await env.ASSETS.fetch(new Request(new URL(path, url.origin)));
  if (!res.ok && lang) { path = '/' + game + '/'; lang = ''; res = await env.ASSETS.fetch(new Request(new URL(path, url.origin))); }
  if (!res.ok) return null;
  const html = await res.text();
  const meta = (p) => { const m = new RegExp('<meta (?:property|name)="' + p + '" content="([^"]*)"').exec(html); return m ? m[1] : ''; };
  const htmlLang = (/<html lang="([a-zA-Z-]{2,12})"/.exec(html) || [])[1] || 'en';
  // The page of a game with an online mode carries its own words for an invite ("Play Ludo with me!").
  const title = meta('mg:invite-title') || meta('og:title') || 'MiniGames';
  const text = meta('mg:invite-text') || meta('og:description');
  const self = url.origin + (lang ? '/' + lang : '') + '/' + game + '/join/' + code;
  const target = path + '?room=' + code;
  const tags = ['og:site_name', 'og:image', 'og:image:width', 'og:image:height', 'og:image:alt', 'og:locale']
    .map(p => [p, meta(p)]).filter(x => x[1]).map(([p, v]) => `<meta property="${p}" content="${v}">`).join('\n');
  const body = `<!doctype html>
<html lang="${htmlLang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="robots" content="noindex">
<meta property="og:type" content="website">
<meta property="og:title" content="${title}">
<meta property="og:url" content="${self}">
${text ? `<meta property="og:description" content="${text}">
<meta name="description" content="${text}">
` : ''}${tags}
<meta name="twitter:card" content="summary_large_image">
<script>location.replace(${JSON.stringify(target)});</script>
</head>
<body style="font-family:system-ui,sans-serif;text-align:center;padding:40px 16px"><p><a href="${target}">${title}</a></p></body>
</html>`;
  return new Response(body, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
}
const DAY = 24 * 60 * 60 * 1000;
// games that have an online mode; any other name gets a 404, so rooms are only made for real games
const ONLINE_GAMES = new Set(['tic-tac-toe', 'tic-tac-toe-4x4-4-in-a-row', 'four-in-a-row', 'rock-paper-scissors', 'ludo', 'bridge']);

function openRoom(request, env, url, game, code) {
  if (!ONLINE_GAMES.has(game)) return json({ error: 'not_found' }, 404);
  if (request.headers.get('Upgrade') !== 'websocket') return json({ error: 'expected_websocket' }, 426);
  const origin = request.headers.get('Origin');
  if (origin) {
    let host = '';
    try { host = new URL(origin).host; } catch (e) { /* bad origin */ }
    if (host !== url.host) return json({ error: 'forbidden' }, 403);
  }
  if (!env.ROOMS) return json({ error: 'unconfigured' }, 503);
  const stub = env.ROOMS.get(env.ROOMS.idFromName(game + ':' + code));
  return stub.fetch(request);
}

export class GameRoom extends DurableObject {
  async fetch(request) {
    const url = new URL(request.url);
    const cid = url.searchParams.get('cid') || '';
    if (!/^[A-Za-z0-9]{8,40}$/.test(cid)) return json({ error: 'bad_input' }, 400);
    const want = Math.min(4, Math.max(2, parseInt(url.searchParams.get('seats'), 10) || 2));

    const now = Date.now();
    let room = await this.ctx.storage.get('room');
    if (!room || now - room.touched > DAY) room = { max: want, seats: [], log: [], sealed: {}, touched: now };

    const pair = new WebSocketPair();
    const client = pair[0], server = pair[1];
    let seat = room.seats.indexOf(cid);
    if (seat < 0 && room.seats.length >= room.max) {
      // Every seat is taken, but a player who is not connected gives theirs up to the newcomer. A friend
      // who opened the link in Messenger's own browser and then moved to Chrome, or on another phone,
      // is a new player to the room; without this they would be told the game is full.
      for (let s = room.max - 1; s >= 0 && seat < 0; s--) {
        if (!this.online(s)) { seat = s; room.seats[s] = cid; }
      }
    }
    if (seat < 0 && room.seats.length >= room.max) {
      // everyone is already here: say so, then close
      this.ctx.acceptWebSocket(server, ['full']);
      server.send(JSON.stringify({ t: 'full' }));
      server.close(4000, 'full');
      return new Response(null, { status: 101, webSocket: client });
    }
    if (seat < 0) { seat = room.seats.length; room.seats.push(cid); }
    // the same player in a newer tab or after a reload replaces the older connection
    for (const old of this.ctx.getWebSockets('s' + seat)) { try { old.close(4001, 'replaced'); } catch (e) { /* already closed */ } }
    this.ctx.acceptWebSocket(server, ['s' + seat]);
    server.serializeAttachment({ seat });
    room.touched = now;
    await this.ctx.storage.put('room', room);
    await this.ctx.storage.setAlarm(now + DAY + 60000);
    // a move sent to one seat only (a card game's hand) is replayed only to that seat and to its sender
    const log = room.log.filter(e => typeof e.to !== 'number' || e.to === seat || e.from === seat);
    server.send(JSON.stringify({ t: 'welcome', seat, max: room.max, log, seats: this.seatInfo(room, server) }));
    this.broadcast({ t: 'presence', seats: this.seatInfo(room, server) }, server);
    return new Response(null, { status: 101, webSocket: client });
  }

  online(seat, extra) {
    if (extra && (extra.deserializeAttachment() || {}).seat === seat) return true;
    return this.ctx.getWebSockets('s' + seat).some(ws => ws.readyState === 1);
  }
  seatInfo(room, extra) {
    return room.seats.map((c, i) => ({ seat: i, online: this.online(i, extra) }));
  }
  broadcast(msg, except) {
    const text = JSON.stringify(msg);
    for (const ws of this.ctx.getWebSockets()) {
      if (ws === except || ws.readyState !== 1) continue;
      const a = ws.deserializeAttachment();
      if (!a || typeof a.seat !== 'number') continue;
      try { ws.send(text); } catch (e) { /* closing */ }
    }
  }

  async webSocketMessage(ws, raw) {
    if (typeof raw !== 'string' || raw.length > 16384) return;
    let m;
    try { m = JSON.parse(raw); } catch (e) { return; }
    if (!m || typeof m.t !== 'string') return;
    if (m.t === 'ping') { ws.send('{"t":"pong"}'); return; }
    const a = ws.deserializeAttachment();
    if (!a || typeof a.seat !== 'number') return;
    if (m.t === 'sig') { // voice chat set-up between two players: passed on at once, never stored
      const text = JSON.stringify({ t: 'sig', from: a.seat, d: m.d });
      const to = typeof m.to === 'number' ? this.ctx.getWebSockets('s' + m.to) : this.ctx.getWebSockets();
      for (const o of to) {
        if (o === ws || o.readyState !== 1) continue;
        const oa = o.deserializeAttachment();
        if (!oa || typeof oa.seat !== 'number') continue;
        try { o.send(text); } catch (e) { /* closing */ }
      }
      return;
    }
    if (raw.length > 4096) return; // game moves are small; only voice set-up needs more room
    if (m.t === 'bye') { this.broadcast({ t: 'left', seat: a.seat }, ws); return; } // chose to stop, not a lost connection
    const room = await this.ctx.storage.get('room');
    if (!room) return;
    room.touched = Date.now();
    if (m.t === 'msg') {
      if (m.reset) { // a new game: named, so that two players who both press "Play again" start it once
        const ep = String(m.reset).slice(0, 40);
        if (ep === room.epoch) return;
        room.epoch = ep; room.log = []; room.sealed = {};
      }
      const to = typeof m.to === 'number' && m.to >= 0 && m.to < room.max ? m.to : -1; // -1: every seat
      room.log.push(to < 0 ? { from: a.seat, d: m.d } : { from: a.seat, to, d: m.d });
      if (room.log.length > 600) room.log.splice(0, room.log.length - 600);
      await this.ctx.storage.put('room', room);
      const out = { t: 'msg', from: a.seat, d: m.d, reset: !!m.reset };
      if (to < 0) this.broadcast(out, ws);
      else for (const o of this.ctx.getWebSockets('s' + to)) { if (o !== ws && o.readyState === 1) try { o.send(JSON.stringify(out)); } catch (e) { /* closing */ } }
    } else if (m.t === 'seal') {
      const k = String(m.k || '').slice(0, 40);
      const box = room.sealed[k] || (room.sealed[k] = {});
      box[a.seat] = m.d;
      if (Object.keys(box).length >= room.max) {
        delete room.sealed[k];
        room.log.push({ from: -1, k: k, d: box });
        await this.ctx.storage.put('room', room);
        this.broadcast({ t: 'unseal', k: k, d: box });
      } else {
        await this.ctx.storage.put('room', room);
        this.broadcast({ t: 'sealed', k: k, from: a.seat }, ws);
      }
    }
  }

  async webSocketClose(ws, code) {
    try { ws.close(code === 1005 || code === 1006 ? 1000 : code, 'bye'); } catch (e) { /* already closed */ }
    const room = await this.ctx.storage.get('room');
    if (room) this.broadcast({ t: 'presence', seats: this.seatInfo(room) }, ws);
  }
  async webSocketError(ws) { return this.webSocketClose(ws, 1011); }

  async alarm() {
    const room = await this.ctx.storage.get('room');
    if (!room) return;
    if (Date.now() - room.touched >= DAY && this.ctx.getWebSockets().length === 0) await this.ctx.storage.deleteAll();
    else await this.ctx.storage.setAlarm(room.touched + DAY + 60000);
  }
}
