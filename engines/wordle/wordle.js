/* Wordle engine: guess the five-letter word in six tries.
 * Green means the letter is right and in the right place, yellow means it is
 * in the word but in the wrong place, grey means it is not in the word at all.
 * On-screen keyboard plus physical keyboard. Answers are common words only.
 * Options: { showcase: true } still frame for cover art. */
(function () {
  'use strict';
  var MG = window.MG, h = MG.h, o = window.GAME_OPTIONS || {};
  var SHOW = !!o.showcase;

  /* Every word in this list is a common word and can be an answer. Any real
   * five-letter word is accepted as a guess: the full list (words.txt next to
   * this page) loads in the background. */
  var WORDS = [
    'ABOUT', 'ABOVE', 'ACTOR', 'ACUTE', 'ADMIT', 'ADOPT', 'ADULT', 'AFTER', 'AGAIN', 'AGENT',
    'AGREE', 'AHEAD', 'ALARM', 'ALBUM', 'ALERT', 'ALIKE', 'ALIVE', 'ALLOW', 'ALONE', 'ALONG',
    'ALOUD', 'ALPHA', 'ALTAR', 'ALTER', 'AMONG', 'ANGER', 'ANGLE', 'ANGRY', 'ANKLE', 'APART',
    'APPLE', 'APPLY', 'ARENA', 'ARGUE', 'ARISE', 'ARMOR', 'AROSE', 'ARRAY', 'ARROW', 'ASIDE',
    'ASSET', 'AUDIO', 'AUDIT', 'AVOID', 'AWAKE', 'AWARD', 'AWARE', 'AWFUL', 'BACON', 'BADGE',
    'BADLY', 'BAKER', 'BASIC', 'BASIS', 'BEACH', 'BEARD', 'BEAST', 'BEGIN', 'BEGUN', 'BEING',
    'BELLY', 'BELOW', 'BENCH', 'BERRY', 'BIBLE', 'BIRTH', 'BLACK', 'BLADE', 'BLAME', 'BLANK',
    'BLAST', 'BLEND', 'BLESS', 'BLIND', 'BLOCK', 'BLOOD', 'BLOOM', 'BOARD', 'BOAST', 'BONUS',
    'BOOST', 'BOUND', 'BRACE', 'BRAIN', 'BRAND', 'BRAVE', 'BREAD', 'BREAK', 'BRICK', 'BRIDE',
    'BRIEF', 'BRING', 'BROAD', 'BROKE', 'BROOK', 'BROOM', 'BROWN', 'BRUSH', 'BUILD', 'BUNCH',
    'BURST', 'BUYER', 'CABLE', 'CAMEL', 'CANAL', 'CANDY', 'CANOE', 'CARGO', 'CARRY', 'CATCH',
    'CAUSE', 'CEASE', 'CHAIN', 'CHAIR', 'CHALK', 'CHAOS', 'CHARM', 'CHART', 'CHASE', 'CHEAP',
    'CHECK', 'CHEST', 'CHIEF', 'CHILD', 'CHILL', 'CIVIL', 'CLAIM', 'CLASS', 'CLEAN', 'CLEAR',
    'CLERK', 'CLICK', 'CLIMB', 'CLOCK', 'CLOSE', 'CLOTH', 'CLOUD', 'COACH', 'COAST', 'COLOR',
    'COMIC', 'COUCH', 'COULD', 'COUNT', 'COURT', 'COVER', 'CRACK', 'CRAFT', 'CRASH', 'CRAZY',
    'CREAM', 'CREEK', 'CRIME', 'CROSS', 'CROWD', 'CRUEL', 'CRUSH', 'CURVE', 'CYCLE', 'DAILY',
    'DANCE', 'DEATH', 'DELAY', 'DEPTH', 'DIARY', 'DIRTY', 'DOUBT', 'DOZEN', 'DRAFT', 'DRAIN',
    'DRAMA', 'DREAM', 'DRESS', 'DRIFT', 'DRILL', 'DRINK', 'DRIVE', 'EAGER', 'EAGLE', 'EARLY',
    'EARTH', 'EIGHT', 'ELBOW', 'ELDER', 'ELECT', 'ELITE', 'EMAIL', 'EMPTY', 'ENEMY', 'ENJOY',
    'ENTER', 'ENTRY', 'EQUAL', 'EQUIP', 'ERROR', 'ESSAY', 'EVENT', 'EVERY', 'EXACT', 'EXIST',
    'EXTRA', 'FAITH', 'FALSE', 'FANCY', 'FAULT', 'FAVOR', 'FENCE', 'FERRY', 'FIELD', 'FIFTH',
    'FIGHT', 'FINAL', 'FIRST', 'FLAME', 'FLASH', 'FLEET', 'FLESH', 'FLOAT', 'FLOOD', 'FLOOR',
    'FLOUR', 'FLUID', 'FOCUS', 'FORCE', 'FOUND', 'FRAME', 'FRESH', 'FRONT', 'FROST', 'FRUIT',
    'FUNNY', 'GLASS', 'GLEAM', 'GLIDE', 'GLORY', 'GLOVE', 'GRAIN', 'GRAND', 'GRANT', 'GRAPE',
    'GRAPH', 'GRASP', 'GRASS', 'GRAVE', 'GREAT', 'GREEN', 'GREET', 'GRIEF', 'GRILL', 'GROUP',
    'GUARD', 'GUESS', 'GUEST', 'GUIDE', 'GUILT', 'HABIT', 'HAPPY', 'HEART', 'HEAVY', 'HELLO',
    'HENCE', 'HOBBY', 'HONOR', 'HORSE', 'HOTEL', 'HOUSE', 'HUMAN', 'HUMOR', 'HURRY', 'IDEAL',
    'IMAGE', 'IMPLY', 'INDEX', 'INNER', 'INPUT', 'ISSUE', 'JELLY', 'JEWEL', 'JOINT', 'JUDGE',
    'JUICE', 'KNIFE', 'KNOCK', 'LABEL', 'LABOR', 'LARGE', 'LAUGH', 'LAYER', 'LEARN', 'LEAST',
    'LEAVE', 'LEGAL', 'LEMON', 'LEVEL', 'LIGHT', 'LIMIT', 'LOCAL', 'LOGIC', 'LOOSE', 'LOVER',
    'LOYAL', 'LUNCH', 'MADAM', 'MAGIC', 'MAJOR', 'MARCH', 'MARRY', 'MATCH', 'MAYBE', 'MAYOR',
    'MEDIA', 'MERCY', 'MERIT', 'MERRY', 'METAL', 'METER', 'MIGHT', 'MINOR', 'MODEL', 'MONEY',
    'MONTH', 'MORAL', 'MOTOR', 'MOUNT', 'MOUSE', 'MOUTH', 'MOVIE', 'MUSIC', 'NERVE', 'NEVER',
    'NIGHT', 'NOBLE', 'NOISE', 'NORTH', 'NOVEL', 'NURSE', 'OCEAN', 'OFFER', 'OFTEN', 'OLIVE',
    'ONION', 'OPERA', 'ORBIT', 'ORDER', 'ORGAN', 'OTHER', 'OUGHT', 'OUTER', 'OWNER', 'PAINT',
    'PANEL', 'PANIC', 'PAPER', 'PARTY', 'PAUSE', 'PEACE', 'PEACH', 'PHASE', 'PHONE', 'PHOTO',
    'PIANO', 'PIECE', 'PILOT', 'PITCH', 'PLACE', 'PLAIN', 'PLANE', 'PLANT', 'PLATE', 'POINT',
    'POUND', 'POWER', 'PRESS', 'PRICE', 'PRIDE', 'PRIME', 'PRINT', 'PRIOR', 'PRIZE', 'PROOF',
    'PROUD', 'PROVE', 'PULSE', 'PUNCH', 'PUPIL', 'QUEEN', 'QUICK', 'QUIET', 'QUITE', 'QUOTE',
    'RADIO', 'RAISE', 'RALLY', 'RANGE', 'RAPID', 'RATIO', 'REACH', 'REACT', 'READY', 'REALM',
    'REBEL', 'REFER', 'RELAX', 'REPLY', 'RIDGE', 'RIGHT', 'RIVER', 'ROMAN', 'ROUGH', 'ROUND',
    'ROUTE', 'ROYAL', 'RURAL', 'SALAD', 'SCALE', 'SCENE', 'SCOPE', 'SCORE', 'SCRAP', 'SEIZE',
    'SENSE', 'SERVE', 'SEVEN', 'SHADE', 'SHAKE', 'SHALL', 'SHAME', 'SHAPE', 'SHARE', 'SHARP',
    'SHEEP', 'SHEET', 'SHELF', 'SHELL', 'SHIFT', 'SHINE', 'SHIRT', 'SHOCK', 'SHOOT', 'SHORE',
    'SHORT', 'SHOUT', 'SIGHT', 'SILLY', 'SINCE', 'SKILL', 'SKIRT', 'SLEEP', 'SLICE', 'SLIDE',
    'SLOPE', 'SMALL', 'SMART', 'SMELL', 'SMILE', 'SMOKE', 'SNACK', 'SNAKE', 'SOLAR', 'SOLID',
    'SOLVE', 'SORRY', 'SOUND', 'SOUTH', 'SPACE', 'SPARE', 'SPEAK', 'SPEED', 'SPELL', 'SPEND',
    'SPLIT', 'SPOKE', 'SPORT', 'SPRAY', 'STAFF', 'STAGE', 'STAIN', 'STAIR', 'STAKE', 'STAND',
    'STARE', 'START', 'STATE', 'STEAK', 'STEAL', 'STEAM', 'STEEL', 'STEEP', 'STEER', 'STICK',
    'STILL', 'STONE', 'STOOD', 'STORE', 'STORM', 'STORY', 'STOVE', 'STRAW', 'STRIP', 'STUDY',
    'STUFF', 'STYLE', 'SUGAR', 'SUPER', 'SWEAR', 'SWEAT', 'SWEEP', 'SWEET', 'SWING', 'TABLE',
    'TASTE', 'TEACH', 'TENSE', 'THANK', 'THEIR', 'THEME', 'THERE', 'THESE', 'THICK', 'THIEF',
    'THING', 'THINK', 'THIRD', 'THOSE', 'THREE', 'THROW', 'THUMB', 'TIGHT', 'TIRED', 'TITLE',
    'TOAST', 'TODAY', 'TOOTH', 'TOPIC', 'TOTAL', 'TOUCH', 'TOUGH', 'TOWER', 'TRACE', 'TRACK',
    'TRADE', 'TRAIL', 'TRAIN', 'TREAT', 'TREND', 'TRIAL', 'TRIBE', 'TRICK', 'TROOP', 'TRUCK',
    'TRUST', 'TRUTH', 'TWICE', 'UNCLE', 'UNDER', 'UNION', 'UNTIL', 'UPPER', 'UPSET', 'URBAN',
    'USUAL', 'VALUE', 'VERSE', 'VIDEO', 'VISIT', 'VITAL', 'VOICE', 'WASTE', 'WATCH', 'WATER',
    'WEIGH', 'WEIRD', 'WHALE', 'WHEEL', 'WHERE', 'WHICH', 'WHILE', 'WHITE', 'WHOLE', 'WHOSE',
    'WOMAN', 'WOMEN', 'WORLD', 'WORRY', 'WORTH', 'WOULD', 'WOUND', 'WRITE', 'WRONG', 'YIELD',
    'YOUNG', 'YOUTH', 'CRANE', 'SLATE'
  ];
  var ANSWERS_N = WORDS.length;
  var WORD_SET = {};
  WORDS.forEach(function (w) { WORD_SET[w] = true; });
  var fullList = null; // Promise, once the full guess list is requested
  function loadFullList() {
    if (!fullList) fullList = fetch('words.txt').then(function (r) { return r.ok ? r.text() : ''; }).then(function (t) {
      for (var i = 0; i + 5 <= t.length; i += 5) WORD_SET[t.substr(i, 5)] = true;
    }).catch(function () { fullList = null; });
    return fullList || Promise.resolve();
  }

  /* Daily puzzle: the same word for everyone on a given day (local date), numbered from launch day. */
  var DAY0 = Date.UTC(2026, 11, 5);
  function todayKey() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function dayNumber() { var d = new Date(); return Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - DAY0) / 864e5) + 1; }
  var dailyOrder = (function () { // fixed shuffle of the answer list, so daily words are not alphabetical
    var a = WORDS.slice(), seed = 20261205;
    function rnd() { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; }
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  })();
  function dailyWord() { var n = dayNumber(); return dailyOrder[((n - 1) % dailyOrder.length + dailyOrder.length) % dailyOrder.length]; }

  /* ---------- state ---------- */
  var state = 'idle'; // idle | playing | done
  var answer = '', row = 0, col = 0, guesses = [];
  var stats = MG.store.get('stats', null) || { played: 0, won: 0, streak: 0, maxStreak: 0, best: 0 };
  var lastWord = MG.store.get('lastWord', '');
  var mode = 'daily'; // daily | unlimited
  var daily = MG.store.get('daily', null); // { day, guesses, won, done }
  if (daily && daily.day !== todayKey()) daily = null;

  function pickAnswer() {
    var a = '';
    do { a = WORDS[Math.floor(Math.random() * ANSWERS_N)]; } while (a === lastWord && ANSWERS_N > 1);
    lastWord = a; MG.store.set('lastWord', a);
    return a;
  }
  function evaluate(guess, ans) {
    var res = [0, 0, 0, 0, 0], counts = {}, i;
    for (i = 0; i < 5; i++) if (guess[i] !== ans[i]) counts[ans[i]] = (counts[ans[i]] || 0) + 1;
    for (i = 0; i < 5; i++) if (guess[i] === ans[i]) res[i] = 2;
    for (i = 0; i < 5; i++) if (res[i] !== 2 && counts[guess[i]]) { res[i] = 1; counts[guess[i]]--; }
    return res;
  }

  /* ---------- DOM ---------- */
  function pill(label, el) { return h('span', { class: 'mg-pill' }, h('small', { text: label }), el); }
  var guessEl = h('b', { text: '0/6' }), streakEl = h('b', { text: stats.streak ? stats.streak : '–' });
  var bestEl = h('b', { text: stats.best ? stats.best : '–' });
  var soundBtn = h('button', { class: 'mg-icon-btn', type: 'button' });
  var pauseBtn = h('button', { class: 'mg-icon-btn', type: 'button', 'aria-label': 'Pause the game' },
    h('span', { html: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1.2"/><rect x="14" y="5" width="4" height="14" rx="1.2"/></svg>' }));
  var msg = h('div', { class: 'wd-msg', 'aria-live': 'polite', text: 'Guess the five-letter word!' });
  var board = h('div', { class: 'wd-board', role: 'grid', 'aria-label': 'Word Guess board' });
  var tileEls = [];
  for (var r = 0; r < 6; r++) {
    var rowEl = h('div', { class: 'wd-row', role: 'row' });
    for (var c = 0; c < 5; c++) {
      var t = h('span', { class: 'wd-tile', role: 'gridcell' });
      tileEls.push(t); rowEl.append(t);
    }
    board.append(rowEl);
  }
  var KEY_ROWS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];
  var keyEls = {};
  var keyboard = h('div', { class: 'wd-keys' });
  KEY_ROWS.forEach(function (keys, ri) {
    var rowDiv = h('div', { class: 'wd-keyrow' });
    if (ri === 2) {
      var enter = h('button', { class: 'wd-key is-wide', type: 'button', text: 'Enter', 'data-key': 'ENTER' });
      enter.addEventListener('click', function () { onKey('ENTER'); });
      rowDiv.append(enter);
    }
    keys.split('').forEach(function (k) {
      var b = h('button', { class: 'wd-key', type: 'button', text: k, 'data-key': k });
      b.addEventListener('click', function () { onKey(k); });
      keyEls[k] = b; rowDiv.append(b);
    });
    if (ri === 2) {
      var back = h('button', { class: 'wd-key is-wide', type: 'button', html: '&#9003;', 'aria-label': 'Delete', 'data-key': 'BACK' });
      back.addEventListener('click', function () { onKey('BACK'); });
      rowDiv.append(back);
    }
    keyboard.append(rowDiv);
  });
  var overlay = h('div', { class: 'mg-overlay', hidden: true });
  var root = h('div', { class: 'mg-root wd' + (SHOW ? ' is-showcase' : '') },
    h('div', { class: 'mg-hud' }, pill('Guesses', guessEl), pill('Streak', streakEl), pill('Best', bestEl),
      h('span', { class: 'mg-spacer' }), pauseBtn, soundBtn),
    h('div', { class: 'wd-main' }, msg, board, keyboard), overlay);
  document.getElementById('game').append(root);
  var refit = !SHOW ? MG.fit(root.querySelector('.wd-main')) : function () {}; // shrink to fit short or narrow frames

  /* ---------- helpers ---------- */
  function renderHud() {
    guessEl.textContent = row + '/6';
    streakEl.textContent = stats.streak ? stats.streak : '–';
    bestEl.textContent = stats.best ? stats.best + ' guess' + (stats.best === 1 ? '' : 'es') : '–';
  }
  function renderRow(r, reveal) {
    var g = guesses[r] || '';
    for (var i = 0; i < 5; i++) {
      var t = tileEls[r * 5 + i], ch = g[i] || '';
      t.textContent = ch;
      t.classList.toggle('is-filled', !!ch);
      if (reveal && ch) {
        var res = evaluate(g, answer);
        t.classList.add(res[i] === 2 ? 'is-green' : res[i] === 1 ? 'is-yellow' : 'is-grey');
        t.style.transitionDelay = (i * 0.12) + 's';
      }
    }
  }
  function renderKeys() {
    var state = {}; // letter -> best state (2 green > 1 yellow > 0 grey)
    guesses.forEach(function (g) {
      var res = evaluate(g, answer);
      for (var i = 0; i < 5; i++) {
        var k = g[i];
        if (state[k] === undefined || res[i] > state[k]) state[k] = res[i];
      }
    });
    for (var k in keyEls) {
      var b = keyEls[k];
      b.classList.remove('is-green', 'is-yellow', 'is-grey');
      if (state[k] === 2) b.classList.add('is-green');
      else if (state[k] === 1) b.classList.add('is-yellow');
      else if (state[k] === 0) b.classList.add('is-grey');
    }
  }
  function flash(text) {
    msg.textContent = text;
    msg.classList.remove('is-flash'); void msg.offsetWidth; msg.classList.add('is-flash');
  }
  function shakeRow() {
    var rowEl = board.children[row];
    rowEl.classList.remove('is-shake'); void rowEl.offsetWidth; rowEl.classList.add('is-shake');
  }

  /* ---------- the game ---------- */
  function start(m) {
    mode = m === 'daily' ? 'daily' : 'unlimited';
    if (mode === 'daily' && daily && daily.done) { showResult(daily.won, true); return; }
    answer = mode === 'daily' ? dailyWord() : pickAnswer();
    guesses = []; row = 0; col = 0;
    tileEls.forEach(function (t) { t.textContent = ''; t.className = 'wd-tile'; t.style.transitionDelay = ''; });
    for (var k in keyEls) keyEls[k].classList.remove('is-green', 'is-yellow', 'is-grey');
    state = 'playing'; overlay.hidden = true;
    msg.textContent = mode === 'daily' ? 'Daily word #' + dayNumber() + ' — the same word for everyone today.' : 'Guess the five-letter word!';
    if (mode === 'daily' && daily && daily.guesses.length) { // resume today's puzzle
      guesses = daily.guesses.slice(); row = guesses.length;
      for (var i = 0; i < row; i++) renderRow(i, true);
      renderKeys();
    }
    renderHud();
    loadFullList();
    MG.event('game_start', { mode: mode });
  }
  function submit() {
    var g = guesses[row];
    if (!g || g.length < 5) { flash('Not enough letters'); shakeRow(); MG.tone(200, 0.08, 'triangle', 0.04, 140); return; }
    if (!WORD_SET[g]) {
      if (!fullList || !fullList.done) { // the full list may still be loading: check again once it is in
        var p = loadFullList(); p.then(function () { if (p) p.done = true; if (WORD_SET[g] && state === 'playing' && guesses[row] === g) submit(); else if (state === 'playing') { flash('Not in the word list'); shakeRow(); } });
        return;
      }
      flash('Not in the word list'); shakeRow(); MG.tone(200, 0.08, 'triangle', 0.04, 140); return;
    }
    renderRow(row, true);
    renderKeys();
    var won = g === answer;
    row++; col = 0;
    if (mode === 'daily') { daily = { day: todayKey(), guesses: guesses.slice(0, row), won: won, done: won || row >= 6 }; MG.store.set('daily', daily); }
    renderHud();
    if (won) {
      MG.sfx.win(); MG.confetti(120);
      finish(true);
    } else if (row >= 6) {
      MG.sfx.lose();
      finish(false);
    } else {
      MG.sfx.good();
      var left = 6 - row;
      msg.textContent = left + (left === 1 ? ' guess left' : ' guesses left') + ' — keep going!';
    }
  }
  function shareText(won) {
    var lines = guesses.slice(0, row).map(function (g) {
      return evaluate(g, answer).map(function (v) { return v === 2 ? '🟩' : v === 1 ? '🟨' : '⬜'; }).join('');
    });
    var head = mode === 'daily' ? 'Word Guess #' + dayNumber() : 'Word Guess';
    return head + ' ' + (won ? row : 'X') + '/6\n\n' + lines.join('\n') + '\n\nhttps://minigames.website/word-guess/';
  }
  function share(won, btn) {
    var text = shareText(won);
    var done = function () { btn.textContent = 'Copied!'; setTimeout(function () { btn.textContent = 'Share result'; }, 1800); };
    if (navigator.share && matchMedia('(pointer: coarse)').matches) { navigator.share({ text: text }).catch(function () { /* cancelled */ }); return; }
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(text).then(done, function () { window.prompt('Copy your result:', text); }); return; }
    } catch (e) { /* fall through */ }
    window.prompt('Copy your result:', text);
  }
  function msToMidnight() { var n = new Date(), m = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1); return m - n; }
  function finish(won) {
    state = 'done';
    stats.played++;
    if (won) {
      stats.won++;
      stats.streak++;
      stats.maxStreak = Math.max(stats.maxStreak, stats.streak);
      if (!stats.best || row < stats.best) stats.best = row;
    } else stats.streak = 0;
    MG.store.set('stats', stats);
    renderHud();
    showResult(won, false);
    MG.event('game_over', { won: won, guesses: row, mode: mode });
  }
  function showResult(won, revisit) {
    state = 'done';
    if (revisit) { // today's daily is already solved: show the finished board again
      answer = dailyWord(); guesses = daily.guesses.slice(); row = guesses.length;
      tileEls.forEach(function (t) { t.textContent = ''; t.className = 'wd-tile'; });
      for (var i = 0; i < row; i++) renderRow(i, true);
      renderKeys(); renderHud();
    }
    var again = h('button', { class: 'mg-btn' + (mode === 'daily' ? ' is-secondary' : ''), type: 'button', text: mode === 'daily' ? 'Play unlimited' : 'Play another word' });
    again.addEventListener('click', function () { MG.adBreak('next', 'word-guess-again', function () { start('unlimited'); }); });
    var shareBtn = h('button', { class: 'mg-btn', type: 'button', text: 'Share result' });
    shareBtn.addEventListener('click', function () { share(won, shareBtn); });
    var hrs = Math.floor(msToMidnight() / 36e5), mins = Math.floor(msToMidnight() / 6e4) % 60;
    overlay.innerHTML = '';
    overlay.append(h('div', { class: 'mg-card wd-card', role: 'dialog', 'aria-modal': 'true', 'aria-label': won ? 'You found the word' : 'Out of guesses' },
      h('div', { class: 'wd-badge', 'aria-hidden': 'true', text: won ? '🎉' : '🔤' }),
      h('div', null, h('small', { class: 'mg-label', text: won ? 'You found the word' : 'The word was' }),
        h('h2', { class: 'mg-title', text: won ? answer : answer }),
        !won ? h('p', { class: 'mg-sub', text: 'Six guesses, and the word was ' + answer + '.' }) : null),
      h('div', { class: 'wd-score' }, h('span', { class: 'mg-big', text: won ? row + '/6' : '0/6' }),
        h('span', { text: (won ? 'guesses · ' : '') + stats.won + ' wins in ' + stats.played + ' games · streak ' + stats.streak + (stats.maxStreak ? ' (best ' + stats.maxStreak + ')' : '') })),
      h('p', { class: 'mg-sub', text: (mode === 'daily' ? 'Daily word #' + dayNumber() + '. A new daily word in ' + hrs + 'h ' + mins + 'm. ' : '') + (won ? (row === 1 ? 'One guess — a perfect first try!' : row <= 3 ? 'Sharp guessing — that was quick.' : 'Found it with room to spare.') : (mode === 'daily' ? 'Warm up for tomorrow with unlimited words.' : 'A new word is waiting — common words only, so the next one is very gettable.')) }),
      h('div', { class: 'mg-row' }, again, shareBtn)));
    overlay.hidden = false;
    MG.focusSafe(shareBtn, 700);
  }
  function onKey(k) {
    if (state !== 'playing') return;
    if (k === 'ENTER') { submit(); return; }
    if (k === 'BACK') {
      if (col > 0) {
        col--;
        guesses[row] = (guesses[row] || '').slice(0, -1);
        renderRow(row, false);
      }
      return;
    }
    if (col >= 5) return;
    guesses[row] = (guesses[row] || '') + k;
    col++;
    renderRow(row, false);
    MG.sfx.tap();
  }

  /* ---------- pause (word games have no clock, but the button still hides the board) ---------- */
  function pauseGame() {
    if (state !== 'playing') return;
    state = 'paused';
    var resume = h('button', { class: 'mg-btn', type: 'button', text: 'Resume' });
    var restart = h('button', { class: 'mg-btn is-secondary', type: 'button', text: mode === 'daily' ? 'Play unlimited' : 'New word' });
    resume.addEventListener('click', function () { state = 'playing'; overlay.hidden = true; });
    restart.addEventListener('click', function () { start('unlimited'); });
    overlay.innerHTML = '';
    overlay.append(h('div', { class: 'mg-card', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Paused' },
      h('h2', { class: 'mg-title', text: 'Paused' }),
      h('p', { class: 'mg-sub', text: 'The word is waiting. Take your time — there is no clock in Word Guess.' }),
      h('div', { class: 'mg-row' }, restart, resume)));
    overlay.hidden = false;
    MG.focusSafe(resume, 300);
  }
  pauseBtn.addEventListener('click', function () {
    if (state === 'paused') { state = 'playing'; overlay.hidden = true; } else pauseGame();
  });
  MG.onPause(pauseGame);

  /* ---------- sound button ---------- */
  soundBtn.addEventListener('click', function () { MG.sound.toggle(); renderSound(); });
  function renderSound() {
    soundBtn.innerHTML = MG.sound.muted
      ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5Z" fill="currentColor"/><path d="m16 9 6 6M22 9l-6 6"/></svg>'
      : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5Z" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>';
    soundBtn.setAttribute('aria-label', MG.sound.muted ? 'Turn sound on' : 'Turn sound off');
  }

  /* ---------- input: physical keyboard ---------- */
  document.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (state === 'idle') { if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); start('daily'); } return; }
    if (state !== 'playing') return;
    if (e.code === 'Enter') { e.preventDefault(); onKey('ENTER'); }
    else if (e.code === 'Backspace') { e.preventDefault(); onKey('BACK'); }
    else if (/^[a-zA-Z]$/.test(e.key)) { onKey(e.key.toUpperCase()); }
  });

  /* ---------- start screen ---------- */
  function showStart() {
    var doneToday = daily && daily.done;
    var play = h('button', { class: 'mg-btn', type: 'button', text: doneToday ? 'See today\'s result' : 'Play today\'s word #' + dayNumber() });
    play.addEventListener('click', function () { start('daily'); });
    var free = h('button', { class: 'mg-btn is-secondary', type: 'button', text: 'Unlimited words' });
    free.addEventListener('click', function () { start('unlimited'); });
    overlay.innerHTML = '';
    overlay.append(h('div', { class: 'mg-card', role: 'dialog', 'aria-label': 'Word Guess' },
      h('div', { class: 'wd-badge', 'aria-hidden': 'true', text: '🔤' }),
      h('h2', { class: 'mg-title', text: 'Word Guess' }),
      h('p', { class: 'mg-sub', text: 'Guess the five-letter word in six tries. Green means the letter is right and in the right place, yellow means it is in the word but in the wrong place, and grey means it is not in the word at all.' + (stats.played ? ' You have played ' + stats.played + ' game' + (stats.played === 1 ? '' : 's') + ' and won ' + stats.won + '.' : '') }),
      h('div', { class: 'mg-row' }, free, play)));
    overlay.hidden = false;
  }

  /* ---------- start ---------- */
  renderSound(); renderHud(); showStart();
  if (SHOW) { // still frame: two guesses in, third row all green
    overlay.hidden = true;
    state = 'playing';
    answer = 'PLANT';
    guesses = ['CRANE', 'SLATE', 'PLANT'];
    row = 3; col = 0;
    for (var i = 0; i < 3; i++) renderRow(i, true);
    renderKeys();
    root.classList.add('is-showcase');
    renderHud();
    setTimeout(function () { document.documentElement.setAttribute('data-ready', '1'); }, 400);
  }
  MG.ready();
})();
