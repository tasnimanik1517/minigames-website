/*! MiniGames SDK v1. Shared runtime for every game frame:
 * per-game storage, theme sync, sound effects, pause/resume, parent messaging,
 * and an ad-break hook that is ready for Google's H5 Games Ads (Ad Placement API). */
(function () {
  'use strict';
  var root = document.documentElement;
  var slug = root.getAttribute('data-slug') || 'game';
  var origin = location.origin;
  var inFrame = false;
  try { inFrame = window.parent && window.parent !== window; } catch (e) { inFrame = true; }

  function lsGet(k, d) { try { var v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage blocked */ } }

  function applyTheme(t) {
    if (t === 'dark' || t === 'light') root.setAttribute('data-theme', t);
    else root.removeAttribute('data-theme');
  }
  applyTheme(lsGet('mg:theme', ''));

  // A renamed game keeps the scores saved under its old slug.
  var former = root.getAttribute('data-former');
  if (former) {
    try {
      var pre = 'mg:' + former + ':', keys = [];
      for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k && k.indexOf(pre) === 0) keys.push(k); }
      keys.forEach(function (k) { var nk = 'mg:' + slug + ':' + k.slice(pre.length); if (localStorage.getItem(nk) === null) localStorage.setItem(nk, localStorage.getItem(k)); localStorage.removeItem(k); });
    } catch (e) { /* storage blocked */ }
  }

  function post(type, data) {
    if (!inFrame) return;
    try { window.parent.postMessage({ mg: 1, type: type, slug: slug, data: data || {} }, origin === 'null' ? '*' : origin); } catch (e) { /* ignore */ }
  }

  /* ---------- sound (tiny WebAudio synth, no audio files) ---------- */
  var muted = !!lsGet('mg:muted', false);
  var ctx = null;
  function audio() {
    if (!ctx) {
      var C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      try { ctx = new C(); } catch (e) { return null; }
    }
    if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) { /* ignore */ } }
    return ctx;
  }
  function tone(freq, dur, type, vol, slideTo, delay) {
    if (muted) return;
    var c = audio(); if (!c) return;
    var t0 = c.currentTime + (delay || 0);
    var o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol || 0.06, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(c.destination);
    o.start(t0); o.stop(t0 + dur + 0.03);
  }
  var sfx = {
    tap: function () { tone(560, 0.05, 'triangle', 0.05); },
    place: function () { tone(420, 0.07, 'triangle', 0.08, 300); },
    eat: function () { tone(660, 0.06, 'square', 0.035, 990); },
    bonus: function () { tone(784, 0.08, 'square', 0.04); tone(1175, 0.12, 'square', 0.04, 0, 0.07); },
    good: function () { tone(659, 0.09, 'triangle', 0.07); tone(880, 0.12, 'triangle', 0.07, 0, 0.08); },
    bad: function () { tone(240, 0.28, 'sawtooth', 0.05, 110); },
    draw: function () { tone(440, 0.12, 'triangle', 0.05); tone(440, 0.12, 'triangle', 0.05, 0, 0.14); },
    win: function () { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, 0.16, 'triangle', 0.07, 0, i * 0.09); }); },
    lose: function () { [392, 330, 262].forEach(function (f, i) { tone(f, 0.2, 'triangle', 0.06, 0, i * 0.12); }); }
  };

  /* ---------- pause / resume ---------- */
  var pauseCbs = [], resumeCbs = [];
  function firePause() { pauseCbs.forEach(function (f) { try { f(); } catch (e) { console.error(e); } }); }
  function fireResume() { resumeCbs.forEach(function (f) { try { f(); } catch (e) { console.error(e); } }); }
  document.addEventListener('visibilitychange', function () { if (document.hidden) firePause(); });
  window.addEventListener('blur', function () { firePause(); });

  /* ---------- messages from the page that hosts the frame ---------- */
  window.addEventListener('message', function (e) {
    if (e.source !== window.parent) return;
    if (origin !== 'null' && e.origin !== origin) return;
    var d = e.data;
    if (!d || d.mgHost !== 1) return;
    if (d.type === 'theme') applyTheme(d.theme);
    else if (d.type === 'pause') firePause();
    else if (d.type === 'resume') fireResume();
    else if (d.type === 'online') { if (playOnline) playOnline(); } // the online button under the game
    else if (d.type === 'key' && d.key) {
      // Keys pressed on the host page while the game is the main focus are forwarded here.
      document.dispatchEvent(new KeyboardEvent('keydown', { key: d.key, code: d.code || '', bubbles: true, cancelable: true }));
    }
  });

  var guardEl = null, guardUntil = 0;
  document.addEventListener('click', function (e) { // keyboard clicks have detail 0
    if (guardEl && e.detail === 0 && performance.now() < guardUntil && guardEl.contains(e.target)) { e.preventDefault(); e.stopPropagation(); }
  }, true);
  /* ---------- online play: a room per shared link, moves relayed by the site's worker ---------- */
  var CODE_ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  function randCode(n) {
    var out = '', r = new Uint8Array(n);
    try { crypto.getRandomValues(r); } catch (e) { for (var j = 0; j < n; j++) r[j] = Math.random() * 256; }
    for (var i = 0; i < n; i++) out += CODE_ABC[r[i] % CODE_ABC.length];
    return out;
  }
  function pageSearch() { // the room code can be on this frame's address or on the page that hosts it
    var q = location.search;
    try { if (!/[?&]room=/.test(q) && inFrame) q = window.parent.location.search; } catch (e) { /* other origin */ }
    return q;
  }
  function pagePath() { try { return inFrame ? window.parent.location.pathname : location.pathname; } catch (e) { return location.pathname; } }
  // Invite links look like /bn/ludo/join/ABC123. The site's worker answers that address with its own
  // link preview, so a link pasted into Messenger, WhatsApp and the like opens the game room, not just
  // the game page. On a computer without that worker (localhost) the plain ?room= form is used.
  function joinLinks() { return !/^(localhost|127\.|0\.0\.0\.0|\[)/.test(location.hostname) && location.protocol === 'https:'; }
  function onGamePage(path) { return new RegExp('/' + slug + '/(join/[A-Za-z0-9]{4,8}/?)?$').test(path); }
  function pageUrl() { try { return inFrame ? window.parent.location : location; } catch (e) { return location; } }
  function setRoomInUrl(code) { // keeps the link in the address bar, so a reload rejoins the same game
    var w = window; try { if (inFrame) w = window.parent; void w.location.pathname; } catch (e) { w = window; }
    try {
      var u = new URL(w.location.href);
      u.searchParams.delete('room'); u.searchParams.delete('pid');
      if (onGamePage(u.pathname)) { // the game's page: show the invite link itself, so a copied address works too
        var gp = u.pathname.replace(/join\/[A-Za-z0-9]{4,8}\/?$/, '');
        if (code && joinLinks()) u.pathname = gp + 'join/' + code; else { u.pathname = gp; if (code) u.searchParams.set('room', code); }
      } else if (code) u.searchParams.set('room', code);
      w.history.replaceState(w.history.state, '', u.pathname + u.search + u.hash);
    } catch (e) { /* ignore */ }
  }
  function gamePath() { // the game's page in the language being played, so a friend who opens the link gets that language too
    try { var pp = window.parent.location.pathname.replace(/join\/[A-Za-z0-9]{4,8}\/?$/, ''); if (inFrame && /\/$/.test(pp) && pp.indexOf('/' + slug + '/') >= 0) return pp; } catch (e) { /* other origin */ }
    var hl = /[?&]hl=([a-z-]+)/.exec(location.search);
    return '/' + (hl ? hl[1] + '/' : '') + slug + '/';
  }
  function playerId() { // one id per browser tab: two tabs are two players
    var k = 'mg:player', v = null;
    // a game moved from an app's built-in browser to the real browser keeps the same seat ("Open in browser")
    var moved = /[?&]pid=([A-Za-z0-9]{12,32})(&|$)/.exec(pageSearch());
    try { v = moved ? moved[1] : sessionStorage.getItem(k); if (!v) v = randCode(20); sessionStorage.setItem(k, v); } catch (e) { v = v || (moved ? moved[1] : randCode(20)); }
    return v;
  }
  var playOnline = null; // opens the game's own online screen, see MG.onPlayOnline
  /** True when the page was opened at /<game>/#online (the home page links there). The mark is then taken
   *  off the address, so a reload or a copied address opens the game as usual. */
  function openedOnline() {
    var w = window; try { if (inFrame) w = window.parent; void w.location.hash; } catch (e) { w = window; }
    try {
      if (w.location.hash !== '#online') return false;
      w.history.replaceState(w.history.state, '', w.location.pathname + w.location.search);
      return true;
    } catch (e) { return false; }
  }
  function pageMeta(name) { // text the game's page carries in the language being played
    try { var m = window.parent.document.querySelector('meta[name="' + name + '"]'); return m ? m.content : ''; } catch (e) { return ''; }
  }
  var roomMatch = /[?&]room=([A-Za-z0-9]{4,8})/.exec(pageSearch()) || /\/join\/([A-Za-z0-9]{4,8})\/?$/.exec(pagePath());

  function online(cfg) {
    var h = MG.h, n = Math.min(4, Math.max(2, cfg.seats || 2));
    var code = (online.code || randCode(6)).toUpperCase(), me = playerId();
    var joining = !!(roomMatch && online.code && online.code.toUpperCase() === roomMatch[1].toUpperCase());
    // rooms this browser made, so the maker who opens their own link again is noticed (see ownLinkCard)
    var hosted = lsGet('mg:hosted', {}), hostId = joining ? hosted[slug + ':' + code] : null;
    if (!online.code) {
      hosted[slug + ':' + code] = me;
      var hk = Object.keys(hosted); if (hk.length > 20) delete hosted[hk[0]];
      lsSet('mg:hosted', hosted);
    }
    var ws = null, dialed = false, tries = 0, timer = 0, ping = 0, left = false, started = false, everConnected = false, gone = {};
    var api = { seat: -1, seats: n, code: code, link: '', send: send, sendTo: sendTo, seal: seal, leave: leave, players: [], signal: signal, on: on };
    var subs = { sig: [], welcome: [], presence: [], leave: [] };
    function on(type, fn) { if (subs[type]) subs[type].push(fn); }
    function emit(type, a, b) { subs[type].forEach(function (fn) { try { fn(a, b); } catch (e) { /* a listener's error must not stop the game */ } }); }
    var u = pageUrl();
    api.link = u.protocol + '//' + u.host + gamePath() + (joinLinks() ? 'join/' + code : '?room=' + code);
    online.code = code; setRoomInUrl(code);

    /* the invite / waiting card and the "friend is offline" bar */
    var ov = h('div', { class: 'mg-overlay mg-net', hidden: true });
    var bar = h('div', { class: 'mg-net-bar', role: 'status', hidden: true });
    cfg.root.append(ov, bar);
    function card(parts) { ov.innerHTML = ''; ov.append(h('div', { class: 'mg-card mg-net-card', role: 'dialog', 'aria-label': 'Play online' }, parts)); ov.hidden = false; }
    function stopBtn(label) {
      var b = h('button', { class: 'mg-linkbtn', type: 'button', text: label || 'Play offline instead' });
      b.addEventListener('click', function () { leave(); if (cfg.onLeave) cfg.onLeave(); });
      return b;
    }
    function waitLine(text) { return h('p', { class: 'mg-net-wait' }, h('span', { class: 'mg-net-spin', 'aria-hidden': 'true' }), text); }
    function inviteCard() {
      var field = h('input', { class: 'mg-net-link', type: 'text', readonly: true, value: api.link, 'aria-label': 'Invite link', spellcheck: 'false' });
      field.addEventListener('focus', function () { field.select(); });
      var copy = h('button', { class: 'mg-btn is-small', type: 'button', text: 'Copy link' });
      copy.addEventListener('click', function () {
        function ok() { copy.textContent = 'Copied!'; MG.sfx.good(); setTimeout(function () { copy.textContent = 'Copy link'; }, 1800); }
        try { navigator.clipboard.writeText(api.link).then(ok, function () { field.select(); document.execCommand('copy'); ok(); }); }
        catch (e) { field.select(); try { document.execCommand('copy'); ok(); } catch (e2) { /* ignore */ } }
      });
      var row = h('div', { class: 'mg-row' }, copy);
      if (navigator.share) {
        var sh = h('button', { class: 'mg-btn is-small is-secondary', type: 'button', text: 'Share' });
        sh.addEventListener('click', function () { navigator.share({ title: cfg.what || document.title, text: pageMeta('mg:invite-title') || 'Play ' + (cfg.what || 'a game') + ' with me!', url: api.link }).catch(function () {}); });
        row.append(sh);
      }
      var need = n - api.players.length;
      card([h('div', { class: 'mg-net-emoji', 'aria-hidden': 'true', text: '🔗' }),
        h('h2', { class: 'mg-title', text: n > 2 ? 'Play with friends' : 'Play with a friend' }),
        h('p', { class: 'mg-sub', text: n > 2 ? 'Send this link to your friends. The game starts as soon as everyone has opened it.' : 'Send this link to a friend. The game starts as soon as they have opened it.' }),
        field, row,
        waitLine(n > 2 && api.players.length > 1 ? (need === 1 ? 'Waiting for 1 more player…' : 'Waiting for ' + need + ' more players…') : 'Waiting for your friend…'),
        stopBtn()]);
      MG.focusSafe(copy);
    }
    function joiningCard(text) {
      card([h('div', { class: 'mg-net-emoji', 'aria-hidden': 'true', text: '🎮' }),
        h('h2', { class: 'mg-title', text: 'Joining the game' }), waitLine(text || 'Connecting…'), stopBtn()]);
    }
    function problemCard(title, text, tryAgain) {
      var again = h('button', { class: 'mg-btn is-small', type: 'button', text: tryAgain ? 'Try again' : 'Start a new online game' });
      again.addEventListener('click', tryAgain || function () { leave(); online.code = null; if (cfg.onRestart) cfg.onRestart(); else if (cfg.onLeave) cfg.onLeave(); });
      card([h('div', { class: 'mg-net-emoji', 'aria-hidden': 'true', text: '😕' }), h('h2', { class: 'mg-title', text: title }),
        h('p', { class: 'mg-sub', text: text }), h('div', { class: 'mg-row' }, again), stopBtn()]);
    }
    // The person who made the link opened it again (in another tab, or pasted it into their own browser).
    // Joining from here would take the friend's seat, so ask first.
    function ownLinkCard() {
      var here = h('button', { class: 'mg-btn is-small', type: 'button', text: 'Continue my game here' });
      here.addEventListener('click', function () { me = hostId; try { sessionStorage.setItem('mg:player', me); } catch (e) { /* ignore */ } showWaiting(); connect(); });
      var other = h('button', { class: 'mg-linkbtn', type: 'button', text: 'Join as the other player' });
      other.addEventListener('click', function () { showWaiting(); connect(); });
      card([h('div', { class: 'mg-net-emoji', 'aria-hidden': 'true', text: '🔗' }), h('h2', { class: 'mg-title', text: 'This is your own invite link' }),
        h('p', { class: 'mg-sub', text: 'You started this game in another tab. Send the link to your friend: the game starts when they open it.' }),
        h('div', { class: 'mg-row' }, here), other, stopBtn()]);
      MG.focusSafe(here);
    }
    function showWaiting() { if (api.seat === 0 || !joining) inviteCard(); else joiningCard(); }
    function update() {
      if (left) return;
      var filled = api.players.length >= n;
      if (!filled) { if (api.seat === 0 || everConnected && api.seat >= 0) inviteCard(); return; }
      ov.hidden = true;
      var awayList = api.players.filter(function (p) { return p.seat !== api.seat && !p.online; }), away = awayList.length;
      var quit = awayList.some(function (p) { return gone[p.seat]; });
      bar.hidden = !away;
      bar.textContent = !away ? '' : quit ? (n > 2 ? 'A player left the game.' : 'Your friend left the game.') :
        n > 2 ? (away > 1 ? away + ' players are offline. Waiting for them to come back…' : 'A player is offline. Waiting for them to come back…') : 'Your friend is offline. Waiting for them to come back…';
    }

    /* the connection */
    function wsUrl() { return (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/api/room/' + slug + '/' + code + '?cid=' + me + '&seats=' + n; }
    function connect() {
      if (left) return;
      clearTimeout(timer); dialed = true;
      var sock;
      try { sock = ws = new WebSocket(wsUrl()); } catch (e) { retry(); return; }
      // every handler checks that its socket is still the current one: a socket that was given up on
      // (the page came back from the background) must not close the new one's game
      sock.onopen = function () { if (sock !== ws) return; tries = 0; clearInterval(ping); ping = setInterval(function () { raw({ t: 'ping' }); }, 25000); };
      sock.onmessage = function (e) { if (sock !== ws) return; var m; try { m = JSON.parse(e.data); } catch (x) { return; } handle(m); };
      sock.onclose = function (e) {
        if (sock !== ws) return;
        clearInterval(ping); ws = null;
        if (left) return;
        if (e.code === 4000) { problemCard('This game is full', 'Everyone this link was for is already playing. Start your own online game and send your friend the new link.'); return; }
        if (e.code === 4001) { leftQuietly(); problemCard('Opened in another tab', 'This game is now running in your other tab or window.'); return; }
        retry();
      };
    }
    function retry() {
      tries++;
      if (!everConnected && tries >= 7) { // about half a minute of tries
        problemCard('Online play is not available', 'We could not reach the game server. Check your connection and try again.', function () { tries = 0; showWaiting(); connect(); });
        return;
      }
      if (started) { bar.hidden = false; bar.textContent = 'Connection lost. Reconnecting…'; }
      clearTimeout(timer); timer = setTimeout(connect, Math.min(6000, 400 * Math.pow(2, tries)));
    }
    // A phone stops a page's connection while another app (Messenger, WhatsApp) is open. Reconnect at
    // once when the page is back, instead of waiting for the next try, so a friend who joined meanwhile
    // starts the game right away.
    function wake() {
      if (left || !dialed || document.hidden) return;
      if (ws && ws.readyState === 1) { raw({ t: 'ping' }); return; }
      if (ws && ws.readyState === 0) return;
      tries = 0; connect();
    }
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('online', wake);
    window.addEventListener('pageshow', wake);
    window.addEventListener('focus', wake);
    function leftQuietly() { left = true; clearInterval(ping); clearTimeout(timer); }
    function raw(m) { if (ws && ws.readyState === 1) { ws.send(JSON.stringify(m)); return true; } return false; }
    function handle(m) {
      if (m.t === 'welcome') {
        everConnected = true; api.seat = m.seat; n = api.seats = m.max; api.players = m.seats;
        if (api.players.length >= n) {
          var first = !started; started = true; ov.hidden = true;
          if (cfg.onStart) cfg.onStart({ seat: api.seat, seats: n, log: m.log || [], resumed: !first });
        }
        update(); emit('welcome', m);
      } else if (m.t === 'left') {
        gone[m.seat] = true; update();
      } else if (m.t === 'presence') {
        var wasFull = api.players.length >= n;
        api.players = m.seats;
        api.players.forEach(function (p) { if (p.online) delete gone[p.seat]; });
        update();
        if (!wasFull && api.players.length >= n && !started) {
          started = true; MG.sfx.good();
          if (cfg.onStart) cfg.onStart({ seat: api.seat, seats: n, log: [], resumed: false });
        }
        if (cfg.onPresence) cfg.onPresence(api.players);
        emit('presence', api.players);
      } else if (m.t === 'sig') { emit('sig', m.d, m.from); }
      else if (m.t === 'msg') { if (cfg.onMsg) cfg.onMsg(m.d, m.from); }
      else if (m.t === 'unseal') { if (cfg.onUnseal) cfg.onUnseal(m.k, m.d); }
      else if (m.t === 'sealed') { if (cfg.onSealed) cfg.onSealed(m.k, m.from); }
    }
    // newGame: a name for the game this message starts (such as 'r3' for round 3). The room keeps only the
    // moves since the last new game, and when both players start the same one, the second is dropped.
    function send(d, newGame) { return raw(newGame ? { t: 'msg', d: d, reset: String(newGame) } : { t: 'msg', d: d }); }
    // sendTo: a move only one seat gets (and sees again after a reload), such as the cards dealt to that player
    function sendTo(seat, d) { return raw({ t: 'msg', d: d, to: seat }); }
    function seal(k, d) { return raw({ t: 'seal', k: String(k), d: d }); }
    // signal: a message for one seat (or every seat when `to` is null) that the room passes on but never
    // keeps, used to set up voice chat.
    function signal(to, d) { return raw(typeof to === 'number' ? { t: 'sig', to: to, d: d } : { t: 'sig', d: d }); }
    function leave() {
      emit('leave');
      raw({ t: 'bye' }); leftQuietly();
      try { if (ws) ws.close(1000, 'left'); } catch (e) { /* ignore */ }
      ov.remove(); bar.remove();
      online.code = null; setRoomInUrl(null);
    }

    if (hostId && hostId !== me) ownLinkCard();
    else { showWaiting(); connect(); }
    return api;
  }
  online.code = roomMatch ? roomMatch[1].toUpperCase() : null;

  /* ---------- voice chat: players talk to each other while they play online ----------
   * Peer to peer (WebRTC): each player's microphone goes straight to every other player in the chat
   * (a mesh; works well for up to 6 players). The game's online room only carries the set-up messages.
   * A free public STUN server helps the browsers find each other; /api/ice adds a TURN relay when the
   * site has one set up, for networks that block a direct link. */
  var VOICE_ICONS = {
    mic: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/></svg>',
    micOff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 9.3V6a3 3 0 0 0-5.7-1.3M9 9v2a3 3 0 0 0 4.6 2.5M5.5 11a6.5 6.5 0 0 0 10.4 5.2M18.5 11c0 .8-.1 1.5-.4 2.2M12 17.5V21M3 3l18 18"/></svg>',
    leave: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 14.5c4.8-4.6 12.2-4.6 17 0l-2.4 2.6-3.3-1.4v-2.6a10 10 0 0 0-5.6 0v2.6l-3.3 1.4Z" fill="currentColor"/></svg>',
    speaker: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5Z" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/></svg>'
  };
  var STUN = [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }];
  var iceAsk = null, iceAt = 0;
  function iceServers() { // asked once, again after 5 hours (relay passwords last 6)
    if (!iceAsk || Date.now() - iceAt > 5 * 3600 * 1000) {
      iceAt = Date.now();
      var ask;
      try { ask = fetch('/api/ice', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }); } catch (e) { ask = Promise.resolve(null); }
      var slow = new Promise(function (res) { setTimeout(function () { res(null); }, 4000); }); // never keep a player waiting on it
      iceAsk = Promise.race([ask, slow])
        .then(function (j) { if (j && Array.isArray(j.iceServers) && j.iceServers.length) return j.iceServers; iceAt = 0; return STUN; }, function () { iceAt = 0; return STUN; });
    }
    return iceAsk;
  }
  // Apps such as Messenger, Facebook and Instagram open links in their own small browser, where the
  // microphone is usually not allowed. The game still works there; voice chat needs the real browser.
  var UA = navigator.userAgent || '';
  var IN_APP = /FBAN|FBAV|FB_IAB|FBIOS|FB4A|FBMD|Messenger|Instagram|Line\/|MicroMessenger|Snapchat|musical_ly|BytedanceWebview|TikTok/i.test(UA);
  var ANDROID = /Android/i.test(UA);
  function appNotice(net, root) {
    var h = MG.h, url = location.protocol + '//' + location.host + gamePath() + '?room=' + net.code + '&pid=' + playerId();
    var box = h('div', { class: 'mg-voice-app', role: 'status' });
    var close = h('button', { class: 'mg-voice-app-x', type: 'button', 'aria-label': 'Close', html: '&times;' });
    close.addEventListener('click', function () { box.hidden = true; });
    var row = h('div', { class: 'mg-row' });
    if (ANDROID) {
      var host = url.replace(/^https?:\/\//, '');
      row.append(h('a', { class: 'mg-btn is-small', target: '_top', rel: 'noopener', text: 'Open in Chrome',
        href: 'intent://' + host + '#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=' + encodeURIComponent(url) + ';end' }));
    }
    var copy = h('button', { class: 'mg-btn is-small' + (ANDROID ? ' is-secondary' : ''), type: 'button', text: 'Copy link' });
    copy.addEventListener('click', function () {
      function ok() { copy.textContent = 'Copied!'; setTimeout(function () { copy.textContent = 'Copy link'; }, 1800); }
      try { navigator.clipboard.writeText(url).then(ok, function () { window.prompt('', url); }); } catch (e) { window.prompt('', url); }
    });
    row.append(copy);
    box.append(close, h('p', { text: 'Voice chat does not work inside this app. To talk, open the game in your browser.' }),
      ANDROID ? '' : h('p', { class: 'mg-voice-app-how', text: 'Tap ⋯ in this app and choose Open in browser, or copy the link and open it in Safari.' }), row);
    (root || document.body).append(box);
    return box;
  }
  /** Voice chat for an online game. net: what MG.online returned. cfg: { root } (where the notes show).
   *  Returns { el, leave } : el holds the buttons for the game's top bar. */
  function voice(net, cfg) {
    cfg = cfg || {};
    var h = MG.h, MAX = 6;
    var on = false, joining = false, joinSeq = 0, stream = null, muted = false, ice = STUN, peers = {}, others = {}, gone = false, noteTimer = 0;
    var sid = randCode(8); // this voice chat on this page; a reload gets a new one, so the others know to call again
    var el = h('div', { class: 'mg-voice' });
    var joinBtn = h('button', { class: 'mg-chip mg-voice-join', type: 'button' });
    var muteBtn = h('button', { class: 'mg-icon-btn mg-voice-mute', type: 'button', hidden: true });
    var count = h('span', { class: 'mg-pill mg-voice-count', hidden: true });
    var leaveBtn = h('button', { class: 'mg-icon-btn mg-voice-leave', type: 'button', hidden: true, 'aria-label': 'Leave voice chat', title: 'Leave voice chat', html: VOICE_ICONS.leave });
    var note = h('div', { class: 'mg-voice-note', role: 'status', hidden: true });
    var sink = h('div', { class: 'mg-voice-sink', hidden: true });
    el.append(joinBtn, count, muteBtn, leaveBtn);
    (cfg.root || document.body).append(note, sink);

    function track() { return stream ? stream.getAudioTracks()[0] || null : null; }
    function say(text, ms) {
      clearTimeout(noteTimer);
      note.textContent = text || ''; note.hidden = !text;
      if (text) noteTimer = setTimeout(function () { note.hidden = true; }, ms || 6000);
    }
    function connected() { var n = 0; for (var k in peers) if (peers[k].live) n++; return n; }
    function othersIn() { var n = 0; for (var k in others) n++; return n; }
    function render() {
      if (gone) return;
      joinBtn.hidden = on; muteBtn.hidden = !on; leaveBtn.hidden = !on; count.hidden = !on;
      joinBtn.disabled = false;
      var waiting = othersIn();
      joinBtn.classList.toggle('is-invite', !joining && waiting > 0);
      joinBtn.innerHTML = VOICE_ICONS.mic + '<span></span>';
      joinBtn.lastChild.textContent = joining ? 'Connecting…' : waiting > 0 ? 'Join voice chat' : 'Voice chat';
      joinBtn.setAttribute('aria-label', joining ? 'Cancel connecting voice chat' : waiting > 0 ? 'Join voice chat' : 'Start voice chat');
      joinBtn.setAttribute('title', joining ? 'Tap to cancel' : '');
      if (on) {
        var off = !track() || muted;
        muteBtn.innerHTML = off ? VOICE_ICONS.micOff : VOICE_ICONS.mic;
        muteBtn.classList.toggle('is-off', off);
        muteBtn.disabled = !track();
        var lbl = !track() ? 'Microphone off' : muted ? 'Turn microphone on' : 'Mute microphone';
        muteBtn.setAttribute('aria-label', lbl); muteBtn.setAttribute('title', lbl);
        count.innerHTML = VOICE_ICONS.speaker + '<b></b>';
        count.lastChild.textContent = String(connected());
        count.setAttribute('title', 'Players you can hear'); count.setAttribute('aria-label', 'Players you can hear: ' + connected());
      }
    }

    /* one connection per other player */
    function drop(seat) {
      var p = peers[seat]; if (!p) return;
      delete peers[seat]; clearTimeout(p.fix);
      try { p.pc.close(); } catch (e) { /* closed */ }
      if (p.audio) { p.audio.srcObject = null; p.audio.remove(); }
      render();
    }
    function peer(seat, id) {
      drop(seat);
      var pc = new RTCPeerConnection({ iceServers: ice });
      var p = peers[seat] = { pc: pc, id: id || randCode(6), sid: others[seat] || '', audio: null, wait: [], live: false, tries: 0, fix: 0 };
      pc.onicecandidate = function (e) { if (e.candidate && peers[seat] === p) net.signal(seat, { k: 'ice', i: p.id, c: e.candidate.toJSON ? e.candidate.toJSON() : { candidate: e.candidate.candidate, sdpMid: e.candidate.sdpMid, sdpMLineIndex: e.candidate.sdpMLineIndex } }); };
      pc.ontrack = function (e) {
        if (peers[seat] !== p) return;
        if (!p.audio) { p.audio = h('audio', { autoplay: true, playsinline: true }); sink.append(p.audio); }
        p.audio.srcObject = e.streams && e.streams[0] ? e.streams[0] : new MediaStream([e.track]);
        play(p.audio);
      };
      pc.onconnectionstatechange = function () {
        if (peers[seat] !== p) return;
        var st = pc.connectionState;
        p.live = st === 'connected';
        clearTimeout(p.fix);
        if (st === 'connected') p.tries = 0;
        else if (st === 'disconnected' || st === 'failed') mend(seat, p, st === 'failed' ? 300 : 2500);
        render();
      };
      return p;
    }
    // A dropped link: the player with the lower seat first restarts the network path on the same call
    // (voices come back in a second or two); if that does not work, both start a fresh call.
    function mend(seat, p, wait) {
      clearTimeout(p.fix);
      p.fix = setTimeout(function () {
        if (peers[seat] !== p || p.pc.connectionState === 'connected') return;
        p.tries++;
        if (p.tries <= 2) {
          if (net.seat < seat && p.pc.signalingState === 'stable') offer(seat, p, true);
          mend(seat, p, 4000);
        } else {
          drop(seat);
          if (on && others[seat]) net.signal(seat, { k: 'join', s: sid });
        }
      }, wait);
    }
    function useMic(pc) {
      pc.getTransceivers().forEach(function (t) {
        if (t.stopped || !t.sender) return;
        try { t.direction = 'sendrecv'; } catch (e) { /* ignore */ }
        t.sender.replaceTrack(track()).catch(function () { /* ignore */ });
      });
    }
    function call(seat) { // the player with the lower seat makes the offer
      var p = peer(seat), pc = p.pc;
      pc.addTransceiver('audio', { direction: 'sendrecv' });
      useMic(pc);
      offer(seat, p, false);
    }
    function offer(seat, p, restart) {
      var pc = p.pc;
      pc.createOffer(restart ? { iceRestart: true } : undefined).then(function (o) { return pc.setLocalDescription({ type: 'offer', sdp: tune(o.sdp) }); })
        .then(function () { if (peers[seat] === p) net.signal(seat, { k: 'offer', i: p.id, s: pc.localDescription.sdp, r: restart ? 1 : 0 }); })
        .catch(function () { if (peers[seat] === p && !restart) drop(seat); });
    }
    function answer(seat, id, sdp, restart) {
      var old = peers[seat];
      var p = restart && old && old.id === id && old.pc.signalingState === 'stable' ? old : peer(seat, id), pc = p.pc;
      pc.setRemoteDescription({ type: 'offer', sdp: sdp })
        .then(function () { useMic(pc); flush(p); return pc.createAnswer(); })
        .then(function (a) { return pc.setLocalDescription({ type: 'answer', sdp: tune(a.sdp) }); })
        .then(function () { if (peers[seat] === p) net.signal(seat, { k: 'answer', i: p.id, s: pc.localDescription.sdp }); })
        .catch(function () { if (peers[seat] === p) drop(seat); });
    }
    // Opus for speech: forward error correction (a lost packet is rebuilt from the next one), steady
    // bitrate, mono. Keeps voices clear on a weak mobile connection.
    function tune(sdp) {
      var m = /a=rtpmap:(\d+) opus\/48000/i.exec(sdp); if (!m) return sdp;
      var re = new RegExp('a=fmtp:' + m[1] + ' ([^\r\n]*)');
      var want = { useinbandfec: '1', usedtx: '0', stereo: '0', maxaveragebitrate: '32000' };
      if (re.test(sdp)) return sdp.replace(re, function (all, params) {
        var have = {}; params.split(';').forEach(function (kv) { var i = kv.indexOf('='); if (i > 0) have[kv.slice(0, i).trim()] = kv.slice(i + 1).trim(); });
        for (var k in want) have[k] = want[k];
        return 'a=fmtp:' + m[1] + ' ' + Object.keys(have).map(function (k) { return k + '=' + have[k]; }).join(';');
      });
      return sdp.replace(/(a=rtpmap:\d+ opus\/48000[^\r\n]*\r?\n)/i, '$1a=fmtp:' + m[1] + ' minptime=10;useinbandfec=1;usedtx=0;stereo=0;maxaveragebitrate=32000\r\n');
    }
    function flush(p) { var w = p.wait; p.wait = []; w.forEach(function (c) { p.pc.addIceCandidate(c).catch(function () { /* ignore */ }); }); }
    function link(seat) { if (on && net.seat >= 0 && net.seat < seat) call(seat); }
    function play(a) {
      var pr; try { pr = a.play(); } catch (e) { /* ignore */ }
      if (pr && pr.catch) pr.catch(function () { // the browser wants a tap before it plays sound
        say('Tap the game to hear the other players.', 9000);
        var go = function () { document.removeEventListener('pointerdown', go, true); note.hidden = true; [].forEach.call(sink.querySelectorAll('audio'), function (x) { try { x.play(); } catch (e) { /* ignore */ } }); };
        document.addEventListener('pointerdown', go, true);
      });
    }

    net.on('sig', function (d, from) {
      if (gone || !d || typeof from !== 'number' || from === net.seat || from < 0 || from >= MAX) return;
      var their = typeof d.s === 'string' && d.s.length <= 12 ? d.s : '1', cur = peers[from];
      if (d.k === 'join') {
        var was = others[from]; others[from] = their;
        if (!on) { if (!was) say('A player joined voice chat. Tap the microphone to join.', 7000); render(); return; }
        net.signal(from, { k: 'here', s: sid });
        // the same voice chat coming back after a blip keeps its call; a new one (a reload) gets a new call
        var keep = cur && cur.sid === their && cur.pc.connectionState !== 'failed' && cur.pc.connectionState !== 'closed';
        if (!keep) { drop(from); link(from); }
        render();
      }
      else if (d.k === 'here') { var fresh = others[from] !== their; others[from] = their; if (on && (fresh || !cur)) link(from); render(); }
      else if (d.k === 'bye') { delete others[from]; drop(from); render(); }
      else if (d.k === 'who') { if (on) net.signal(from, { k: 'here', s: sid }); }
      else if (!on) return;
      else if (d.k === 'offer' && typeof d.s === 'string' && typeof d.i === 'string') { if (!others[from]) others[from] = '1'; answer(from, d.i, d.s, !!d.r); }
      else if (d.k === 'answer' && typeof d.s === 'string' && cur && cur.id === d.i) {
        cur.pc.setRemoteDescription({ type: 'answer', sdp: d.s }).then(function () { flush(cur); }).catch(function () { if (peers[from] === cur) drop(from); });
      } else if (d.k === 'ice' && d.c && cur && cur.id === d.i) {
        if (cur.pc.remoteDescription) cur.pc.addIceCandidate(d.c).catch(function () { /* ignore */ }); else cur.wait.push(d.c);
      }
    });
    // After (re)connecting to the room: find who is talking, or say we are. Calls that are still up stay
    // up, because voice goes straight between the players and not through the room.
    net.on('welcome', function () { net.signal(null, on ? { k: 'join', s: sid } : { k: 'who' }); });
    net.on('presence', function (seats) { // someone who left the room: end calls that are not working
      (seats || []).forEach(function (s) { if (!s.online && !(peers[s.seat] && peers[s.seat].live)) { delete others[s.seat]; drop(s.seat); } });
      render();
    });
    net.on('leave', function () { leave(); destroy(); });

    function join() {
      if (on || joining || gone) return;
      if (!window.RTCPeerConnection) { say('Voice chat does not work in this browser.'); return; }
      var my = ++joinSeq;
      joining = true;
      say('Allow the microphone in your browser to talk. If you block it, you can still listen.', 12000);
      render();
      var md = navigator.mediaDevices;
      var mic = md && md.getUserMedia ? md.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false }) : Promise.reject({ name: 'NotSupportedError' });
      var why = '';
      var micWait = mic.then(function (s) { return s; }, function (e) { why = (e && e.name) || ''; return null; });
      // Some browsers leave the microphone prompt pending without showing it clearly (or the player
      // misses it). Never leave the button stuck on Connecting: after a short wait, join listen-only.
      // If the microphone arrives late, attach it then; if the player cancelled or left, stop it.
      var micSlow = new Promise(function (res) { setTimeout(function () { res('slow'); }, 12000); });
      Promise.all([iceServers(), Promise.race([micWait, micSlow])]).then(function (r) {
        if (my !== joinSeq || gone) { if (r[1] && r[1] !== 'slow') r[1].getTracks().forEach(function (t) { t.stop(); }); return; }
        joining = false;
        ice = r[0]; stream = r[1] === 'slow' ? null : r[1]; muted = false; on = true;
        if (r[1] === 'slow') {
          say('Microphone did not answer. You can still listen. To talk, leave voice chat and tap Voice chat again, then allow the microphone.', 10000);
          micWait.then(function (s) {
            if (!s) return;
            if (on && my === joinSeq && !stream) {
              stream = s; muted = false;
              for (var k in peers) useMic(peers[k].pc);
              say('Microphone is on. The others hear you once they join.', 5000);
              render();
            } else {
              s.getTracks().forEach(function (t) { t.stop(); });
            }
          });
        }
        else if (!stream) say(/^(NotAllowed|Security)Error$/.test(why) ? 'Microphone blocked. You can still listen. To talk, allow the microphone for this site in your browser.' : 'No microphone found. You can still listen to the other players.', 9000);
        else say('Voice chat is on. The others hear you once they join.', 5000);
        net.signal(null, { k: 'join', s: sid });
        MG.event('voice_join', { mic: !!stream });
        render();
      });
    }
    function cancelJoin() {
      if (!joining) return;
      joinSeq++; joining = false;
      say('Voice chat cancelled.', 4000);
      render();
    }
    function leave() {
      if (!on) return;
      on = false; net.signal(null, { k: 'bye' });
      for (var k in peers) drop(+k);
      if (stream) stream.getTracks().forEach(function (t) { t.stop(); });
      stream = null; muted = false; say(''); render();
    }
    function destroy() { gone = true; for (var k in peers) drop(+k); el.remove(); note.remove(); sink.remove(); if (notice) notice.remove(); }
    var notice = IN_APP ? appNotice(net, cfg.root) : null;
    joinBtn.addEventListener('click', function () { MG.sfx.tap(); if (joining) { cancelJoin(); return; } if (notice) notice.hidden = false; join(); });
    leaveBtn.addEventListener('click', function () { MG.sfx.tap(); leave(); });
    muteBtn.addEventListener('click', function () {
      var t = track(); if (!t) return;
      muted = !muted; t.enabled = !muted; MG.sfx.tap(); render();
    });
    window.addEventListener('pagehide', function () { if (on) net.signal(null, { k: 'bye' }); });
    render();
    return { el: el, leave: leave };
  }

  var MG = {
    slug: slug,
    store: {
      get: function (k, d) { return lsGet('mg:' + slug + ':' + k, d); },
      set: function (k, v) { lsSet('mg:' + slug + ':' + k, v); }
    },
    sfx: sfx,
    /** Play a single synth note: tone(frequencyHz, seconds, wave, volume, slideToHz, delaySeconds). Respects mute. */
    tone: function (f, d, type, vol, slide, delay) { tone(f, d, type, vol, slide, delay); },
    sound: {
      get muted() { return muted; },
      set: function (m) { muted = !!m; lsSet('mg:muted', muted); post('sound', { muted: muted }); },
      toggle: function () { this.set(!muted); if (!muted) sfx.tap(); return muted; }
    },
    onPause: function (cb) { pauseCbs.push(cb); },
    onResume: function (cb) { resumeCbs.push(cb); },
    /** Analytics-style event, forwarded to the host page (game_start, game_over, win, lose...). */
    event: function (name, data) { var p = { name: name }; if (data) for (var k in data) p[k] = data[k]; post('event', p); },
    ready: function () { post('ready'); },
    /** Ad break between rounds. Calls Google's adBreak() when the H5 Games Ads tag is present,
     *  otherwise finishes immediately. Always continue the game from `done`. */
    adBreak: function (type, name, done) {
      var finished = false;
      function finish() { if (finished) return; finished = true; if (done) done(); }
      if (typeof window.adBreak === 'function') {
        try {
          window.adBreak({
            type: type || 'next', name: name || slug,
            beforeAd: function () { firePause(); },
            afterAd: function () { /* game resumes in adBreakDone */ },
            adBreakDone: finish
          });
          setTimeout(finish, 12000); // never leave the player stuck
        } catch (e) { finish(); }
      } else { finish(); }
    },
    /** Celebration burst (skipped for people who prefer reduced motion). */
    confetti: function (amount) {
      try { if (matchMedia('(prefers-reduced-motion: reduce)').matches) return; } catch (e) { /* ignore */ }
      var c = document.createElement('canvas'), r = Math.min(window.devicePixelRatio || 1, 2);
      var W = innerWidth, H = innerHeight; c.width = W * r; c.height = H * r;
      c.className = 'mg-confetti'; document.body.appendChild(c);
      var x = c.getContext('2d'); x.scale(r, r);
      var cols = ['#FF6A3D', '#FFC22E', '#2F6BFF', '#1FB86E', '#E5487D', '#8B5CFF'], ps = [], n = amount || 110;
      for (var i = 0; i < n; i++) ps.push({ x: W / 2 + (Math.random() - .5) * W * .5, y: H * .42, vx: (Math.random() - .5) * 13, vy: -Math.random() * 15 - 5,
        s: 5 + Math.random() * 6, c: cols[i % cols.length], a: Math.random() * 6, va: (Math.random() - .5) * .35, k: i % 3 });
      var t0 = performance.now();
      (function f(t) {
        var e = t - t0; x.clearRect(0, 0, W, H); x.globalAlpha = Math.max(0, 1 - e / 1700);
        for (var j = 0; j < ps.length; j++) {
          var p = ps[j]; p.vy += .42; p.vx *= .985; p.x += p.vx; p.y += p.vy; p.a += p.va;
          x.save(); x.translate(p.x, p.y); x.rotate(p.a); x.fillStyle = p.c;
          if (p.k === 0) x.fillRect(-p.s, -p.s / 2.5, p.s * 2, p.s / 1.25);
          else if (p.k === 1) { x.beginPath(); x.arc(0, 0, p.s * .55, 0, 6.3); x.fill(); }
          else { x.beginPath(); x.moveTo(0, -p.s); x.lineTo(p.s * .8, p.s * .6); x.lineTo(-p.s * .8, p.s * .6); x.fill(); }
          x.restore();
        }
        if (e < 1700) requestAnimationFrame(f); else c.remove();
      })(t0);
    },
    /** Focus a dialog button, but ignore key presses on it for a moment, so a key that was still being
     *  pressed in the game (space, Enter) cannot press "Play again" by accident. Clicks and taps work at once. */
    focusSafe: function (el, ms) {
      if (!el) return;
      guardEl = el; guardUntil = performance.now() + (ms || 650);
      try { el.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
    },
    vibrate: function (ms) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* ignore */ } },
    /** Size a canvas for the device pixel ratio; returns the 2D context scaled to CSS pixels. */
    fitCanvas: function (canvas, w, h) {
      var r = Math.min(window.devicePixelRatio || 1, 3);
      canvas.width = Math.round(w * r); canvas.height = Math.round(h * r);
      canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
      var c = canvas.getContext('2d'); c.setTransform(r, 0, 0, r, 0, 0); return c;
    },
    /** Read a CSS custom property from :root (lets canvas games follow the theme). */
    css: function (name) { return getComputedStyle(root).getPropertyValue(name).trim(); },
    /** Small helper to build DOM: MG.h('button', {class:'mg-btn', onclick: fn}, 'Play') */
    h: function (tag, attrs) {
      var el = document.createElement(tag);
      if (attrs) for (var k in attrs) {
        var v = attrs[k];
        if (v == null || v === false) continue;
        if (k.slice(0, 2) === 'on' && typeof v === 'function') el.addEventListener(k.slice(2), v);
        else if (k === 'class') el.className = v;
        else if (k === 'text') el.textContent = v;
        else if (k === 'html') el.innerHTML = v;
        else el.setAttribute(k, v === true ? '' : v);
      }
      for (var i = 2; i < arguments.length; i++) {
        var ch = arguments[i];
        if (ch == null || ch === false) continue;
        if (Array.isArray(ch)) ch.forEach(function (c) { if (c != null) el.append(c); });
        else el.append(ch);
      }
      return el;
    },
    /** Compact "options" chip + dialog card, so settings never squeeze the board on phones.
     *  cfg = { overlay, title, summary: fn, groups: [{ label, items: [[value, text]], get, set, visible }], extra: fn -> [nodes] } */
    options: function (cfg) {
      var chip = MG.h('button', { class: 'mg-chip', type: 'button', 'aria-haspopup': 'dialog' });
      function refresh() {
        chip.innerHTML = '';
        chip.append(MG.h('span', { text: cfg.summary() }),
          MG.h('span', { class: 'mg-chip-caret', 'aria-hidden': 'true', html: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m7 10 5 5 5-5"/></svg>' }));
        chip.setAttribute('aria-label', 'Game options: ' + cfg.summary());
      }
      function open() {
        var ov = cfg.overlay; ov.innerHTML = '';
        var card = MG.h('div', { class: 'mg-card', role: 'dialog', 'aria-label': cfg.title || 'Options' },
          MG.h('h2', { class: 'mg-title', text: cfg.title || 'Options' }));
        cfg.groups.forEach(function (g) {
          if (g.visible && !g.visible()) return;
          var segEl = MG.h('div', { class: 'mg-seg', role: 'group', 'aria-label': g.label });
          g.items.forEach(function (it) {
            var b = MG.h('button', { type: 'button', 'aria-pressed': String(g.get() === it[0]), text: it[1] });
            b.addEventListener('click', function () {
              if (g.get() !== it[0]) { g.set(it[0]); MG.sfx.tap(); }
              refresh(); open(); // re-render: visibility of other groups can depend on this one
            });
            segEl.append(b);
          });
          card.append(MG.h('div', { class: 'mg-field' }, MG.h('span', { class: 'mg-label', text: g.label }), segEl));
        });
        if (cfg.extra) cfg.extra().forEach(function (n) { card.append(n); });
        var done = MG.h('button', { class: 'mg-btn is-small', type: 'button', text: 'Done' });
        done.addEventListener('click', close);
        card.append(done);
        ov.append(card); ov.hidden = false;
        try { (card.querySelector('[aria-pressed="true"]') || done).focus({ preventScroll: true }); } catch (e) { /* ignore */ }
      }
      function close() { cfg.overlay.hidden = true; if (cfg.onClose) cfg.onClose(); }
      chip.addEventListener('click', open);
      refresh();
      return { el: chip, refresh: refresh, open: open, close: close };
    },
    /** Shrink a flex area's content to fit when the frame is too short or narrow for it (a phone
     *  turned sideways, a small window). `el` is the area that takes the free space (flex: 1,
     *  min-height: 0); its whole content is zoomed down, never up. Returns a function to re-run
     *  after the content changes size (a longer word, a bigger board). */
    fit: function (el) {
      function run() {
        el.style.zoom = '';
        var jc = el.style.justifyContent;
        el.style.justifyContent = 'flex-start'; // overflow above a centred block does not count in scrollHeight
        var ch = el.clientHeight, cw = el.clientWidth, sh = el.scrollHeight, sw = el.scrollWidth;
        el.style.justifyContent = jc;
        if (!ch || !cw || !sh || !sw || (sh <= ch && sw <= cw)) return;
        var k = Math.min(1, (ch - 4) / sh, cw / sw); // 4px for shadows and borders at the edge
        if (k < 0.995) el.style.zoom = String(Math.max(0.45, Math.floor(k * 1000) / 1000));
      }
      var queued = false;
      function later() { if (queued) return; queued = true; requestAnimationFrame(function () { queued = false; run(); }); }
      // watch the parent, not el: el's own size changes with its zoom
      if (window.ResizeObserver && el.parentNode) new ResizeObserver(later).observe(el.parentNode);
      window.addEventListener('resize', later);
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(later);
      later();
      return later;
    },
    /** Player mode switch that stays visible under the board, so choosing who to play takes one tap.
     *  Takes the same cfg as MG.options: groups[0] is the mode (values cpu / pvp / online get icons) and shows
     *  as big buttons; the other visible groups show as small drop-down chips below it, then cfg.extra() nodes.
     *  Returns { el, refresh, open, close } like MG.options, so an engine can switch between the two. */
    modeBar: function (cfg) {
      var ICONS = {
        cpu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4.5" y="8" width="15" height="11" rx="3.5"/><path d="M12 4.5V8M2.5 13v2M21.5 13v2"/><circle cx="9.3" cy="13.2" r="1.2" fill="currentColor" stroke="none"/><circle cx="14.7" cy="13.2" r="1.2" fill="currentColor" stroke="none"/></svg>',
        pvp: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8.5" cy="8" r="3"/><circle cx="16.5" cy="9" r="2.5"/><path d="M3 19c0-3 2.5-5 5.5-5s5.5 2 5.5 5M14.5 14.2c.6-.2 1.3-.2 2-.2 2.6 0 4.5 1.8 4.5 4.5"/></svg>',
        online: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg>'
      };
      var el = MG.h('div', { class: 'mg-modes' });
      function render() {
        var f = document.activeElement, keep = f && el.contains(f) ? f.getAttribute('aria-label') || f.textContent : null;
        el.innerHTML = '';
        var mode = cfg.groups[0];
        var seg = MG.h('div', { class: 'mg-modeseg', role: 'group', 'aria-label': mode.label || 'Mode' });
        mode.items.forEach(function (it) {
          var b = MG.h('button', { type: 'button', 'aria-pressed': String(mode.get() === it[0]), html: (ICONS[it[0]] || '') + '<span>' + it[1] + '</span>' });
          b.addEventListener('click', function () { if (mode.get() !== it[0]) { MG.sfx.tap(); mode.set(it[0]); } render(); });
          seg.append(b);
        });
        el.append(seg);
        var row = MG.h('div', { class: 'mg-modesub' });
        cfg.groups.slice(1).forEach(function (g) {
          if (g.visible && !g.visible()) return;
          var sel = MG.h('select', { 'aria-label': g.label });
          g.items.forEach(function (it) { var o = MG.h('option', { value: String(it[0]), text: it[1] }); if (g.get() === it[0]) o.selected = true; sel.append(o); });
          sel.addEventListener('change', function () {
            var v = g.items.filter(function (it) { return String(it[0]) === sel.value; })[0];
            if (v) { MG.sfx.tap(); g.set(v[0]); } render();
          });
          row.append(MG.h('label', { class: 'mg-pick' }, MG.h('span', { text: g.label }), sel));
        });
        if (cfg.extra) cfg.extra().forEach(function (n) { if (n && n.tagName === 'BUTTON') row.append(n); });
        if (row.childNodes.length) el.append(row);
        if (keep) [].slice.call(el.querySelectorAll('button,select')).some(function (n) { if ((n.getAttribute('aria-label') || n.textContent) === keep) { n.focus(); return true; } });
      }
      render();
      return { el: el, refresh: render, open: function () {}, close: function () {} };
    },
    /** Online play with friends through a shared link (rooms live on /api/room, see worker.js).
     *  MG.online.code: the room code in the page address (?room=CODE), or null.
     *  MG.online(cfg) opens or joins a room and returns { send, seal, leave, seat, link }.
     *  cfg = { root, seats (2-4), what ("Tic Tac Toe"),
     *          onStart(info)        every seat is filled, or the player came back; info = { seat, seats, log, resumed }
 *                               (log: [{ from, d }] or [{ from: -1, k, d }] for unsealed keys, since the last new game),
     *          onMsg(data, from)    a move from another seat,
     *          onUnseal(key, all)   every seat sealed `key`; all = { seat: data },
     *          onSealed(key, from)  another seat sealed `key` (its data stays hidden),
     *          onPresence(seats)    [{ seat, online }],
     *          onLeave()            the player chose to stop playing online } */
    online: online,
    /** Voice chat for an online game: MG.voice(net, { root }) -> { el, leave }. See voice() above. */
    voice: voice,
    /** Registers the function that opens the game's "play online" screen: the button on the game's page calls it. */
    onPlayOnline: function (cb) { playOnline = cb; },
    openedOnline: openedOnline,
    /** The "Play online" chip that sits next to the options chip. */
    onlineButton: function (onClick) {
      var b = MG.h('button', { class: 'mg-chip is-online', type: 'button', 'aria-label': 'Play online with a friend',
        html: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg><span>Play online</span>' });
      b.addEventListener('click', onClick);
      return b;
    },
    themeChanged: function (cb) {
      new MutationObserver(cb).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
      if (window.matchMedia) {
        var mq = window.matchMedia('(prefers-color-scheme: dark)');
        if (mq.addEventListener) mq.addEventListener('change', cb);
      }
    }
  };
  window.MG = MG;

  /* PC view: when a square or tall game sits in a wide frame (a computer screen, a phone held sideways,
     full screen), the score bar and buttons move to a side column so the board can use the full height. */
  (function () {
    var tall = +(root.getAttribute('data-aspect') || 0);
    if (!tall || tall > 1.1 || (window.GAME_OPTIONS || {}).showcase) return;
    function check() {
      var w = window.innerWidth, h = window.innerHeight;
      root.classList.toggle('mg-wide', w >= 460 && h > 0 && w / h >= 1.3);
    }
    check();
    window.addEventListener('resize', check);
  })();
})();
