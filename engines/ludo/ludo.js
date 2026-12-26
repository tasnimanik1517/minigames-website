/* Ludo engine: race your four tokens round the board and home before anyone else.
 * Roll a 6 to bring a token out, land on an opponent to send it back to base, and
 * reach home by exact count. Play against the computer (1 or 3 opponents), with
 * friends on one device (2 to 4 players), or online with 2 to 4 friends, each on their own
 * device, with voice chat. Coloured start squares and stars are safe.
 * Options: { showcase: true } still frame for cover art. */
(function () {
  'use strict';
  var MG = window.MG, h = MG.h, o = window.GAME_OPTIONS || {};
  var SHOW = !!o.showcase;
  var reduce = false;
  try { reduce = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { /* ignore */ }
  var ICON = {
    soundOn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5Z" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>',
    soundOff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5Z" fill="currentColor"/><path d="m16 9 6 6M22 9l-6 6"/></svg>',
    restart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4h4"/></svg>',
    pause: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1.2"/><rect x="14" y="5" width="4" height="14" rx="1.2"/></svg>'
  };

  /* ---------- board geometry (15 x 15 grid, cell centres at c + .5) ---------- */
  var COLORS = [
    { name: 'Red', home: 'All four red tokens made it home first.', key: 'red', hex: '#E5483B', light: '#FBD3CF' },
    { name: 'Green', home: 'All four green tokens made it home first.', key: 'green', hex: '#21A35A', light: '#CDEFD9' },
    { name: 'Yellow', home: 'All four yellow tokens made it home first.', key: 'yellow', hex: '#F0B21A', light: '#FCEBBE' },
    { name: 'Blue', home: 'All four blue tokens made it home first.', key: 'blue', hex: '#2F7BEA', light: '#D2E3FB' }
  ];
  var TRACK = [];
  (function () {
    var i;
    for (i = 1; i <= 5; i++) TRACK.push([i, 6]);
    for (i = 5; i >= 0; i--) TRACK.push([6, i]);
    TRACK.push([7, 0]);
    for (i = 0; i <= 5; i++) TRACK.push([8, i]);
    for (i = 9; i <= 14; i++) TRACK.push([i, 6]);
    TRACK.push([14, 7]);
    for (i = 14; i >= 9; i--) TRACK.push([i, 8]);
    for (i = 9; i <= 14; i++) TRACK.push([8, i]);
    TRACK.push([7, 14]);
    for (i = 14; i >= 9; i--) TRACK.push([6, i]);
    for (i = 5; i >= 0; i--) TRACK.push([i, 8]);
    TRACK.push([0, 7]); TRACK.push([0, 6]);
  })();
  var START = [0, 13, 26, 39];
  var SAFE = { 0: 1, 13: 1, 26: 1, 39: 1, 8: 1, 21: 1, 34: 1, 47: 1 };
  var HOME_COL = [
    [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7]],
    [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5]],
    [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7]],
    [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9]]
  ];
  var BASE = [[0, 0], [9, 0], [9, 9], [0, 9]]; // top-left corner of each 6x6 base
  var FINISH = [[6.55, 7.5], [7.5, 6.55], [8.45, 7.5], [7.5, 8.45]];
  var LAST = 56; // 0..50 track, 51..55 home column, 56 home

  /* ---------- settings + state ---------- */
  var MODES = {
    cpu1: { label: 'You vs computer', seats: [0, 2], cpu: [false, true] },
    cpu3: { label: 'You vs 3 computers', seats: [0, 1, 2, 3], cpu: [false, true, true, true] },
    p2: { label: '2 players', seats: [0, 2], cpu: [false, false] },
    p3: { label: '3 players', seats: [0, 1, 2], cpu: [false, false, false] },
    p4: { label: '4 players', seats: [0, 1, 2, 3], cpu: [false, false, false, false] }
  };
  var mode = MG.store.get('mode', 'cpu1'); if (!MODES[mode]) mode = 'cpu1';
  // online: seat i of the room plays NET_COLORS[seats][i]. Each player rolls their own dice and picks their
  // own token; the others get { a: 'r', v: roll } and { a: 'm', k: token } and play the same turn. A new
  // game is { a: 'new', g }. The room's log replays a game for a player who reloads or reconnects.
  var NET_COLORS = { 2: [0, 2], 3: [0, 1, 2], 4: [0, 1, 2, 3] };
  var net = null, netOn = false, netSeats = 2, mySeat = 0, gameNo = 0, pending = [], fast = false, fastQ = [], talk = null, offlineMode = mode;
  var stats = MG.store.get('stats', null) || { played: 0, won: 0 };
  var players = [], turn = 0, dice = 0, sixes = 0, state = 'idle', busy = false, timers = [];

  /* ---------- DOM ---------- */
  var NS = 'http://www.w3.org/2000/svg';
  function s(tag, attrs, parent) { var el = document.createElementNS(NS, tag); for (var k in attrs) el.setAttribute(k, attrs[k]); if (parent) parent.appendChild(el); return el; }
  var svg = s('svg', { viewBox: '0 0 15 15', class: 'ld-svg', 'aria-hidden': 'true' });
  drawBoard();
  var tokenLayer = h('div', { class: 'ld-tokens' });
  var board = h('div', { class: 'ld-board', role: 'group', 'aria-label': 'Ludo board' });
  board.append(svg, tokenLayer);
  var diceBtn = h('button', { class: 'ld-dice', type: 'button', 'aria-label': 'Roll the dice' }, h('span', { class: 'ld-face' }));
  var statusEl = h('p', { class: 'ld-status', 'aria-live': 'polite' });
  var turnDot = h('span', { class: 'ld-turn-dot', 'aria-hidden': 'true' });
  var soundBtn = h('button', { class: 'mg-icon-btn', type: 'button' });
  var newBtn = h('button', { class: 'mg-icon-btn', type: 'button', 'aria-label': 'New game', title: 'New game', html: ICON.restart });
  var pauseBtn = h('button', { class: 'mg-icon-btn', type: 'button', 'aria-label': 'Pause', title: 'Pause', html: ICON.pause });
  var overlay = h('div', { class: 'mg-overlay', hidden: true });
  var opts = MG.options({
    overlay: overlay, title: 'Game options',
    summary: function () { return mode === 'online' ? 'Online with friends' : MODES[mode].label; },
    groups: [{ label: 'Players', items: [['cpu1', 'vs 1 computer'], ['cpu3', 'vs 3 computers'], ['p2', '2 players'], ['p3', '3 players'], ['p4', '4 players'], ['online', 'Online']],
      get: function () { return mode; },
      set: function (v) {
        if (v === 'online') { if (!net) setTimeout(showOnline, 0); return; }
        if (net) { net.leave(); offline(); }
        mode = v; offlineMode = v; MG.store.set('mode', v); newGame();
      } }]
  });
  var main = h('div', { class: 'ld-main' }, board);
  var bar = h('div', { class: 'ld-bar' }, h('div', { class: 'ld-turn' }, turnDot, statusEl), diceBtn);
  var meDot = h('span', { class: 'ld-me-dot', 'aria-hidden': 'true' });
  var meEl = h('span', { class: 'mg-pill ld-me', hidden: true }, h('small', { text: 'You' }), meDot);
  var hud = h('div', { class: 'mg-hud' }, opts.el, meEl, h('span', { class: 'mg-spacer' }), newBtn, pauseBtn, soundBtn);
  var root = h('div', { class: 'mg-root ld' + (SHOW ? ' is-showcase' : '') }, hud, main, bar, overlay);
  document.getElementById('game').append(root);

  function layout() {
    var cs = getComputedStyle(main);
    var W = main.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), H = main.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    if (!W || !H) return;
    var side = Math.floor(Math.min(W, H) - 6);
    board.style.width = board.style.height = side + 'px';
  }
  if (window.ResizeObserver) new ResizeObserver(layout).observe(main); else window.addEventListener('resize', layout);

  function drawBoard() {
    s('rect', { x: 0, y: 0, width: 15, height: 15, rx: 0.4, fill: '#FFFFFF' }, svg);
    // bases
    BASE.forEach(function (b, p) {
      var c = COLORS[p];
      s('rect', { x: b[0], y: b[1], width: 6, height: 6, fill: c.hex }, svg);
      s('rect', { x: b[0] + 0.9, y: b[1] + 0.9, width: 4.2, height: 4.2, rx: 0.5, fill: '#FFFFFF' }, svg);
      baseSpots(p).forEach(function (pt) { s('circle', { cx: pt[0], cy: pt[1], r: 0.62, fill: c.light, stroke: c.hex, 'stroke-width': 0.08 }, svg); });
    });
    // track
    TRACK.forEach(function (t, i) {
      var startOf = START.indexOf(i);
      s('rect', { x: t[0], y: t[1], width: 1, height: 1, fill: startOf >= 0 ? COLORS[startOf].hex : '#FFFFFF', stroke: '#C9CED8', 'stroke-width': 0.04 }, svg);
      if (SAFE[i] && startOf < 0) star(t[0] + 0.5, t[1] + 0.5, '#B8BFCC');
      if (startOf >= 0) star(t[0] + 0.5, t[1] + 0.5, 'rgba(255,255,255,.85)');
    });
    HOME_COL.forEach(function (col, p) {
      col.forEach(function (t) { s('rect', { x: t[0], y: t[1], width: 1, height: 1, fill: COLORS[p].hex, stroke: '#C9CED8', 'stroke-width': 0.04 }, svg); });
    });
    // centre home
    var cx = 7.5, cy = 7.5;
    [[6, 6, 6, 9], [6, 6, 9, 6], [9, 6, 9, 9], [6, 9, 9, 9]].forEach(function (q, p) {
      s('polygon', { points: q[0] + ',' + q[1] + ' ' + q[2] + ',' + q[3] + ' ' + cx + ',' + cy, fill: COLORS[p].hex, stroke: '#fff', 'stroke-width': 0.05 }, svg);
    });
    // entry arrows on the square before each home column
    [[0, 7, 0], [7, 0, 90], [14, 7, 180], [7, 14, 270]].forEach(function (a, p) {
      var g = s('g', { transform: 'translate(' + (a[0] + 0.5) + ' ' + (a[1] + 0.5) + ') rotate(' + a[2] + ')' }, svg);
      s('path', { d: 'M-0.28 -0.18 L0.12 -0.18 L0.12 -0.32 L0.36 0 L0.12 0.32 L0.12 0.18 L-0.28 0.18 Z', fill: COLORS[p].hex }, g);
    });
    s('rect', { x: 0, y: 0, width: 15, height: 15, rx: 0.4, fill: 'none', stroke: '#1E2433', 'stroke-width': 0.12 }, svg);
  }
  function star(x, y, fill) {
    var pts = [];
    for (var k = 0; k < 10; k++) { var r = k % 2 ? 0.15 : 0.34, a = -Math.PI / 2 + k * Math.PI / 5; pts.push((x + r * Math.cos(a)).toFixed(3) + ',' + (y + r * Math.sin(a)).toFixed(3)); }
    s('polygon', { points: pts.join(' '), fill: fill }, svg);
  }
  function baseSpots(p) { var b = BASE[p]; return [[b[0] + 2.1, b[1] + 2.1], [b[0] + 3.9, b[1] + 2.1], [b[0] + 2.1, b[1] + 3.9], [b[0] + 3.9, b[1] + 3.9]]; }

  /* ---------- rules ---------- */
  function trackIndex(color, p) { return (START[color] + p) % 52; }
  function point(color, p, k) {
    if (p < 0) return baseSpots(color)[k];
    if (p <= 50) { var t = TRACK[trackIndex(color, p)]; return [t[0] + 0.5, t[1] + 0.5]; }
    if (p < LAST) { var hc = HOME_COL[color][p - 51]; return [hc[0] + 0.5, hc[1] + 0.5]; }
    return FINISH[color];
  }
  function canMove(pl, tk, roll) {
    if (tk.p >= LAST) return false;
    if (tk.p < 0) return roll === 6;
    return tk.p + roll <= LAST;
  }
  function movable(pl, roll) { return pl.tokens.filter(function (tk) { return canMove(pl, tk, roll); }); }
  function occupants(ti, exceptColor) { // opponent tokens on track square ti
    var out = [];
    players.forEach(function (pl) {
      if (pl.color === exceptColor) return;
      pl.tokens.forEach(function (tk) { if (tk.p >= 0 && tk.p <= 50 && trackIndex(pl.color, tk.p) === ti) out.push({ pl: pl, tk: tk }); });
    });
    return out;
  }
  function threatAt(ti, color) { // how many opponent tokens sit 1..6 squares behind square ti
    var n = 0;
    players.forEach(function (pl) {
      if (pl.color === color) return;
      pl.tokens.forEach(function (tk) {
        if (tk.p < 0 || tk.p > 50) return;
        var d = (ti - trackIndex(pl.color, tk.p) + 52) % 52;
        if (d >= 1 && d <= 6 && tk.p + d <= 50) n++;
      });
    });
    return n;
  }

  /* ---------- tokens ---------- */
  function buildTokens() {
    tokenLayer.innerHTML = '';
    players.forEach(function (pl) {
      pl.tokens.forEach(function (tk, k) {
        tk.el = h('button', { class: 'ld-token ld-' + COLORS[pl.color].key, type: 'button', 'aria-label': COLORS[pl.color].name + ' token ' + (k + 1) }, h('span'));
        tk.el.addEventListener('click', function () { pick(pl, tk); });
        tokenLayer.append(tk.el);
      });
    });
  }
  function placeAll() {
    var groups = {};
    players.forEach(function (pl) {
      pl.tokens.forEach(function (tk, k) {
        var pt = point(pl.color, tk.p, k), key = tk.p < 0 ? 'b' + pl.color + k : pt[0].toFixed(2) + ',' + pt[1].toFixed(2);
        (groups[key] = groups[key] || []).push({ tk: tk, pt: pt });
      });
    });
    for (var key in groups) {
      var g = groups[key], n = g.length;
      g.forEach(function (it, i) {
        var dx = 0, dy = 0, sc = 1;
        if (n > 1) { sc = n > 2 ? 0.62 : 0.74; var a = (i / n) * Math.PI * 2 - Math.PI / 4; dx = Math.cos(a) * 0.22; dy = Math.sin(a) * 0.22; }
        if (it.tk.p >= LAST) { sc = 0.62; var f = it.tk.fin || 0; dx += ((f % 2) - 0.5) * 0.36; dy += (Math.floor(f / 2) - 0.5) * 0.36; }
        it.tk.el.style.left = ((it.pt[0] + dx) / 15 * 100) + '%';
        it.tk.el.style.top = ((it.pt[1] + dy) / 15 * 100) + '%';
        it.tk.el.style.setProperty('--s', sc);
        it.tk.el.style.zIndex = it.tk.p < 0 ? 1 : 10 + i;
      });
    }
  }
  function clearPickable() { players.forEach(function (pl) { pl.tokens.forEach(function (tk) { tk.el.classList.remove('is-pickable'); tk.el.disabled = true; }); }); }

  /* ---------- game flow ---------- */
  function later(fn, ms) { if (fast) { fastQ.push(fn); return; } var id = setTimeout(function () { timers = timers.filter(function (x) { return x !== id; }); fn(); }, reduce ? Math.min(ms, 120) : ms); timers.push(id); }
  function clearTimers() { timers.forEach(clearTimeout); timers = []; fastQ = []; }
  function fx(fn) { if (!fast) fn(); } // sounds and sparks, skipped while an online game is replayed
  function isOnline() { return mode === 'online'; }
  function mine(pl) { return !pl.cpu && (!isOnline() || pl.seat === mySeat); }
  function newGame() {
    clearTimers();
    var m = isOnline() ? { seats: NET_COLORS[netSeats] || NET_COLORS[2], cpu: [] } : MODES[mode];
    players = m.seats.map(function (c, i) {
      var name = isOnline() ? (i === mySeat ? 'You' : COLORS[c].name) : m.cpu[i] ? COLORS[c].name + ' (computer)' : (mode.charAt(0) === 'c' ? 'You' : COLORS[c].name);
      return { color: c, seat: i, cpu: !!m.cpu[i], name: name, finished: 0,
        tokens: [0, 1, 2, 3].map(function () { return { p: -1 }; }) };
    });
    buildTokens(); placeAll(); clearPickable();
    turn = 0; dice = 0; sixes = 0; busy = false; state = 'playing'; overlay.hidden = true;
    root.classList.toggle('is-cpu-game', mode.charAt(0) === 'c');
    if (mode.charAt(0) === 'c') { stats.played++; MG.store.set('stats', stats); }
    showDice(0);
    if (isOnline()) { meDot.style.background = COLORS[(NET_COLORS[netSeats] || NET_COLORS[2])[mySeat] || 0].hex; if (!netOn) { state = 'idle'; diceBtn.disabled = true; setStatus('Waiting for players…'); return; } }
    beginTurn();
    if (!fast) MG.event('game_start', { mode: mode });
  }
  function cur() { return players[turn]; }
  function beginTurn() {
    if (state !== 'playing') return;
    var pl = cur();
    root.style.setProperty('--turn', COLORS[pl.color].hex);
    turnDot.style.background = COLORS[pl.color].hex;
    board.setAttribute('data-turn', COLORS[pl.color].key);
    var me = mine(pl);
    diceBtn.disabled = !me;
    diceBtn.classList.toggle('is-ready', me);
    setStatus(pl.cpu || !me ? COLORS[pl.color].name + ' is rolling…' : (pl.name === 'You' ? 'Your turn: roll the dice' : pl.name + ': roll the dice'));
    if (pl.cpu) later(roll, 500);
    else if (isOnline()) feed();
  }
  function setStatus(t) { statusEl.textContent = t; }
  function showDice(v) {
    var face = diceBtn.querySelector('.ld-face'); face.innerHTML = '';
    var pips = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] }[v || 5];
    face.classList.toggle('is-idle', !v);
    for (var i = 0; i < 9; i++) face.append(h('i', { class: pips.indexOf(i) >= 0 ? 'on' : '' }));
    diceBtn.setAttribute('aria-label', v ? 'Dice shows ' + v + (diceBtn.disabled ? '' : '. Roll the dice') : 'Roll the dice');
  }
  function roll(given) {
    if (state !== 'playing' || busy) return;
    var pl = cur(), n = 0, spins = reduce ? 1 : 7;
    var final = given >= 1 && given <= 6 ? given : 1 + Math.floor(Math.random() * 6);
    if (isOnline() && !given) { // my roll: the others see the same number
      if (pl.seat !== mySeat || !net || !net.send({ a: 'r', v: final, g: gameNo })) return;
    }
    busy = true; diceBtn.disabled = true; diceBtn.classList.remove('is-ready');
    diceBtn.classList.add('is-rolling');
    (function spin() {
      if (state !== 'playing') { busy = false; return; }
      if (!fast) { showDice(1 + Math.floor(Math.random() * 6)); MG.tone(300 + n * 40, 0.03, 'square', 0.025); }
      if (++n < spins && !fast) { later(spin, 60); return; }
      diceBtn.classList.remove('is-rolling');
      dice = final;
      showDice(dice); fx(MG.sfx.tap);
      afterRoll(pl);
    })();
  }
  function afterRoll(pl) {
    if (dice === 6) sixes++; else sixes = 0;
    if (sixes === 3) {
      setStatus('Three sixes in a row: turn passes.'); fx(MG.sfx.bad); sixes = 0;
      later(function () { busy = false; nextTurn(); }, 850); return;
    }
    var mv = movable(pl, dice);
    if (!mv.length) {
      setStatus(dice === 6 ? 'No move with that 6. Roll again!' : (pl.cpu ? COLORS[pl.color].name : pl.name) + ' rolled ' + dice + ': no move.');
      later(function () { busy = false; if (dice === 6) beginTurn(); else nextTurn(); }, 700); return;
    }
    if (pl.cpu) { later(function () { move(pl, choose(pl, mv), dice); }, 350); return; }
    // one choice, or all choices land the same: move it for the player
    var distinct = {}; mv.forEach(function (tk) { distinct[tk.p] = 1; });
    if (Object.keys(distinct).length === 1) { later(function () { move(pl, mv[0], dice); }, 350); return; }
    busy = false; state = 'picking';
    if (!mine(pl)) { // online: wait for that player's choice
      setStatus(COLORS[pl.color].name + ' rolled ' + dice + ': choosing a token…');
      feed(); return;
    }
    setStatus('You rolled ' + dice + ': tap a token to move.');
    mv.forEach(function (tk) { tk.el.disabled = false; tk.el.classList.add('is-pickable'); });
    if (!fast) { try { mv[0].el.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
    if (isOnline()) feed(); // a replayed game: my own choice is in the log
  }
  function pick(pl, tk, fromNet) {
    if (state !== 'picking' || pl !== cur() || !canMove(pl, tk, dice)) return;
    if (isOnline() && !fromNet) {
      if (pl.seat !== mySeat || !net || !net.send({ a: 'm', k: pl.tokens.indexOf(tk), g: gameNo })) return;
    }
    state = 'playing'; move(pl, tk, dice);
  }
  function choose(pl, mv) { // computer: score every legal move
    var best = null, bestS = -1e9;
    mv.forEach(function (tk) {
      var sc = 0, from = tk.p, to = from < 0 ? 0 : from + dice;
      if (from < 0) sc += 55;
      if (to === LAST) sc += 90;
      else if (to > 50) sc += 45;
      if (to <= 50) {
        var ti = trackIndex(pl.color, to);
        var victims = SAFE[ti] ? [] : occupants(ti, pl.color);
        if (victims.length) sc += 120 + victims[0].tk.p;
        if (SAFE[ti]) sc += 18; else sc -= threatAt(ti, pl.color) * 34;
      }
      if (from >= 0 && from <= 50 && !SAFE[trackIndex(pl.color, from)]) sc += threatAt(trackIndex(pl.color, from), pl.color) * 28;
      sc += to / 6 + Math.random() * 3;
      if (sc > bestS) { bestS = sc; best = tk; }
    });
    return best;
  }
  function move(pl, tk, roll) {
    busy = true; clearPickable();
    var steps = tk.p < 0 ? 1 : roll, target = tk.p < 0 ? 0 : tk.p + roll;
    (function hop() {
      if (state !== 'playing') { later(hop, 200); return; }
      tk.p = tk.p < 0 ? 0 : tk.p + 1; steps--;
      if (!fast) { placeAll(); MG.tone(500 + (tk.p % 8) * 30, 0.04, 'triangle', 0.04); }
      if (steps > 0 && tk.p < target) { later(hop, 120); return; }
      land(pl, tk);
    })();
  }
  function land(pl, tk) {
    var bonus = false, msg = '';
    if (tk.p <= 50) {
      var ti = trackIndex(pl.color, tk.p);
      if (!SAFE[ti]) {
        var hit = occupants(ti, pl.color);
        if (hit.length) {
          hit.forEach(function (v) { v.tk.p = -1; });
          bonus = true; msg = COLORS[pl.color].name + ' captured ' + COLORS[hit[0].pl.color].name + '!';
          fx(function () { MG.sfx.bad(); MG.vibrate(30); burst(tk.el, COLORS[pl.color].hex); });
        }
      }
    }
    if (tk.p === LAST) {
      tk.fin = pl.finished++; bonus = true; msg = COLORS[pl.color].name + ' token home!'; fx(function () { MG.sfx.good(); burst(tk.el, '#FFC22E'); });
    } else if (!msg) fx(MG.sfx.place);
    placeAll();
    if (pl.finished === 4) { busy = false; return win(pl); }
    if (msg) setStatus(bonus ? msg + ' Extra roll.' : msg);
    later(function () {
      busy = false;
      if (dice === 6 || bonus) { if (dice !== 6) sixes = 0; beginTurn(); } else nextTurn();
    }, msg ? 800 : 250);
  }
  function nextTurn() { sixes = 0; turn = (turn + 1) % players.length; beginTurn(); }
  function win(pl) {
    state = 'over'; clearTimers(); diceBtn.disabled = true; diceBtn.classList.remove('is-ready');
    var human = !pl.cpu, vsCpu = mode.charAt(0) === 'c', meWon = isOnline() && pl.seat === mySeat;
    if (vsCpu && human) { stats.won++; MG.store.set('stats', stats); }
    if (!fast) {
      if (isOnline() ? meWon : human) { MG.sfx.win(); MG.confetti(150); } else MG.sfx.lose();
      MG.event(isOnline() ? (meWon ? 'win' : 'lose') : vsCpu ? (human ? 'win' : 'lose') : 'game_over', { mode: mode });
    }
    var again = h('button', { class: 'mg-btn', type: 'button', text: 'Play again' });
    again.addEventListener('click', function () { if (isOnline()) netNewGame(); else MG.adBreak('next', 'ludo-again', newGame); });
    if (isOnline()) { // the online result card
      later(function () {
        card([h('div', { class: 'ld-crown', 'aria-hidden': 'true', style: 'background:' + COLORS[pl.color].hex, text: '👑' }),
          h('h2', { class: 'mg-title', text: meWon ? 'You win!' : COLORS[pl.color].name + ' wins!' }),
          h('p', { class: 'mg-sub', text: COLORS[pl.color].home }), again]);
        if (!fast) MG.focusSafe(again, 700);
      }, 700);
      return;
    }
    later(function () {
      card([h('div', { class: 'ld-crown', 'aria-hidden': 'true', style: 'background:' + COLORS[pl.color].hex, text: vsCpu && !human ? '🤖' : '👑' }),
        h('h2', { class: 'mg-title', text: vsCpu ? (human ? 'You win!' : COLORS[pl.color].name + ' wins') : COLORS[pl.color].name + ' wins!' }),
        h('p', { class: 'mg-sub', text: vsCpu ? (human ? 'All four tokens home first. ' : 'The computer got all four tokens home first. ') + 'Wins against the computer: ' + stats.won + ' of ' + stats.played + '.' : COLORS[pl.color].home }),
        again]);
      MG.focusSafe(again, 700);
    }, 700);
  }
  function burst(el, color) {
    if (reduce) return;
    var r = el.getBoundingClientRect(), rr = root.getBoundingClientRect();
    for (var k = 0; k < 10; k++) {
      var sp = h('i', { class: 'ld-spark', 'aria-hidden': 'true' });
      var a = (k / 10) * 6.283, d = r.width * (0.9 + Math.random() * 0.5);
      sp.style.left = (r.left - rr.left + r.width / 2) + 'px'; sp.style.top = (r.top - rr.top + r.height / 2) + 'px';
      sp.style.background = color;
      sp.style.setProperty('--dx', Math.cos(a) * d + 'px'); sp.style.setProperty('--dy', Math.sin(a) * d + 'px');
      root.append(sp); setTimeout(function (x) { return function () { x.remove(); }; }(sp), 700);
    }
  }
  function card(kids) { overlay.innerHTML = ''; overlay.append(h('div', { class: 'mg-card', role: 'dialog', 'aria-modal': 'true' }, kids)); overlay.hidden = false; }

  var resumeState = '';
  function pauseGame() {
    if (isOnline()) return; // the others keep playing, so an online game never pauses
    if (state !== 'playing' && state !== 'picking') return;
    resumeState = state; state = 'paused';
    var resume = h('button', { class: 'mg-btn', type: 'button', text: 'Resume' });
    var fresh = h('button', { class: 'mg-btn is-secondary', type: 'button', text: 'New game' });
    resume.addEventListener('click', doResume);
    fresh.addEventListener('click', newGame);
    card([h('h2', { class: 'mg-title', text: 'Paused' }), h('p', { class: 'mg-sub', text: 'The tokens will wait for you.' }), h('div', { class: 'mg-row' }, fresh, resume)]);
    MG.focusSafe(resume, 300);
  }
  function doResume() {
    if (state !== 'paused') return;
    state = resumeState; overlay.hidden = true;
    if (state === 'playing' && !busy) beginTurn(); // a computer turn that was waiting picks up again
  }
  function showStart() {
    state = 'idle';
    var play = h('button', { class: 'mg-btn is-secondary', type: 'button', text: 'Start the game' });
    play.addEventListener('click', newGame);
    var seg = h('div', { class: 'mg-seg', role: 'group', 'aria-label': 'Players' });
    [['cpu1', 'vs computer'], ['cpu3', 'vs 3 computers'], ['p2', '2 players'], ['p4', '4 players']].forEach(function (m) {
      var b = h('button', { type: 'button', 'aria-pressed': String(mode === m[0]), text: m[1] });
      b.addEventListener('click', function () { mode = m[0]; MG.store.set('mode', mode); opts.refresh(); seg.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); MG.sfx.tap(); });
      seg.append(b);
    });
    var web = h('button', { class: 'mg-btn ld-online', type: 'button' },
      h('span', { class: 'ld-online-t', text: 'Play online with friends' }), h('small', { text: '2–4 players · voice chat · no app' }));
    web.addEventListener('click', showOnline);
    card([h('div', { class: 'ld-crown', 'aria-hidden': 'true', text: '🎲' }), h('h2', { class: 'mg-title', text: 'Ludo' }),
      h('p', { class: 'mg-sub', text: 'Roll a 6 to bring a token out, race round the board and get all four home first. Land on an opponent to send it back to base.' }),
      web, h('div', { class: 'mg-field' }, h('span', { class: 'mg-label', text: 'Players' }), seg), play]);
    MG.focusSafe(web, 300);
  }

  /* ---------- online play: 2 to 4 friends, each on their own device, with voice chat ---------- */
  function showOnline() {
    if (net) return;
    var count = Math.min(4, Math.max(2, MG.store.get('netSeats', 2) | 0));
    var seg = h('div', { class: 'mg-seg', role: 'group', 'aria-label': 'Players' });
    [[2, '2 players'], [3, '3 players'], [4, '4 players']].forEach(function (m) {
      var b = h('button', { type: 'button', 'aria-pressed': String(count === m[0]), text: m[1] });
      b.addEventListener('click', function () { count = m[0]; seg.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); MG.sfx.tap(); });
      seg.append(b);
    });
    var go = h('button', { class: 'mg-btn', type: 'button', text: 'Make the invite link' });
    go.addEventListener('click', function () { MG.store.set('netSeats', count); goOnline(count); });
    var back = h('button', { class: 'mg-linkbtn', type: 'button', text: 'Back' });
    back.addEventListener('click', function () { if (state === 'idle' || state === 'over') showStart(); else if (state === 'paused') doResume(); else overlay.hidden = true; });
    card([h('div', { class: 'ld-crown', 'aria-hidden': 'true', text: '🔗' }), h('h2', { class: 'mg-title', text: 'Play online' }),
      h('p', { class: 'mg-sub', text: 'Each player plays on their own phone or computer, and you can talk to each other with voice chat while you play.' }),
      h('div', { class: 'mg-field' }, h('span', { class: 'mg-label', text: 'Players' }), seg), go, back]);
    MG.focusSafe(go, 300);
  }
  function goOnline(seats) {
    if (net) return;
    clearTimers(); overlay.hidden = true;
    if (!isOnline()) offlineMode = mode;
    mode = 'online'; netOn = false; mySeat = 0; netSeats = seats || 2; gameNo = 0; pending = [];
    root.classList.add('is-online');
    newBtn.hidden = true; pauseBtn.hidden = true; meEl.hidden = false;
    net = MG.online({
      root: root, seats: netSeats, what: 'Ludo',
      onStart: function (info) { netOn = true; mySeat = info.seat; netSeats = info.seats; rebuild(info.log || []); if (!info.resumed) MG.event('game_start', { mode: 'online', seats: netSeats }); },
      onMsg: onNet,
      onLeave: function () { offline(); showStart(); },
      onRestart: function () { var n = netSeats; offline(); goOnline(n); }
    });
    talk = MG.voice(net, { root: root });
    hud.insertBefore(talk.el, soundBtn);
    opts.refresh();
    newGame();
  }
  function offline() {
    if (talk) { talk.el.remove(); talk = null; }
    net = null; netOn = false; pending = [];
    mode = offlineMode; root.classList.remove('is-online');
    newBtn.hidden = false; pauseBtn.hidden = false; meEl.hidden = true;
    opts.refresh();
  }
  function rebuild(log) { // play the room's log at once (no waiting, no sounds), then carry on live
    fast = true; gameNo = 0; pending = [];
    newGame(); drain();
    log.forEach(function (e) { if (e && e.d) apply(e.d, e.from); drain(); });
    fast = false;
    placeAll();
    if (state === 'over') { var b = overlay.querySelector('.mg-btn'); if (b) MG.focusSafe(b, 300); }
  }
  function drain() { var guard = 0; while (fastQ.length && guard++ < 100000) fastQ.shift()(); }
  function onNet(d, from) { if (isOnline()) apply(d, from); }
  function apply(d, from) {
    if (!d || typeof d.a !== 'string' || typeof from !== 'number') return;
    if (d.a === 'new') { // a new game, from any player ("Play again")
      var g = d.g | 0; if (g <= gameNo && !fast) return;
      gameNo = g; pending = []; overlay.hidden = true; newGame(); return;
    }
    if ((d.g | 0) !== gameNo) return; // a move from a game that is over
    pending.push({ a: d.a, v: d.v | 0, k: d.k | 0, from: from });
    feed();
  }
  function feed() { // play the next waiting move once the game is ready for it
    while (pending.length && isOnline()) {
      var e = pending[0], pl = cur();
      if (!pl || e.from !== pl.seat) { if (state === 'over') pending = []; return; }
      if (e.a === 'r') {
        if (state !== 'playing' || busy) return;
        pending.shift();
        if (e.v >= 1 && e.v <= 6) roll(e.v);
      } else if (e.a === 'm') {
        if (state !== 'picking') return;
        pending.shift();
        var tk = pl.tokens[e.k];
        if (tk) pick(pl, tk, true);
      } else pending.shift();
    }
  }
  function netNewGame() {
    if (!net) return;
    var g = gameNo + 1;
    if (net.send({ a: 'new', g: g }, 'g' + g)) { gameNo = g; pending = []; overlay.hidden = true; newGame(); }
  }

  /* ---------- input ---------- */
  diceBtn.addEventListener('click', function () { if (state === 'playing' && !busy && mine(cur())) roll(); });
  newBtn.addEventListener('click', function () { if (state === 'idle' || isOnline()) return; MG.adBreak('next', 'ludo-new', newGame); });
  pauseBtn.addEventListener('click', function () { if (state === 'paused') doResume(); else pauseGame(); });
  soundBtn.addEventListener('click', function () { MG.sound.toggle(); renderSound(); });
  function renderSound() { soundBtn.innerHTML = MG.sound.muted ? ICON.soundOff : ICON.soundOn; soundBtn.setAttribute('aria-label', MG.sound.muted ? 'Turn sound on' : 'Turn sound off'); }
  document.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (!overlay.hidden) return;
    if ((e.code === 'Space' || e.code === 'Enter' || e.key === 'r' || e.key === 'R') && state === 'playing' && !busy && mine(cur())) { e.preventDefault(); roll(); }
    else if (state === 'picking' && mine(cur()) && /^[1-4]$/.test(e.key)) { e.preventDefault(); pick(cur(), cur().tokens[+e.key - 1]); }
    else if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') { e.preventDefault(); pauseGame(); }
  });
  MG.onPause(function () { pauseGame(); });
  MG.onPlayOnline(showOnline);

  /* ---------- start ---------- */
  renderSound(); layout();
  if (SHOW) { // still frame: a lively game, a capture about to happen
    mode = 'cpu3';
    players = [0, 1, 2, 3].map(function (c) { return { color: c, cpu: c > 0, name: '', finished: 0, tokens: [0, 1, 2, 3].map(function () { return { p: -1 }; }) }; });
    var set = [[0, [8, 20, -1, -1]], [1, [3, 30, 52, -1]], [2, [0, 17, -1, -1]], [3, [11, 45, 56, -1]]];
    set.forEach(function (x) { x[1].forEach(function (p, k) { players[x[0]].tokens[k].p = p; if (p === LAST) players[x[0]].tokens[k].fin = 0; }); });
    buildTokens(); placeAll(); clearPickable();
    turnDot.style.background = COLORS[0].hex; setStatus('You rolled 6: tap a token to move.');
    showDice(6); players[0].tokens[0].el.classList.add('is-pickable'); players[0].tokens[1].el.classList.add('is-pickable');
    requestAnimationFrame(function () { document.documentElement.setAttribute('data-ready', '1'); });
  } else if (MG.online.code) goOnline(2); // opened from a friend's invite link
  else if (MG.openedOnline()) showOnline(); // opened from the button on the home page
  else showStart();
  MG.ready();
})();
