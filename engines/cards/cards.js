/* Bridge & Italian: four players in two partnerships at one card table, against the computer or online
 * with friends (each on their own device, with voice chat). One engine runs both games. */
(function () {
  'use strict';
  var MG = window.MG, h = MG.h, o = window.GAME_OPTIONS || {};

  /* ======================================================================================
   * Cards and rules. A card is a number 0-51: suit = card / 13 (0 clubs, 1 diamonds, 2 hearts,
   * 3 spades, the bridge order), rank = card % 13 (0 is the 2, 12 the ace).
   * Seats are 0 South, 1 West, 2 North, 3 East; seat % 2 is the side (0 North-South, 1 East-West)
   * and seat + 2 is the partner. Bridge goes clockwise (seat + 1 plays next), Italian goes the other
   * way round (seat + 3), as it is played in South Asia.
   * ====================================================================================== */
  var SUIT = ['♣', '♦', '♥', '♠'];
  var RANK = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
  var NT = 4;
  function suitOf(c) { return (c / 13) | 0; }
  function rankOf(c) { return c % 13; }
  function sideOf(p) { return p % 2; }
  function mateOf(p) { return (p + 2) % 4; }

  /* Italian, as the site's owner plays it: everyone sees five cards and bids how many of the 13 tricks
   * their side will take (7 to 13; the player after the dealer must open with at least 7, the others
   * raise or pass). The highest bidder calls trump, everyone gets eight more cards, and all 13 tricks
   * are played. The bidding side scores its bid when it takes that many tricks and loses it when it
   * does not; the other side loses 5 points when it takes fewer than 5 tricks. The first side to
   * reach the target (50 or 100) wins the game. */
  var RULES = {
    bridge: { dir: 1 },
    italian: { dir: -1, first: 5, minBid: 7, defendMin: 5, defendLoss: 5 }
  };
  function nextOf(st, p) { return (p + (RULES[st.game].dir > 0 ? 1 : 3)) % 4; }

  /* bids: 0 pass, -1 double, -2 redouble, 1..35 = level * 5 + strain - 4 (1 = 1 club, 35 = 7 NT) */
  function bidNum(level, strain) { return (level - 1) * 5 + strain + 1; }
  function bidLevel(b) { return ((b - 1) / 5 | 0) + 1; }
  function bidStrain(b) { return (b - 1) % 5; }

  function shuffled() {
    var d = [], r = new Uint32Array(52), i;
    for (i = 0; i < 52; i++) d.push(i);
    try { crypto.getRandomValues(r); } catch (e) { for (i = 0; i < 52; i++) r[i] = Math.random() * 4294967296; }
    for (i = 51; i > 0; i--) { var j = r[i] % (i + 1), t = d[i]; d[i] = d[j]; d[j] = t; }
    return d;
  }
  function dealHands() { var d = shuffled(), hs = [[], [], [], []]; for (var i = 0; i < 52; i++) hs[i % 4].push(d[i]); return hs; }

  function newState(game, n, dealer, sc) {
    return { game: game, n: n, dealer: dealer, sc: sc, phase: 'deal', hands: [null, null, null, null], full: null,
      counts: [0, 0, 0, 0], played: [], auction: [], contract: null, turn: -1, trick: [], last: null, tricks: [0, 0],
      trickNo: 0, dummy: -1, dummyShown: false, trump: -1, caller: -1, result: null, nextDealer: dealer, lead: -1, firstLead: [-1, -1, -1, -1] };
  }
  function has(st, p, c) { var hd = st.hands[p]; return !hd || hd.indexOf(c) >= 0; }
  function take(st, p, c) { var hd = st.hands[p]; if (hd) { var i = hd.indexOf(c); if (i >= 0) hd.splice(i, 1); } }
  function legalCards(st, p) {
    var hd = st.hands[p]; if (!hd) return [];
    if (!st.trick.length) return hd.slice();
    var led = suitOf(st.trick[0].c), follow = hd.filter(function (c) { return suitOf(c) === led; });
    return follow.length ? follow : hd.slice();
  }
  function isLegal(st, p, c) {
    if (!has(st, p, c) || st.played.indexOf(c) >= 0) return false;
    var hd = st.hands[p]; if (!hd || !st.trick.length) return true;
    var led = suitOf(st.trick[0].c);
    return suitOf(c) === led || !hd.some(function (x) { return suitOf(x) === led; });
  }
  function beats(a, b, led, trump) { // does card a beat card b?
    var sa = suitOf(a), sb = suitOf(b);
    if (sa === sb) return rankOf(a) > rankOf(b);
    if (sa === trump) return true;
    if (sb === trump) return false;
    return sa === led && sb !== led;
  }
  function winnerOf(trick, trump) {
    var w = trick[0], led = suitOf(w.c);
    for (var i = 1; i < trick.length; i++) if (beats(trick[i].c, w.c, led, trump)) w = trick[i];
    return w;
  }

  /* ---------- bridge auction ---------- */
  function auctionInfo(st) {
    var A = st.auction, cur = 0, by = -1, dbl = 0, lastBy = -1;
    for (var i = 0; i < A.length; i++) {
      var b = A[i].b;
      if (b > 0) { cur = b; by = A[i].p; dbl = 0; }
      else if (b === -1) { dbl = 1; lastBy = A[i].p; }
      else if (b === -2) { dbl = 2; lastBy = A[i].p; }
    }
    return { cur: cur, by: by, dbl: dbl, dblBy: lastBy };
  }
  function legalCall(st, p, b) {
    if (st.phase !== 'bid' || st.turn !== p) return false;
    if (b === 0) return true;
    var ai = auctionInfo(st);
    if (b > 0) return b <= 35 && b > ai.cur;
    if (!ai.cur) return false;
    if (b === -1) return ai.dbl === 0 && sideOf(ai.by) !== sideOf(p);
    if (b === -2) return ai.dbl === 1 && sideOf(ai.by) === sideOf(p);
    return false;
  }
  function auctionOver(A) {
    if (A.length === 4 && A.every(function (x) { return x.b === 0; })) return 'passed';
    if (A.length >= 4 && A.slice(-3).every(function (x) { return x.b === 0; }) && A.some(function (x) { return x.b > 0; })) return 'done';
    return '';
  }

  /* ---------- scores ---------- */
  // Bridge: every deal is scored on its own, as in duplicate bridge; who is vulnerable goes round in
  // fours, as in Chicago: nobody, then the dealer's side twice, then both.
  function vulnerable(st, side) {
    var k = st.n % 4;
    return k === 0 ? false : k === 3 ? true : sideOf(st.dealer) === side;
  }
  function bridgeScore(st) {
    var ct = st.contract, side = sideOf(ct.by), vul = vulnerable(st, side), got = st.tricks[side], need = ct.level + 6;
    var x = ct.dbl === 2 ? 4 : ct.dbl === 1 ? 2 : 1, pts = 0;
    if (got >= need) {
      var per = ct.strain < 2 ? 20 : 30, trickPts = (ct.strain === NT ? 40 + 30 * (ct.level - 1) : per * ct.level) * x;
      pts = trickPts + (trickPts >= 100 ? (vul ? 500 : 300) : 50);
      if (ct.level === 6) pts += vul ? 750 : 500;
      if (ct.level === 7) pts += vul ? 1500 : 1000;
      if (ct.dbl) pts += ct.dbl === 2 ? 100 : 50;
      var over = got - need;
      pts += over * (ct.dbl ? (vul ? 200 : 100) * (ct.dbl === 2 ? 2 : 1) : (ct.strain < 2 ? 20 : 30));
      return { side: side, pts: pts, made: true, diff: over };
    }
    var down = need - got;
    if (!ct.dbl) pts = down * (vul ? 100 : 50);
    else {
      for (var i = 1; i <= down; i++) pts += vul ? (i === 1 ? 200 : 300) : (i === 1 ? 100 : i <= 3 ? 200 : 300);
      if (ct.dbl === 2) pts *= 2;
    }
    return { side: 1 - side, pts: pts, made: false, diff: down };
  }
  function addScore(sc, res) {
    var tot = (sc && sc.tot || [0, 0]).slice();
    if (res && res.pts) tot[res.side] += res.pts;
    return { tot: tot, deals: ((sc && sc.deals) | 0) + 1 };
  }

  /* ---------- applying a move ----------
   * Every screen applies the same moves in the same order, so they all hold the same game.
   * Returns what happened (for the animation), or null when the move does not fit the game. */
  function step(st, d) {
    var p = d.p, k = st.game;
    if (d.a === 'all') { // the dealer's own copy of every hand
      st.full = d.hands.map(function (x) { return x.slice(); });
      for (var q = 0; q < 4; q++) st.hands[q] = st.full[q].slice(0, st.counts[q] + st.played.filter(function (c) { return st.full[q].indexOf(c) >= 0; }).length)
        .filter(function (c) { return st.played.indexOf(c) < 0; });
      return { k: 'hand' };
    }
    if (d.a === 'hand') { // my own cards, sent only to me
      if (!(p >= 0 && p < 4) || !Array.isArray(d.cards)) return null;
      var hd = st.hands[p] || [];
      d.cards.forEach(function (c) { if (c >= 0 && c < 52 && hd.indexOf(c) < 0 && st.played.indexOf(c) < 0) hd.push(c); });
      st.hands[p] = hd;
      return { k: 'hand', p: p };
    }
    if (d.a === 'more') { // Italian: the other eight cards each, then the bidder leads
      if (st.phase !== 'more') return null;
      for (var m = 0; m < 4; m++) { st.counts[m] += 13 - RULES.italian.first; if (st.full) st.hands[m] = st.full[m].slice(); }
      st.phase = 'play'; st.turn = st.lead = st.caller;
      return { k: 'more' };
    }
    if (d.a === 'dummy') {
      if (st.dummy < 0 || st.dummyShown || !Array.isArray(d.cards)) return null;
      st.hands[st.dummy] = d.cards.filter(function (c) { return st.played.indexOf(c) < 0; });
      st.dummyShown = true;
      return { k: 'dummy' };
    }
    if (d.a === 'bid') {
      if (k !== 'bridge' || !legalCall(st, p, d.b)) return null;
      st.auction.push({ p: p, b: d.b });
      var end = auctionOver(st.auction);
      if (end === 'passed') { finish(st, { passed: true }); return { k: 'bid', p: p, b: d.b, end: 'passed' }; }
      if (end === 'done') {
        var ai = auctionInfo(st), strain = bidStrain(ai.cur), side = sideOf(ai.by), decl = -1;
        for (var i = 0; i < st.auction.length; i++) {
          var e = st.auction[i];
          if (e.b > 0 && sideOf(e.p) === side && bidStrain(e.b) === strain) { decl = e.p; break; }
        }
        st.contract = { level: bidLevel(ai.cur), strain: strain, by: decl, dbl: ai.dbl, b: ai.cur };
        st.trump = strain === NT ? -1 : strain;
        st.dummy = mateOf(decl);
        st.phase = 'play'; st.turn = st.lead = nextOf(st, decl);
        return { k: 'bid', p: p, b: d.b, end: 'contract' };
      }
      st.turn = nextOf(st, p);
      return { k: 'bid', p: p, b: d.b };
    }
    if (d.a === 'call') { // Italian bid: 7 to 13 tricks, or 0 to pass
      if (k !== 'italian' || !legalItCall(st, p, d.b)) return null;
      st.auction.push({ p: p, b: d.b });
      if (!d.b) st.out[p] = true; else { st.high = d.b; st.caller = p; }
      var left = [0, 1, 2, 3].filter(function (x) { return !st.out[x]; });
      if (st.high === 13 || st.high && left.length === 1) {
        st.phase = 'trump'; st.turn = st.caller;
        return { k: 'call', p: p, b: d.b, end: true };
      }
      var nx = nextOf(st, p); while (st.out[nx]) nx = nextOf(st, nx);
      st.turn = nx;
      return { k: 'call', p: p, b: d.b };
    }
    if (d.a === 'trump') {
      if (k !== 'italian' || st.phase !== 'trump' || p !== st.caller || !(d.s >= 0 && d.s < 4)) return null;
      st.trump = d.s; st.phase = 'more';
      return { k: 'trump', p: p, s: d.s };
    }
    if (d.a === 'play') {
      var c = d.c;
      if (st.phase !== 'play' || p !== st.turn || !(c >= 0 && c < 52) || !isLegal(st, p, c)) return null;
      if (!st.trick.length && st.firstLead[p] < 0) st.firstLead[p] = suitOf(c);
      take(st, p, c); st.counts[p]--; st.played.push(c); st.trick.push({ p: p, c: c });
      var fx = { k: 'play', p: p, c: c };
      if (st.trick.length < 4) { st.turn = nextOf(st, p); return fx; }
      var w = winnerOf(st.trick, st.trump);
      st.tricks[sideOf(w.p)]++; st.trickNo++; st.last = st.trick; st.trick = [];
      st.turn = w.p; fx.win = w.p;
      if (k === 'bridge' && st.trickNo === 13) { finish(st, bridgeScore(st)); fx.end = true; }
      if (k === 'italian' && st.trickNo === 13) { finish(st, italianScore(st)); fx.end = true; }
      return fx;
    }
    return null;
  }
  function legalItCall(st, p, b) {
    if (st.phase !== 'bid' || st.turn !== p || st.out[p]) return false;
    if (b === 0) return st.high > 0; // the opening bidder must bid
    return b >= Math.max(RULES.italian.minBid, st.high + 1) && b <= 13;
  }
  function italianScore(st) {
    var R = RULES.italian, bs = sideOf(st.caller), got = st.tricks[bs], made = got >= st.high, delta = [0, 0];
    delta[bs] = made ? st.high : -st.high;
    var dset = st.tricks[1 - bs] < R.defendMin;
    if (dset) delta[1 - bs] = -R.defendLoss;
    return { delta: delta, made: made, bid: st.high, got: got, defSet: dset };
  }
  function finish(st, res) {
    st.phase = 'done'; st.result = res; st.turn = -1;
    st.nextDealer = nextOf(st, st.dealer);
    if (st.game === 'bridge') st.scAfter = addScore(st.sc, res.passed ? null : res);
    else {
      var tot = (st.sc.tot || [0, 0]).slice(), target = st.sc.target || 50;
      tot[0] += res.delta[0]; tot[1] += res.delta[1];
      var bs = sideOf(st.caller), win = tot[0] >= target || tot[1] >= target ? (tot[0] === tot[1] ? bs : tot[0] > tot[1] ? 0 : 1) : -1;
      st.scAfter = { tot: tot, deals: (st.sc.deals | 0) + 1, target: target, won: win };
      res.matchWon = win;
    }
  }
  // A new deal. full: every hand (only the dealer of the game knows them)
  function startState(game, n, dealer, sc, full) {
    var st = newState(game, n, dealer, sc), first = game === 'italian' ? RULES.italian.first : 13;
    st.counts = [first, first, first, first];
    if (full) { st.full = full.map(function (x) { return x.slice(); }); st.hands = full.map(function (x) { return x.slice(0, first); }); }
    if (game === 'bridge') { st.phase = 'bid'; st.turn = dealer; }
    else { st.phase = 'bid'; st.turn = nextOf(st, dealer); st.out = [false, false, false, false]; st.high = 0; }
    return st;
  }

  /* ======================================================================================
   * Computer players. Plain rules, no outside service: they count points the way club players do
   * (ace 4, king 3, queen 2, jack 1), bid a simple natural system, and play by the usual rules of
   * thumb (second hand low, third hand high, cash winners, draw trumps, ruff when the other side
   * is winning). They only use what a real player at their seat could see.
   * ====================================================================================== */
  function hcpOf(cards) { var s = 0; cards.forEach(function (c) { var r = rankOf(c); if (r >= 9) s += r - 8; }); return s; }
  function lensOf(cards) { var l = [0, 0, 0, 0]; cards.forEach(function (c) { l[suitOf(c)]++; }); return l; }
  function isBal(l) { var s = l.slice().sort(); return s[0] >= 2 && s[1] >= 3 || s[0] === 2 && s[1] === 3; }
  function honorsIn(cards, s) { return cards.filter(function (c) { return suitOf(c) === s && rankOf(c) >= 9; }).length; }
  function stopper(cards, s) { // A, Kx, Qxx
    var cs = cards.filter(function (c) { return suitOf(c) === s; }), top = cs.length ? Math.max.apply(null, cs.map(rankOf)) : -1;
    return top === 12 || top === 11 && cs.length >= 2 || top === 10 && cs.length >= 3;
  }

  /* What a player's calls have shown: a range of points and the suits they promised. */
  function shownBy(st, q) {
    var r = { min: 0, max: 40, len: [0, 0, 0, 0], nt: false, bid: false, passedOnly: true }, A = st.auction, opener = -1, roleSet = false;
    for (var i = 0; i < A.length; i++) {
      var e = A[i];
      if (e.b > 0 && opener < 0) opener = e.p;
      if (e.p !== q) continue;
      if (e.b === 0) { if (!r.bid && opener < 0) r.max = Math.min(r.max, 11); continue; }
      r.passedOnly = false;
      if (e.b === -1) { if (!r.bid) { r.min = Math.max(r.min, 12); r.bid = true; } continue; }
      if (e.b < 0) continue;
      var lv = bidLevel(e.b), s = bidStrain(e.b), first = !r.bid;
      r.bid = true;
      if (first && opener === q) { // the opening bid
        if (s === NT) { r.nt = true; if (lv === 1) { r.min = 15; r.max = 17; } else { r.min = 20; r.max = 21; } }
        else if (lv === 1) { r.min = 12; r.max = 21; r.len[s] = s >= 2 ? 5 : 3; }
        else if (lv === 2 && s === 0) { r.min = 22; }
        else { r.min = 6; r.max = 10; r.len[s] = lv + 4; }
      } else if (first && sideOf(opener) === sideOf(q)) { // a response to partner
        var raised = r.len[s] === 0 && shownSuitOf(st, mateOf(q), i, s);
        if (s === NT) { r.nt = true; r.min = lv === 1 ? 6 : lv === 2 ? 11 : 13; r.max = lv === 1 ? 10 : lv === 2 ? 12 : 17; }
        else if (raised) { r.len[s] = 3; r.min = lv <= 2 ? 6 : lv === 3 ? 10 : 13; r.max = lv <= 2 ? 9 : lv === 3 ? 12 : 19; }
        else { r.len[s] = 4; r.min = lv === 1 ? 6 : 10; }
      } else if (first) { // an overcall
        if (s === NT) { r.nt = true; r.min = 15; r.max = 18; } else { r.len[s] = 5; r.min = lv === 1 ? 8 : 10; r.max = 17; }
      } else { // later bids
        if (s === NT) r.nt = true;
        else r.len[s] = r.len[s] ? Math.max(r.len[s] + 1, 5) : 4;
      }
      roleSet = true;
    }
    return r;
  }
  function shownSuitOf(st, q, before, s) {
    for (var i = 0; i < before; i++) { var e = st.auction[i]; if (e.p === q && e.b > 0 && bidStrain(e.b) === s) return true; }
    return false;
  }
  function firstBidOf(st, q) { for (var i = 0; i < st.auction.length; i++) { var e = st.auction[i]; if (e.p === q && e.b > 0) return e.b; } return 0; }
  function cheapest(st, strain) { var cur = auctionInfo(st).cur, lv = cur ? bidLevel(cur) : 1; var b = bidNum(lv, strain); if (b <= cur) b = bidNum(lv + 1, strain); return b <= 35 ? b : 0; }

  function botBid(st, p) {
    var hand = st.hands[p], l = lensOf(hand), hcp = hcpOf(hand), bal = isBal(l);
    var pts = hcp + l.reduce(function (a, x) { return a + Math.max(0, x - 4); }, 0);
    var ai = auctionInfo(st), mate = mateOf(p), my = sideOf(p);
    var mine = firstBidOf(st, p), mates = firstBidOf(st, mate);
    var opened = -1; for (var i = 0; i < st.auction.length; i++) if (st.auction[i].b > 0) { opened = st.auction[i].p; break; }
    var ok = function (b) { return b > 0 && legalCall(st, p, b) ? b : 0; };
    var longest = function (cands) { var best = -1; cands.forEach(function (s) { if (best < 0 || l[s] > l[best] || l[s] === l[best] && s > best) best = s; }); return best; };

    // opening
    if (opened < 0) {
      if (bal && hcp >= 15 && hcp <= 17) return ok(bidNum(1, NT));
      if (bal && hcp >= 20 && hcp <= 21) return ok(bidNum(2, NT));
      if (hcp >= 12 || hcp >= 11 && pts >= 13) {
        var maj = l[3] >= 5 && l[3] >= l[2] ? 3 : l[2] >= 5 ? 2 : -1;
        if (maj >= 0) return ok(bidNum(1, maj));
        return ok(bidNum(1, l[1] > l[0] || l[1] === 4 && l[0] === 4 ? 1 : 0));
      }
      for (var s0 = 3; s0 >= 1; s0--) if (l[s0] === 6 && hcp >= 6 && hcp <= 10 && honorsIn(hand, s0) >= 2) return ok(bidNum(2, s0));
      for (var s1 = 3; s1 >= 0; s1--) if (l[s1] >= 7 && hcp >= 5 && hcp <= 10 && honorsIn(hand, s1) >= 2) return ok(bidNum(3, s1));
      return 0;
    }
    var P = shownBy(st, mate), pMid = P.bid ? Math.min(P.max, P.min + 3) : (P.passedOnly && st.auction.some(function (e) { return e.p === mate; }) ? 5 : 0);
    var comb = pts + pMid;

    // partner opened, my first answer
    if (sideOf(opened) === my && opened === mate && !mine) {
      var ob = firstBidOf(st, mate), ol = bidLevel(ob), os = bidStrain(ob);
      if (os === NT && ol === 1) {
        if (ai.cur !== ob) return hcp >= 10 ? ok(bidNum(3, NT)) : 0;
        for (var m = 3; m >= 2; m--) if (l[m] >= 6 && hcp >= 10) return ok(bidNum(4, m));
        for (m = 3; m >= 2; m--) if (l[m] >= 5 && hcp >= 10) return ok(bidNum(3, m));
        for (m = 3; m >= 2; m--) if (l[m] >= 5 && hcp <= 7) return ok(bidNum(2, m));
        if (hcp >= 18) return ok(bidNum(6, NT));
        if (hcp >= 10) return ok(bidNum(3, NT));
        if (hcp >= 8) return ok(bidNum(2, NT));
        return 0;
      }
      if (os === NT) { if (hcp >= 12) return ok(bidNum(6, NT)); for (m = 3; m >= 2; m--) if (l[m] >= 6 && hcp >= 4) return ok(bidNum(4, m)); return hcp >= 4 ? ok(bidNum(3, NT)) : 0; }
      if (ol >= 2 && !(ol === 2 && os === 0)) { // partner's weak opening
        if (l[os] >= 3 && pts >= 16) return ok(bidNum(os >= 2 ? 4 : 5, os));
        return 0;
      }
      if (pts < 6) return 0;
      var sup = l[os] >= (os >= 2 ? 3 : 5);
      if (sup) {
        var tp = pts; l.forEach(function (x, si) { if (si !== os) tp += x === 0 ? 3 : x === 1 ? 2 : 0; });
        if (os >= 2) return ok(bidNum(tp >= 13 ? 4 : tp >= 10 ? 3 : 2, os));
        if (tp >= 13) return bal ? ok(bidNum(3, NT)) : ok(bidNum(5, os));
      }
      var up = [0, 1, 2, 3].filter(function (s) { return s > os && l[s] >= 4 && bidNum(1, s) > ai.cur; });
      if (up.length && !(sup && os >= 2)) { var pick = l[up[0]] >= 5 ? longest(up) : up.filter(function (s) { return l[s] >= 4; })[0]; return ok(bidNum(1, pick)); }
      if (pts >= 11) {
        var two = [0, 1, 2, 3].filter(function (s) { return s !== os && l[s] >= (s >= 2 ? 5 : 4); });
        if (bal && hcp >= 13) return ok(bidNum(3, NT));
        if (two.length) return ok(cheapest(st, longest(two)));
        if (bal) return ok(bidNum(2, NT));
      }
      if (sup) return ok(cheapest(st, os));
      return ok(bidNum(1, NT));
    }

    // I opened; partner answered: my second bid
    if (opened === p && mates && auctionCount(st, p) === 1) {
      var mb = mates, ms = bidStrain(mb), mlv = bidLevel(mb), myOpen = firstBidOf(st, p), mys = bidStrain(myOpen);
      if (bidStrain(myOpen) === NT) return ntOpenerRebid();
      if (ms === mys) { // partner raised me
        var game = mys >= 2 ? 26 : 29;
        if (pts + (P.min + P.max) / 2 >= game) return ok(bidNum(mys >= 2 ? 4 : 5, mys));
        if (mlv === 2 && pts + (P.min + P.max) / 2 >= 23) return ok(bidNum(3, mys));
        return 0;
      }
      if (ms === NT) {
        if (mlv >= 3) return 0;
        if (l[mys] >= 6) return ok(cheapest(st, mys));
        if (mlv === 2) return pts >= 13 ? ok(bidNum(3, NT)) : 0;
        if (pts >= 18) return ok(bidNum(3, NT));
        if (pts >= 16 && bal) return ok(bidNum(2, NT));
        return 0;
      }
      if (ms >= 2 && l[ms] >= 4) return ok(bidNum(pts >= 19 ? 4 : pts >= 16 ? mlv + 1 : mlv, ms) > ai.cur ? bidNum(pts >= 19 ? 4 : pts >= 16 ? mlv + 1 : mlv, ms) : cheapest(st, ms));
      if (l[mys] >= 6) return ok(pts >= 16 ? cheapest(st, mys) + 5 : cheapest(st, mys));
      var newUp = [0, 1, 2, 3].filter(function (s) { return s !== mys && s !== ms && l[s] >= 4 && bidNum(1, s) > ai.cur; });
      if (newUp.length) return ok(bidNum(1, newUp[0]));
      if (bal) return pts >= 18 ? ok(bidNum(mlv === 1 ? 2 : 3, NT)) : ok(cheapest(st, NT));
      var low = [0, 1, 2, 3].filter(function (s) { return s !== mys && s !== ms && l[s] >= 4 && s < mys; });
      if (low.length) return ok(cheapest(st, low[0]));
      if (l[ms] >= 3 && ms < 2) return ok(cheapest(st, ms));
      return ok(cheapest(st, l[mys] >= 5 ? mys : NT));
    }
    function ntOpenerRebid() {
      var mb2 = mates, ms2 = bidStrain(mb2), ml2 = bidLevel(mb2);
      if (ms2 === NT) return ml2 === 2 && hcp >= 16 ? ok(bidNum(3, NT)) : 0;
      if (ml2 === 3 && ms2 >= 2) return ok(bidNum(l[ms2] >= 3 ? 4 : 3, l[ms2] >= 3 ? ms2 : NT));
      return 0;
    }

    // partner doubled for take-out and the next player passed: I must bid
    var last = st.auction[st.auction.length - 1], last2 = st.auction[st.auction.length - 2];
    if (!mine && last && last.b === 0 && last2 && last2.p === mate && last2.b === -1 && sideOf(ai.by) !== my) {
      var opS = bidStrain(ai.cur);
      if (bal && hcp >= 8 && opS !== NT && stopper(hand, opS)) return ok(cheapest(st, NT));
      var cands = [3, 2, 1, 0].filter(function (s) { return s !== opS; });
      var best = cands.reduce(function (a, s) { return l[s] > l[a] || l[s] === l[a] && s >= 2 && a < 2 ? s : a; }, cands[0]);
      var bb = cheapest(st, best);
      return ok(pts >= 10 && bb + 5 <= 35 ? bb + 5 : bb);
    }

    // the other side opened and my side has said nothing yet: overcall or double
    if (sideOf(opened) !== my && !mine && !mates) {
      var oS = bidStrain(ai.cur), oL = bidLevel(ai.cur);
      if (oL === 1 && oS !== NT && bal && hcp >= 15 && hcp <= 18 && stopper(hand, oS)) return ok(bidNum(1, NT));
      var five = [3, 2, 1, 0].filter(function (s) { return s !== oS && l[s] >= 5 && honorsIn(hand, s) >= 2; });
      if (five.length) {
        var fs = longest(five), fb = cheapest(st, fs);
        if (fb && (bidLevel(fb) === 1 && pts >= 8 || bidLevel(fb) === 2 && pts >= 11) && pts <= 17) return ok(fb);
      }
      if (ai.dbl === 0 && oL <= 2 && (hcp >= 12 && oS !== NT && l[oS] <= 2 && [0, 1, 2, 3].every(function (s) { return s === oS || l[s] >= 3; }) || hcp >= 17)) return legalCall(st, p, -1) ? -1 : 0;
      return 0;
    }

    // everything else: aim for the best contract the two hands seem to hold
    var pLen = P.len, fit = -1, fitLen = 0;
    for (var s2 = 3; s2 >= 0; s2--) { var t = l[s2] + pLen[s2]; if (pLen[s2] && t >= 8 && (t > fitLen || t === fitLen && s2 >= 2 && fit < 2)) { fit = s2; fitLen = t; } }
    var strain = fit >= 0 ? fit : -1;
    if (strain < 0) {
      var my6 = [3, 2, 1, 0].filter(function (s) { return l[s] >= 6; });
      if (my6.length) strain = longest(my6);
      else if (P.nt || bal || !P.bid) strain = NT;
      else { var pl = [3, 2, 1, 0].filter(function (s) { return pLen[s] >= 5 && l[s] >= 2; }); strain = pl.length ? pl[0] : NT; }
    }
    var ours = ai.by >= 0 && sideOf(ai.by) === my;
    var target;
    if (comb >= 33) target = 6;
    else if (strain === NT) target = comb >= 25 ? 3 : comb >= 23 ? 2 : 1;
    else if (strain >= 2) target = comb >= 26 ? 4 : comb >= 23 ? 3 : 2;
    else target = comb >= 29 ? 5 : comb >= 26 ? (bal ? 3 : 5) : comb >= 23 ? 3 : 2;
    if (strain < 2 && strain !== NT && comb >= 26 && comb < 29 && bal) strain = NT;
    if (!ours && ai.cur) { // competing: no higher than the length of our fit allows, unless we have the points for game
      var lawLevel = fit >= 0 ? fitLen - 6 : 1;
      if (comb < 23) target = Math.min(target, lawLevel);
      if (comb < 18) target = Math.min(target, P.bid ? 2 : 1);
      if (ai.dbl === 0 && bidLevel(ai.cur) >= 3 && comb >= 26 && fit < 0) return legalCall(st, p, -1) ? -1 : 0; // they are out of their depth
      if (ai.dbl === 0 && bidLevel(ai.cur) >= 3 && l[bidStrain(ai.cur)] >= 4 && hcp >= 12 && bidStrain(ai.cur) !== NT && honorsIn(hand, bidStrain(ai.cur)) >= 2) return legalCall(st, p, -1) ? -1 : 0;
    }
    if (ours && bidLevel(ai.cur) >= target) return 0;
    if (ours && ai.by === mate && bidLevel(ai.cur) >= 3 && bidStrain(ai.cur) === NT && strain < 2) return 0;
    var nb = cheapest(st, strain);
    if (nb && bidLevel(nb) <= target) return ok(nb);
    return 0;
  }
  function auctionCount(st, p) { return st.auction.filter(function (e) { return e.p === p; }).length; }

  /* Italian: from five cards, how many of the 13 tricks can our side take? */
  function itTrumpChoice(cards) {
    var best = 0, bs = -1;
    for (var s = 0; s < 4; s++) {
      var cs = cards.filter(function (c) { return suitOf(c) === s; }), v = cs.length * 3 + cs.reduce(function (a, c) { return a + Math.max(0, rankOf(c) - 7); }, 0);
      if (v > bs) { bs = v; best = s; }
    }
    return best;
  }
  function itEstimate(cards) {
    var tr = itTrumpChoice(cards), n = cards.filter(function (c) { return suitOf(c) === tr; }).length;
    return 5.3 + hcpOf(cards) * 0.15 + n * 0.5; // fitted on many computer-played hands
  }
  function botCall(st, p) {
    var est = itEstimate(st.hands[p] || []), min = Math.max(RULES.italian.minBid, st.high + 1);
    if (!st.high) return Math.max(min, Math.min(9, Math.floor(est - 0.3))); // the opener must bid
    if (st.caller === mateOf(p)) est -= 1.5; // do not bid over partner without a good reason
    return min <= 13 && est >= min + 0.4 ? min : 0;
  }

  /* ---------- card play ---------- */
  // What player p (or the declarer playing dummy's cards, when p is dummy) can see.
  function viewFor(st, p) {
    var me = p, ctrl = p, friend = -1;
    if (st.game === 'bridge' && st.dummy >= 0 && st.contract) {
      var decl = st.contract.by;
      if (p === st.dummy) ctrl = decl;
      if (ctrl === decl && st.dummyShown) friend = ctrl === p ? st.dummy : decl;
    }
    var known = {};
    st.played.forEach(function (c) { known[c] = 'x'; });
    (st.hands[me] || []).forEach(function (c) { known[c] = 'me'; });
    if (friend >= 0) (st.hands[friend] || []).forEach(function (c) { known[c] = 'friend'; });
    var oppVis = -1;
    if (st.game === 'bridge' && st.dummyShown && sideOf(st.dummy) !== sideOf(ctrl)) { oppVis = st.dummy; (st.hands[oppVis] || []).forEach(function (c) { known[c] = 'opp'; }); }
    if (st.game === 'bridge' && st.dummyShown && p === st.dummy) { (st.hands[st.contract.by] || []).forEach(function (c) { if (!known[c]) known[c] = 'friend'; }); }
    return { known: known, friend: friend, oppVis: oppVis, ctrl: ctrl };
  }
  // Is card c the best card left in its suit, as far as the other side could beat it?
  function isMaster(v, c) {
    var s = suitOf(c);
    for (var r = rankOf(c) + 1; r < 13; r++) { var k = v.known[s * 13 + r]; if (!k || k === 'opp') return false; }
    return true;
  }
  function unseenIn(v, s) { var n = 0; for (var r = 0; r < 13; r++) { var k = v.known[s * 13 + r]; if (!k || k === 'opp') n++; } return n; }
  function lowest(cs) { return cs.reduce(function (a, c) { return rankOf(c) < rankOf(a) ? c : a; }); }
  function highest(cs) { return cs.reduce(function (a, c) { return rankOf(c) > rankOf(a) ? c : a; }); }

  function botPlay(st, p) {
    var legal = legalCards(st, p);
    if (legal.length === 1) return legal[0];
    var v = viewFor(st, p), tr = st.trump, trick = st.trick, mate = mateOf(p), hand = st.hands[p];
    if (!trick.length) return botLead(st, p, v, legal);
    var led = suitOf(trick[0].c), win = winnerOf(trick, tr), mateWins = win.p === mate, last = trick.length === 3;
    var follow = legal.filter(function (c) { return suitOf(c) === led; });
    if (follow.length) {
      var beat = follow.filter(function (c) { return beats(c, win.c, led, tr); });
      if (mateWins) {
        if (last || isMaster(v, win.c) && !(tr >= 0 && led !== tr && trick.length === 1)) return lowest(follow);
        if (rankOf(win.c) >= 10) return lowest(follow);
      }
      if (!beat.length) return lowest(follow);
      if (last) return lowest(beat);
      var masters = beat.filter(function (c) { return isMaster(v, c); });
      if (trick.length === 1) { // second hand low, unless covering an honour or winning cheaply with a sure winner
        if (masters.length && (rankOf(trick[0].c) >= 9 || st.game === 'italian' && rankOf(lowest(masters)) >= 11)) return lowest(masters);
        return lowest(follow);
      }
      if (masters.length) return lowest(masters); // third hand: win as cheaply as is safe
      return mateWins ? lowest(follow) : highest(beat);
    }
    var trumps = tr >= 0 ? legal.filter(function (c) { return suitOf(c) === tr; }) : [];
    var safe = mateWins && (last || isMaster(v, win.c) && suitOf(win.c) === tr || isMaster(v, win.c) && unseenIn(v, tr) === 0);
    if (trumps.length && !safe && !(mateWins && last)) {
      var over = trumps.filter(function (c) { return beats(c, win.c, led, tr); });
      if (over.length) return lowest(over);
    }
    return discard(v, legal, tr);
  }
  function discard(v, legal, tr) {
    var side = legal.filter(function (c) { return suitOf(c) !== tr; });
    var pool = side.length ? side : legal;
    var notMasters = pool.filter(function (c) { return !isMaster(v, c); });
    if (notMasters.length) pool = notMasters;
    return pool.reduce(function (a, c) { return rankOf(c) < rankOf(a) ? c : a; });
  }
  function botLead(st, p, v, legal) {
    var tr = st.trump, hand = st.hands[p], l = lensOf(hand), mate = mateOf(p);
    var attackers = st.game === 'bridge' ? (st.contract && sideOf(st.contract.by) === sideOf(p)) : sideOf(st.caller) === sideOf(p);
    var bySuit = function (s) { return hand.filter(function (c) { return suitOf(c) === s; }).sort(function (a, b) { return rankOf(b) - rankOf(a); }); };
    var topOfSeq = function (cs) { // AK, KQ, QJ, JT...: lead the top one
      for (var i = 0; i + 1 < cs.length; i++) if (rankOf(cs[i]) - rankOf(cs[i + 1]) === 1 && rankOf(cs[i]) >= 9) return cs[i];
      return -1;
    };
    // the opening lead in bridge
    if (st.game === 'bridge' && st.played.length === 0) {
      var mates = [3, 2, 1, 0].filter(function (s) { return s !== tr && shownBy(st, mate).len[s] > 0 && l[s] > 0; });
      if (mates.length) { var ms = bySuit(mates[0]); var sq = topOfSeq(ms); return sq >= 0 ? sq : ms.length <= 2 ? ms[0] : ms[ms.length - 1]; }
      var order = [0, 1, 2, 3].filter(function (s) { return s !== tr && l[s] > 0; }).sort(function (a, b) { return l[b] - l[a]; });
      for (var i = 0; i < order.length; i++) { var sq2 = topOfSeq(bySuit(order[i])); if (sq2 >= 0) return sq2; }
      if (tr >= 0) {
        var single = order.filter(function (s) { return l[s] === 1 && rankOf(bySuit(s)[0]) < 9; });
        if (single.length && l[tr] >= 1) return bySuit(single[0])[0];
        var noAce = order.filter(function (s) { return rankOf(bySuit(s)[0]) !== 12; });
        if (noAce.length) { var na = bySuit(noAce[0]); return na.length >= 3 ? na[na.length - 1] : na[0]; }
      }
      if (order.length) { var lg = bySuit(order[0]); return lg.length >= 4 ? lg[3] : lg[lg.length - 1]; }
      return legal[0];
    }
    // draw trumps when we are the attackers and hold more of them
    if (tr >= 0 && attackers) {
      var myTr = bySuit(tr), friendTr = v.friend >= 0 ? (st.hands[v.friend] || []).filter(function (c) { return suitOf(c) === tr; }).length : 0;
      var out = unseenIn(v, tr) - (v.friend >= 0 ? 0 : 0);
      if (myTr.length && out > 0 && (myTr.length + friendTr > out || st.game === 'italian' && myTr.length >= 3)) {
        var mt = myTr.filter(function (c) { return isMaster(v, c); });
        if (mt.length) return mt[0];
        if (myTr.length + friendTr >= out + 3) return myTr[myTr.length - 1];
      }
    }
    // cash a sure winner
    var cash = legal.filter(function (c) { return isMaster(v, c) && (suitOf(c) === tr || tr < 0 || unseenIn(v, tr) === 0 || unseenIn(v, suitOf(c)) >= 2); });
    if (cash.length) return cash.reduce(function (a, c) { return l[suitOf(c)] < l[suitOf(a)] ? c : a; });
    // go back to the suit partner led first
    var mateLead = -1;
    if (st.firstLead && st.firstLead[mate] >= 0) mateLead = st.firstLead[mate];
    if (mateLead >= 0 && mateLead !== tr && l[mateLead]) { var ml = bySuit(mateLead); return ml.length <= 2 ? ml[0] : ml[ml.length - 1]; }
    // otherwise lead low from the longest side suit (top of a sequence if there is one)
    var sides = [0, 1, 2, 3].filter(function (s) { return s !== tr && l[s] > 0; }).sort(function (a, b) { return l[b] - l[a]; });
    if (sides.length) { var sc2 = bySuit(sides[0]), sq3 = topOfSeq(sc2); return sq3 >= 0 ? sq3 : sc2[sc2.length - 1]; }
    return lowest(legal);
  }

  /* ======================================================================================
   * The table: settings, players, the order moves are applied in, and the cards on screen.
   * ====================================================================================== */
  var game = MG.store.get('game', o.game || 'bridge'); if (!RULES[game]) game = 'bridge';
  var target = MG.store.get('target', 50) === 100 ? 100 : 50;
  var mode = 'cpu';                      // 'cpu' | 'online'
  var st = null, me = 0, humans = [0, -1, -1, -1], mySeat = 0;
  var net = null, netOn = false, netSeats = 2, talk = null;
  var queue = [], busy = false, fast = false, botTimer = 0, botKey = '', sentKey = {}, waitNext = false;
  var POS_OF_SEAT = [0, 2, 1, 3];        // online: the first two people sit as partners
  var ICON = {
    soundOn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5Z" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>',
    soundOff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5Z" fill="currentColor"/><path d="m16 9 6 6M22 9l-6 6"/></svg>',
    menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M5 7h14M5 12h14M5 17h14"/></svg>',
    bot: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4.5" y="8" width="15" height="11" rx="3.5"/><path d="M12 4.5V8"/><circle cx="9.3" cy="13.2" r="1.2" fill="currentColor" stroke="none"/><circle cx="14.7" cy="13.2" r="1.2" fill="currentColor" stroke="none"/></svg>'
  };

  function online() { return mode === 'online'; }
  function authority() { return !online() || mySeat === 0; } // deals the cards and moves the computer players
  function slotOf(p) { return (p - me + 4) % 4; }              // 0 bottom (me), 1 left, 2 top, 3 right
  function nameOf(p) { var s = slotOf(p); return s === 0 ? 'You' : s === 2 ? 'Partner' : s === 1 ? 'Left' : 'Right'; }
  function sideName(side) { return side === sideOf(me) ? 'We' : 'They'; }
  function ctrlPos(p) { return st && st.game === 'bridge' && st.phase === 'play' && p === st.dummy && st.contract ? st.contract.by : p; }
  function ctrlSeat(p) { return humans[ctrlPos(p)]; }          // the person who plays for p, or -1 for the computer
  function mineToPlay(p) { return p >= 0 && ctrlSeat(p) === mySeat; }
  function visibleHand(p) { return p === me || st && st.game === 'bridge' && st.dummyShown && p === st.dummy; }
  function suitOrder() { // alternate colours; trump first once it is known
    var base = [3, 2, 0, 1];
    if (!st || st.trump < 0) return base;
    var t = st.trump, rest = base.filter(function (s) { return s !== t; });
    var red = function (s) { return s === 1 || s === 2; };
    rest.sort(function (a, b) { return (red(a) === red(t) ? 1 : 0) - (red(b) === red(t) ? 1 : 0); });
    if (rest.length === 3 && red(rest[0]) === red(rest[1])) rest = [rest[0], rest[2], rest[1]];
    return [t].concat(rest);
  }
  function sortCards(cs) { var ord = suitOrder(); return cs.slice().sort(function (a, b) { return ord.indexOf(suitOf(a)) - ord.indexOf(suitOf(b)) || rankOf(b) - rankOf(a); }); }
  function callText(b) {
    if (st && st.game === 'italian') return b ? String(b) : 'Pass';
    return b === 0 ? 'Pass' : b === -1 ? 'X' : b === -2 ? 'XX' : bidLevel(b) + (bidStrain(b) === NT ? 'NT' : SUIT[bidStrain(b)]);
  }
  function strainHtml(s) { return s === NT ? 'NT' : '<span class="ct-s' + s + '">' + SUIT[s] + '</span>'; }
  function contractHtml(ct) { return ct.level + strainHtml(ct.strain) + (ct.dbl === 2 ? 'XX' : ct.dbl ? 'X' : ''); }

  /* ---------- DOM ---------- */
  var scoreWe = h('b'), scoreThey = h('b'), infoLbl = h('small'), infoVal = h('b'), trickWe = h('b'), trickThey = h('b');
  var soundBtn = h('button', { class: 'mg-icon-btn', type: 'button' });
  var menuBtn = h('button', { class: 'mg-icon-btn', type: 'button', 'aria-label': 'Menu', html: ICON.menu });
  var scorePill = h('span', { class: 'mg-pill ct-score' }, h('small', { text: 'We' }), scoreWe, h('i', { class: 'ct-sep', 'aria-hidden': 'true' }), h('small', { text: 'They' }), scoreThey);
  var infoPill = h('span', { class: 'mg-pill ct-info' }, infoLbl, infoVal);
  var trickPill = h('span', { class: 'mg-pill ct-tricks', hidden: true }, h('small', { text: 'Tricks' }), trickWe, h('i', { class: 'ct-dash', text: '–' }), trickThey);
  var hud = h('div', { class: 'mg-hud ct-hud' }, scorePill, infoPill, trickPill, h('span', { class: 'mg-spacer' }), soundBtn, menuBtn);
  var layer = h('div', { class: 'ct-layer' });
  var panel = h('div', { class: 'ct-panel', hidden: true });
  var status = h('div', { class: 'ct-status', 'aria-live': 'polite' });
  var seatEls = [0, 1, 2, 3].map(function (slot) {
    var el = h('div', { class: 'ct-seat', 'data-slot': String(slot) },
      h('span', { class: 'ct-name' }), h('span', { class: 'ct-chip ct-dealer', text: 'D', hidden: true, title: 'Dealer' }),
      h('span', { class: 'ct-bot', hidden: true, html: ICON.bot }), h('span', { class: 'ct-bubble', hidden: true }));
    return el;
  });
  var table = h('div', { class: 'ct-table' }, seatEls, layer, panel, status);
  var overlay = h('div', { class: 'mg-overlay ct-overlay', hidden: true });
  var root = h('div', { class: 'mg-root ct mg-noside' }, hud, table, overlay);
  document.getElementById('game').append(root);

  function renderSound() {
    soundBtn.innerHTML = MG.sound.muted ? ICON.soundOff : ICON.soundOn;
    soundBtn.setAttribute('aria-label', MG.sound.muted ? 'Turn sound on' : 'Turn sound off');
  }
  soundBtn.addEventListener('click', function () { MG.sound.toggle(); renderSound(); });
  menuBtn.addEventListener('click', function () { MG.sfx.tap(); showMenu(); });

  /* ---------- geometry ---------- */
  var G = { W: 360, H: 480, cw: 60, ch: 85 };
  function measure() {
    var W = table.clientWidth || 360, H = table.clientHeight || 480;
    var cw = Math.max(40, Math.min(96, W * 0.16, H * 0.125 + 6));
    G = { W: W, H: H, cw: cw, ch: cw * 1.42 };
    table.style.setProperty('--cw', cw.toFixed(1) + 'px');
    return G;
  }
  function jitter(c, k) { return ((c * 7919 + k * 104729) % 1000) / 1000 - 0.5; }
  function handTop() { return G.H - G.ch - 12; }
  function topBottom() { return 12 + G.ch * 0.6; }
  function center() { var y = (topBottom() + handTop()) / 2 + G.ch * 0.06; return { x: G.W / 2, y: y }; }

  /* the hands: one list of card elements per seat; an element shows a card (el.card >= 0) or its back */
  var pools = [[], [], [], []], trickEls = [], deckIdx = 0;
  function newCard(atDeck) {
    var el = h('div', { class: 'ct-card is-back' }, h('div', { class: 'ct-in' }));
    el.card = -1; el.style.setProperty('--t', (0.36 + Math.random() * 0.14).toFixed(2) + 's');
    layer.append(el);
    if (atDeck) { var c = center(); setPos(el, { x: c.x, y: c.y, r: (Math.random() - 0.5) * 10, s: 0.55, z: 1 }, false); }
    return el;
  }
  function face(el, c) {
    el.card = c;
    var s = suitOf(c), r = RANK[rankOf(c)];
    el.classList.remove('is-back');
    el.classList.toggle('is-red', s === 1 || s === 2);
    el.firstChild.innerHTML = '<span class="ct-ix"><b>' + r + '</b><i>' + SUIT[s] + '</i></span><span class="ct-pip">' + SUIT[s] + '</span><span class="ct-ix is-end"><b>' + r + '</b><i>' + SUIT[s] + '</i></span>';
    el.setAttribute('aria-label', r + SUIT[s]);
  }
  function flipTo(el, c, delay) {
    setTimeout(function () {
      if (!el.isConnected) return;
      el.classList.add('is-flip');
      setTimeout(function () { face(el, c); }, 120);
      setTimeout(function () { el.classList.remove('is-flip'); }, 260);
    }, delay || 0);
  }
  function setPos(el, t, anim, delay) {
    el.style.transitionDelay = anim && delay ? delay + 'ms' : '0ms';
    if (!anim) el.classList.add('no-anim');
    el.style.transform = 'translate(' + (t.x - G.cw / 2).toFixed(1) + 'px,' + (t.y - G.ch / 2).toFixed(1) + 'px) rotate(' + (t.r || 0).toFixed(2) + 'deg) scale(' + (t.s || 1) + ')';
    el.style.zIndex = String(t.z || 1);
    if (!anim) { void el.offsetWidth; el.classList.remove('no-anim'); }
  }

  function targetsFor(p, n) {
    var slot = slotOf(p), out = [], i, W = G.W, H = G.H, cw = G.cw, ch = G.ch;
    var faceUp = visibleHand(p);
    if (slot === 0) {
      var step = Math.min(cw * 0.6, (W - 20 - cw) / Math.max(1, n - 1)), total = cw + step * (n - 1), x0 = W / 2 - total / 2 + cw / 2;
      var a = Math.min(2.2, 26 / Math.max(n, 1));
      for (i = 0; i < n; i++) { var off = i - (n - 1) / 2; out.push({ x: x0 + i * step, y: H - ch / 2 - 10 + off * off * 0.35 * (step / 26), r: off * a * 0.6, s: 1, z: 100 + i }); }
      return out;
    }
    if (faceUp) return dummyTargets(slot, n);
    var s = 0.5, cws = cw * s, chs = ch * s;
    if (slot === 2) {
      var st2 = Math.min(cws * 0.34, (W * 0.5) / Math.max(1, n)), x2 = W / 2 - st2 * (n - 1) / 2;
      for (i = 0; i < n; i++) { var o2 = i - (n - 1) / 2; out.push({ x: x2 + i * st2, y: 10 + chs / 2 + Math.abs(o2) * 0.6, r: 180 + o2 * 1.4, s: s, z: 10 + i }); }
      return out;
    }
    var midY = (topBottom() + handTop()) / 2, st3 = Math.min(cws * 0.3, (H * 0.36) / Math.max(1, n)), y3 = midY - st3 * (n - 1) / 2;
    var x3 = slot === 1 ? 8 + chs / 2 : W - 8 - chs / 2;
    for (i = 0; i < n; i++) { var o3 = i - (n - 1) / 2; out.push({ x: x3 + Math.abs(o3) * 0.5 * (slot === 1 ? 1 : -1), y: y3 + i * st3, r: (slot === 1 ? 90 : -90) + o3 * 1.2, s: s, z: 10 + i }); }
    return out;
  }
  // dummy, face up, sorted into its suits: columns at the top, rows at the sides
  function dummyTargets(slot, n) {
    var cards = pools[st.dummy].map(function (el) { return el.card; });
    var ord = suitOrder(), groups = ord.map(function (s) { return cards.filter(function (c) { return suitOf(c) === s; }).sort(function (a, b) { return rankOf(b) - rankOf(a); }); })
      .filter(function (g) { return g.length; });
    var pos = {}, W = G.W, cw = G.cw, ch = G.ch;
    if (slot === 2) {
      var s = 0.62, cws = cw * s, chs = ch * s, gap = 6, tot = groups.length * (cws + gap) - gap, x0 = W / 2 - tot / 2 + cws / 2;
      var vstep = Math.min(chs * 0.3, (center().y - G.ch * 0.55 - 8 - chs) / 5);
      groups.forEach(function (g, j) { g.forEach(function (c, i) { pos[c] = { x: x0 + j * (cws + gap), y: 8 + chs / 2 + i * vstep, r: 0, s: s, z: 20 + i }; }); });
    } else {
      var s2 = 0.56, cw2 = cw * s2, ch2 = ch * s2, hstep = Math.min(cw2 * 0.36, 15), rowStep = ch2 * 0.6;
      var y0 = topBottom() + ch2 / 2 - 4;
      groups.forEach(function (g, j) {
        var rowW = cw2 + hstep * (g.length - 1), xs = slot === 1 ? 6 + cw2 / 2 : W - 6 - rowW + cw2 / 2;
        g.forEach(function (c, i) { pos[c] = { x: xs + i * hstep, y: y0 + j * rowStep, r: 0, s: s2, z: 20 + j * 14 + i }; });
      });
    }
    return pools[st.dummy].map(function (el) { return pos[el.card]; });
  }
  function trickTarget(p, c, i) {
    var cc = center(), slot = slotOf(p), dx = G.cw * 0.6, dy = G.ch * 0.3;
    var off = [[0, dy], [-dx, 0], [0, -dy], [dx, 0]][slot];
    return { x: cc.x + off[0] + jitter(c, 1) * 8, y: cc.y + off[1] + jitter(c, 2) * 8, r: jitter(c, 3) * 16, s: 0.92, z: 300 + i };
  }

  /* Put every card where the game says it is. New cards fly in from the deck one after another. */
  function placeAll(anim) {
    if (!st) return;
    measure();
    var made = 0;
    for (var p = 0; p < 4; p++) {
      var pool = pools[p];
      if (visibleHand(p) && st.hands[p]) {
        var want = sortCards(st.hands[p]), next = [];
        want.forEach(function (c) {
          var el = null, k;
          for (k = 0; k < pool.length; k++) if (pool[k].card === c) { el = pool[k]; break; }
          if (!el) for (k = 0; k < pool.length; k++) if (pool[k].card < 0 && next.indexOf(pool[k]) < 0) { el = pool[k]; flipTo(el, c, anim ? 180 : 0); el.card = c; break; }
          if (!el) { el = newCard(anim); el.fresh = made++; if (anim) flipTo(el, c, el.fresh * 32 + 330); else face(el, c); el.card = c; }
          next.push(el);
        });
        pool.forEach(function (el) { if (next.indexOf(el) < 0) el.remove(); });
        pools[p] = next;
      } else {
        while (pool.length > st.counts[p]) pool.pop().remove();
        while (pool.length < st.counts[p]) { var b = newCard(anim); b.fresh = made++; pool.push(b); }
      }
    }
    // deal order: one card to each seat in turn
    var order = [];
    for (var round = 0; round < 13; round++) for (var q = 0; q < 4; q++) { var e = pools[q].filter(function (x) { return x.fresh != null; })[round]; if (e) order.push(e); }
    order.forEach(function (el, i) { el.dealAt = i; });
    for (p = 0; p < 4; p++) {
      var ts = targetsFor(p, pools[p].length);
      pools[p].forEach(function (el, i) {
        var d = el.fresh != null ? el.dealAt * 32 : 0;
        if (el.fresh != null && anim && i % 4 === 0) setTimeout(function () { MG.tone(1500, 0.02, 'triangle', 0.012); }, d);
        el.fresh = null;
        if (ts[i]) setPos(el, ts[i], anim, d);
      });
    }
    trickEls.forEach(function (t, i) { setPos(t.el, trickTarget(t.p, t.el.card, i), anim); });
    placeSeats();
    markPlayable();
    return made;
  }
  function placeSeats() {
    var W = G.W, H = G.H, cc = center();
    seatEls.forEach(function (el, slot) {
      var p = (me + slot) % 4, x, y, anchor;
      if (slot === 0) { x = 10; y = handTop() - 26; anchor = 'start'; }
      else if (slot === 2) { x = W / 2; y = st && visibleHand(p) ? 6 : 10 + G.ch * 0.5 + 6; anchor = 'mid'; }
      else if (slot === 1) { x = st && visibleHand(p) ? 8 : 12 + G.ch * 0.5; y = st && visibleHand(p) ? topBottom() - 30 : cc.y - G.ch * 0.36 - 30; anchor = 'start'; }
      else { x = st && visibleHand(p) ? W - 8 : W - 12 - G.ch * 0.5; y = st && visibleHand(p) ? topBottom() - 30 : cc.y - G.ch * 0.36 - 30; anchor = 'end'; }
      el.style.left = x + 'px'; el.style.top = y + 'px';
      el.setAttribute('data-anchor', anchor);
      el.querySelector('.ct-name').textContent = nameOf(p);
      el.querySelector('.ct-dealer').hidden = !st || st.dealer !== p;
      el.querySelector('.ct-bot').hidden = !(online() && humans[p] < 0);
      el.classList.toggle('is-turn', !!st && st.turn === p && st.phase !== 'done');
      el.classList.toggle('is-dummy', !!st && st.game === 'bridge' && st.dummyShown && st.dummy === p);
    });
  }
  function markPlayable() {
    var actor = st && st.phase === 'play' && !busy && !queue.length && mineToPlay(st.turn) ? st.turn : -1;
    var legal = actor >= 0 ? legalCards(st, actor) : [];
    for (var p = 0; p < 4; p++) pools[p].forEach(function (el) {
      var can = p === actor && legal.indexOf(el.card) >= 0;
      el.classList.toggle('is-play', can);
      el.classList.toggle('is-dim', p === actor && !can);
      el.classList.toggle('is-mine', p === me);
      if (can) { el.setAttribute('tabindex', '0'); el.setAttribute('role', 'button'); }
      else { el.removeAttribute('tabindex'); el.removeAttribute('role'); el.classList.remove('is-sel'); }
    });
  }
  function clearTable() { layer.innerHTML = ''; pools = [[], [], [], []]; trickEls = []; }

  /* ---------- choosing a card ---------- */
  var lastPointer = 'mouse', selEl = null;
  layer.addEventListener('pointerdown', function (e) { lastPointer = e.pointerType || 'mouse'; });
  layer.addEventListener('click', function (e) {
    var el = e.target.closest('.ct-card');
    if (!el || !el.classList.contains('is-play')) { if (selEl) { selEl.classList.remove('is-sel'); selEl = null; } return; }
    if (lastPointer === 'touch' && selEl !== el) { // on a touch screen the first tap lifts the card, the second plays it
      if (selEl) selEl.classList.remove('is-sel');
      selEl = el; el.classList.add('is-sel'); MG.sfx.tap(); return;
    }
    playCard(el.card);
  });
  layer.addEventListener('keydown', function (e) {
    var el = e.target.closest && e.target.closest('.ct-card');
    if (el && el.classList.contains('is-play') && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); playCard(el.card); }
  });
  function playCard(c) {
    if (!st || st.phase !== 'play' || busy || queue.length || !mineToPlay(st.turn)) return;
    if (!isLegal(st, st.turn, c)) return;
    selEl = null;
    act({ a: 'play', n: st.n, p: st.turn, c: c });
  }

  /* ---------- moves ---------- */
  function act(d) { // a move made on this screen (by me, or by a computer player this screen runs)
    if (online()) { if (!net || !net.send(d)) return; }
    enqueue(d, mySeat);
  }
  function enqueue(d, from) { queue.push([d, from]); pump(); }
  function pump() {
    while (!busy && queue.length) {
      var it = queue.shift(), d = it[0], from = it[1], fx = null;
      if (!d || typeof d.a !== 'string') continue;
      if (d.a === 'deal') fx = applyDeal(d, from);
      else if (d.a === 'next') { if (authority() && st && st.phase === 'done' && (d.n | 0) === st.n && !waitNext) nextDeal(); continue; }
      else if (!st || (d.n | 0) !== st.n || !allowed(d, from)) continue;
      else fx = step(st, d);
      if (!fx) continue;
      if (fast) continue;
      busy = true;
      show(fx, function () { busy = false; pump(); });
    }
    if (!busy && !queue.length && !fast) { render(); drive(); }
  }
  function allowed(d, from) {
    if (!online() || from === mySeat && !fast) return true;
    if (d.a === 'all' || d.a === 'more' || d.a === 'hand') return from === 0;
    if (d.a === 'dummy') return st.dummy >= 0 && from === (humans[st.dummy] >= 0 ? humans[st.dummy] : 0);
    var who = ctrlSeat(d.p);
    return who === from || who < 0 && from === 0;
  }
  function applyDeal(d, from) {
    if (online() && from !== 0) return null;
    if (st && (d.n | 0) <= st.n && !fast && !(st.n === 0 && (d.n | 0) === 0 && st.phase === 'wait')) return null;
    if (!RULES[d.g]) return null;
    if (d.g !== game) { game = d.g; }
    st = startState(d.g, d.n | 0, d.dl | 0, d.sc || { tot: [0, 0], deals: 0, target: target }, d.full || null);
    botKey = ''; waitNext = false;
    return { k: 'deal' };
  }

  /* what each move looks like */
  function show(fx, done) {
    var wait = 0;
    if (fx.k === 'deal') {
      overlay.hidden = true; clearTable(); measure();
      var n = placeAll(true); wait = n * 32 + 520;
      render();
    } else if (fx.k === 'hand' || fx.k === 'more' || fx.k === 'dummy') {
      var m = placeAll(true); wait = m ? m * 32 + 480 : 60;
      if (fx.k === 'dummy') wait = 420;
    } else if (fx.k === 'bid' || fx.k === 'call') {
      MG.sfx.tap(); render(); wait = 260;
      if (fx.end === 'passed') wait = 600;
      else if (fx.end) { toast(st.game === 'bridge' ? contractLine() : ''); wait = 900; }
    } else if (fx.k === 'trump') {
      MG.sfx.good(); render(); toast('Trump: ' + SUIT[fx.s]); wait = 700;
    } else if (fx.k === 'play') {
      var pool = pools[fx.p], el = null, k;
      for (k = 0; k < pool.length; k++) if (pool[k].card === fx.c) { el = pool[k]; break; }
      if (!el) { var backs = pool.filter(function (x) { return x.card < 0; }); el = backs[Math.floor(backs.length / 2)] || newCard(false); face(el, fx.c); }
      pools[fx.p] = pool.filter(function (x) { return x !== el; });
      trickEls.push({ el: el, p: fx.p });
      el.classList.remove('is-play', 'is-dim', 'is-sel'); el.removeAttribute('tabindex');
      MG.sfx.place(); MG.vibrate(6);
      placeAll(true); render();
      wait = 360;
      if (fx.win >= 0) {
        setTimeout(function () { collect(fx.win, function () { render(); done(); }); }, 900);
        return;
      }
    }
    setTimeout(done, wait);
  }
  function collect(w, done) {
    var slot = slotOf(w), W = G.W, H = G.H;
    var to = [[W / 2, H + G.ch * 0.2], [-G.cw * 0.3, center().y], [W / 2, -G.ch * 0.4], [W + G.cw * 0.3, center().y]][slot];
    var els = trickEls; trickEls = [];
    MG.tone(520, 0.05, 'triangle', 0.025);
    els.forEach(function (t, i) {
      setPos(t.el, { x: to[0] + (i - 1.5) * 4, y: to[1], r: jitter(t.el.card, 4) * 30, s: 0.5, z: 400 + i }, true, i * 30);
      t.el.style.opacity = '0';
    });
    setTimeout(function () { els.forEach(function (t) { t.el.remove(); }); done(); }, 520);
  }
  // rebuild the table at once, after a reload or when joining a game in progress
  function rebuildView() { clearTable(); placeAll(false); trickEls = st ? st.trick.map(function (t) { var el = newCard(false); face(el, t.c); return { el: el, p: t.p }; }) : []; placeAll(false); render(); }

  /* ---------- running the game: the dealer of the game, and the computer players ---------- */
  function drive() {
    if (!st || busy || queue.length || fast) return;
    if (st.phase === 'done') { showResult(); return; }
    // the dummy's cards go face up after the opening lead
    if (st.game === 'bridge' && st.phase === 'play' && st.dummy >= 0 && !st.dummyShown && st.played.length >= 1) {
      var owner = online() ? (humans[st.dummy] >= 0 ? humans[st.dummy] : 0) : mySeat;
      if (owner === mySeat && st.hands[st.dummy] && !sentKey['dm' + st.n]) { sentKey['dm' + st.n] = 1; act({ a: 'dummy', n: st.n, cards: st.hands[st.dummy].slice() }); }
      return;
    }
    // Italian: after trump is called everyone gets the rest of the cards
    if (st.game === 'italian' && st.phase === 'more') {
      if (authority() && !sentKey['mo' + st.n]) {
        sentKey['mo' + st.n] = 1;
        var n = st.n, full = st.full;
        setTimeout(function () {
          if (!st || st.n !== n) return;
          if (online()) {
            if (!net.send({ a: 'more', n: n })) return;
            for (var r = 1; r < netSeats; r++) net.sendTo(r, { a: 'hand', n: n, p: POS_OF_SEAT[r], cards: full[POS_OF_SEAT[r]].slice(RULES.italian.first) });
          }
          enqueue({ a: 'more', n: n }, mySeat);
        }, 500);
      }
      return;
    }
    var p = st.turn;
    if (p < 0 || ctrlSeat(p) >= 0 || !authority()) return;
    var key = [st.n, st.phase, st.auction.length, st.played.length, p].join(':');
    if (botKey === key) return;
    botKey = key; clearTimeout(botTimer);
    var delay = st.phase === 'play' ? 520 + Math.random() * 420 : st.phase === 'trump' ? 1100 : 650 + Math.random() * 500;
    if (st.phase === 'play' && st.trick.length === 0 && st.played.length === 0) delay += 500;
    botTimer = setTimeout(function () {
      if (!st || botKey !== key || busy || queue.length) { botKey = ''; drive(); return; }
      var d;
      if (st.phase === 'bid' && st.game === 'bridge') d = { a: 'bid', n: st.n, p: p, b: botBid(st, p) };
      else if (st.phase === 'bid') d = { a: 'call', n: st.n, p: p, b: botCall(st, p) };
      else if (st.phase === 'trump') d = { a: 'trump', n: st.n, p: p, s: itTrumpChoice(st.hands[p]) };
      else if (st.phase === 'play') d = { a: 'play', n: st.n, p: p, c: botPlay(st, p) };
      if (!d) return;
      if (d.a === 'bid' && !legalCall(st, p, d.b)) d.b = 0;
      act(d);
    }, delay);
  }
  function startDeal(n, dealer, sc) {
    var full = dealHands();
    if (online()) {
      if (!net.send({ a: 'deal', n: n, g: game, dl: dealer, sc: sc }, 'd' + n)) return;
      net.sendTo(0, { a: 'all', n: n, hands: full });
      var first = game === 'italian' ? RULES.italian.first : 13;
      for (var r = 1; r < netSeats; r++) net.sendTo(r, { a: 'hand', n: n, p: POS_OF_SEAT[r], cards: full[POS_OF_SEAT[r]].slice(0, first) });
      enqueue({ a: 'deal', n: n, g: game, dl: dealer, sc: sc, full: full }, 0);
    } else enqueue({ a: 'deal', n: n, g: game, dl: dealer, sc: sc, full: full }, 0);
  }
  function freshScore() { return { tot: [0, 0], deals: 0, target: target }; }
  function nextDeal() {
    if (!st || st.phase !== 'done' || sentKey['nx' + st.n]) return;
    sentKey['nx' + st.n] = 1;
    var sc = st.scAfter || st.sc, over = sc.won >= 0;
    if (over) sc = freshScore();
    if (!online()) MG.store.set('score-' + game, sc);
    startDeal(st.n + 1, st.nextDealer, sc);
  }
  function newMatch() {
    clearTimeout(botTimer); botKey = ''; queue = []; busy = false;
    var sc = freshScore();
    MG.store.set('score-' + game, sc);
    st = null; clearTable();
    startDeal(0, Math.floor(Math.random() * 4), sc);
    MG.event('game_start', { mode: mode, game: game });
  }
  function resumeOffline() {
    var sc = MG.store.get('score-' + game, null);
    if (!sc || !sc.tot || sc.won >= 0) sc = freshScore();
    if (game === 'italian') sc.target = sc.target || target;
    st = null; clearTable();
    startDeal(0, Math.floor(Math.random() * 4), sc);
    MG.event('game_start', { mode: mode, game: game });
  }

  /* ---------- the panel in the middle: bidding box, trump choice ---------- */
  function render() {
    if (!st) { panel.hidden = true; status.textContent = online() && netOn ? 'Shuffling the cards…' : ''; status.hidden = !status.textContent; renderHud(); placeSeats(); return; }
    renderHud(); placeSeats(); markPlayable(); renderBubbles();
    var idle = !busy && !queue.length, t = '';
    panel.innerHTML = ''; panel.hidden = true; panel.className = 'ct-panel';
    if (st.phase === 'bid') {
      if (st.game === 'bridge') panel.append(auctionTable());
      if (idle && mineToPlay(st.turn)) { panel.append(st.game === 'bridge' ? bidBox() : callBox()); t = ''; }
      else t = thinking(st.turn);
      if (st.game === 'bridge' || idle && mineToPlay(st.turn)) panel.hidden = false;
    } else if (st.phase === 'trump') {
      if (idle && mineToPlay(st.turn)) { panel.append(trumpBox()); panel.hidden = false; }
      else t = nameOf(st.turn) + ' is choosing trump…';
    } else if (st.phase === 'play') {
      if (st.game === 'bridge' && st.dummy >= 0 && !st.dummyShown && st.played.length >= 1) t = 'Waiting for dummy…';
      else if (mineToPlay(st.turn)) t = st.turn === me ? 'Your turn' : 'Your turn: play from ' + nameOf(st.turn);
      else t = thinking(st.turn);
    } else if (st.phase === 'more') t = 'Dealing the rest of the cards…';
    if (!panel.hidden) panel.classList.add('is-on');
    status.textContent = t;
    status.hidden = !t;
  }
  function thinking(p) {
    if (online() && ctrlSeat(p) >= 0 && !(net && net.players.some(function (x) { return x.seat === ctrlSeat(p) && x.online; }))) return nameOf(p) + ' is offline…';
    return nameOf(ctrlPos(p)) + ' is thinking…';
  }
  function renderHud() {
    var sc = st ? (st.phase === 'done' && st.scAfter ? st.scAfter : st.sc) : MG.store.get('score-' + game, freshScore());
    var tot = sc && sc.tot || [0, 0], my = sideOf(me);
    scoreWe.textContent = String(tot[my]); scoreThey.textContent = String(tot[1 - my]);
    trickPill.hidden = !st || st.phase !== 'play' && st.phase !== 'done';
    if (st) { trickWe.textContent = String(st.tricks[my]); trickThey.textContent = String(st.tricks[1 - my]); }
    infoVal.innerHTML = '';
    if (!st) { infoLbl.textContent = game === 'bridge' ? 'Bridge' : 'Italian'; return; }
    if (st.game === 'bridge') {
      if (st.contract) { infoLbl.textContent = 'Contract'; infoVal.innerHTML = contractHtml(st.contract); }
      else {
        infoLbl.textContent = 'Vulnerable';
        var a = vulnerable(st, my), b = vulnerable(st, 1 - my);
        infoVal.textContent = a && b ? 'Both' : a ? 'We' : b ? 'They' : 'None';
      }
    } else {
      if (st.trump >= 0) { infoLbl.textContent = 'Trump'; infoVal.innerHTML = strainHtml(st.trump) + ' ' + st.high; }
      else { infoLbl.textContent = 'Target'; infoVal.textContent = String(st.sc.target || target); }
    }
  }
  function renderBubbles() {
    seatEls.forEach(function (el, slot) {
      var p = (me + slot) % 4, bub = el.querySelector('.ct-bubble'), last = null;
      if (st && st.phase === 'bid') for (var i = st.auction.length - 1; i >= 0; i--) if (st.auction[i].p === p) { last = st.auction[i].b; break; }
      bub.hidden = last === null;
      if (last !== null) { bub.innerHTML = ''; bub.className = 'ct-bubble' + (last === 0 ? ' is-pass' : ''); var tx = callText(last); if (/[♠-♦]/.test(tx)) bub.innerHTML = colorSuits(tx); else bub.textContent = tx; }
    });
  }
  function colorSuits(tx) { return tx.replace(/([♣♦♥♠])/g, function (m) { return '<span class="ct-s' + SUIT.indexOf(m) + '">' + m + '</span>'; }); }
  function toast(text) {
    if (!text) return;
    var tEl = h('div', { class: 'ct-toast' });
    if (/[♠-♦]/.test(text)) tEl.innerHTML = colorSuits(text.replace(/&/g, '&amp;').replace(/</g, '&lt;')); else tEl.textContent = text;
    table.append(tEl);
    setTimeout(function () { tEl.remove(); }, 1700);
  }
  function contractLine() { return st.contract ? 'Contract: ' + st.contract.level + (st.contract.strain === NT ? 'NT' : SUIT[st.contract.strain]) + (st.contract.dbl === 2 ? 'XX' : st.contract.dbl ? 'X' : '') : ''; }

  function auctionTable() {
    var cols = [1, 2, 3, 0].map(function (s) { return (me + s) % 4; }); // bidding order after me: left, partner, right, me
    var tbl = h('div', { class: 'ct-auction', role: 'table', 'aria-label': 'Bidding' });
    cols.forEach(function (p) { tbl.append(h('span', { class: 'ct-ah', role: 'columnheader', text: nameOf(p) })); });
    var start = cols.indexOf(st.dealer), cells = [];
    for (var i = 0; i < start; i++) cells.push(h('span', { class: 'ct-ac' }));
    st.auction.forEach(function (e) {
      var c = h('span', { class: 'ct-ac' + (e.b === 0 ? ' is-pass' : '') }), tx = callText(e.b);
      if (/[♠-♦]/.test(tx)) c.innerHTML = colorSuits(tx); else c.textContent = tx;
      cells.push(c);
    });
    if (st.phase === 'bid') cells.push(h('span', { class: 'ct-ac is-q', text: '?' }));
    var rows = Math.ceil(cells.length / 4), keep = rows > 4 ? cells.slice((rows - 4) * 4) : cells;
    keep.forEach(function (c) { tbl.append(c); });
    return tbl;
  }
  var pickLevel = 0;
  function bidBox() {
    var ai = auctionInfo(st), p = st.turn, minLv = ai.cur ? bidLevel(ai.cur + 1 > 35 ? 35 : ai.cur + 1) : 1;
    if (ai.cur && bidStrain(ai.cur) === NT) minLv = bidLevel(ai.cur) + 1;
    if (pickLevel < minLv || pickLevel > 7) pickLevel = Math.min(7, minLv);
    var box = h('div', { class: 'ct-bidbox' });
    var lv = h('div', { class: 'ct-levels', role: 'group', 'aria-label': 'Level' });
    for (var L = 1; L <= 7; L++) (function (L) {
      var can = L >= minLv && ai.cur < 35;
      var b = h('button', { type: 'button', class: 'ct-lv', text: String(L), 'aria-pressed': String(L === pickLevel), disabled: !can });
      b.addEventListener('click', function () { pickLevel = L; MG.sfx.tap(); render(); });
      lv.append(b);
    })(L);
    var sr = h('div', { class: 'ct-strains', role: 'group', 'aria-label': 'Suit' });
    for (var s = 0; s <= 4; s++) (function (s) {
      var b = bidNum(pickLevel, s), can = minLv <= 7 && legalCall(st, p, b);
      var btn = h('button', { type: 'button', class: 'ct-st ct-s' + s, disabled: !can, html: pickLevel + (s === NT ? 'NT' : SUIT[s]), 'aria-label': pickLevel + ' ' + (s === NT ? 'NT' : SUIT[s]) });
      btn.addEventListener('click', function () { bid(b); });
      sr.append(btn);
    })(s);
    var row = h('div', { class: 'ct-calls' });
    var pass = h('button', { type: 'button', class: 'ct-call is-pass', text: 'Pass' });
    pass.addEventListener('click', function () { bid(0); });
    row.append(pass);
    if (legalCall(st, p, -1)) { var x = h('button', { type: 'button', class: 'ct-call is-x', text: 'Double' }); x.addEventListener('click', function () { bid(-1); }); row.append(x); }
    if (legalCall(st, p, -2)) { var xx = h('button', { type: 'button', class: 'ct-call is-x', text: 'Redouble' }); xx.addEventListener('click', function () { bid(-2); }); row.append(xx); }
    box.append(lv, sr, row);
    if (p !== me) box.prepend(h('p', { class: 'ct-boxhead', text: nameOf(p) }));
    return box;
  }
  function bid(b) {
    if (!st || st.phase !== 'bid' || busy || queue.length || !mineToPlay(st.turn) || !legalCall(st, st.turn, b)) return;
    pickLevel = 0;
    act({ a: 'bid', n: st.n, p: st.turn, b: b });
  }
  function callBox() {
    var p = st.turn, min = Math.max(RULES.italian.minBid, st.high + 1);
    var box = h('div', { class: 'ct-bidbox ct-itbox' });
    box.append(h('p', { class: 'ct-boxhead', text: st.high ? 'Raise the bid or pass' : 'How many tricks will your side take?' }));
    if (st.high) box.append(h('p', { class: 'ct-boxsub' }, h('span', { text: 'Highest bid' }), h('b', { text: ' ' + st.high + ' ' }), h('span', { text: nameOf(st.caller) })));
    var row = h('div', { class: 'ct-levels ct-itcalls' });
    for (var b = 7; b <= 13; b++) (function (b) {
      var btn = h('button', { type: 'button', class: 'ct-lv', text: String(b), disabled: b < min });
      btn.addEventListener('click', function () { call(b); });
      row.append(btn);
    })(b);
    box.append(row);
    if (st.high) { var pass = h('button', { type: 'button', class: 'ct-call is-pass', text: 'Pass' }); pass.addEventListener('click', function () { call(0); }); box.append(h('div', { class: 'ct-calls' }, pass)); }
    else box.append(h('p', { class: 'ct-boxsub', text: 'You open the bidding: 7 or more.' }));
    return box;
  }
  function call(b) {
    if (!st || st.phase !== 'bid' || busy || queue.length || !mineToPlay(st.turn) || !legalItCall(st, st.turn, b)) return;
    act({ a: 'call', n: st.n, p: st.turn, b: b });
  }
  function trumpBox() {
    var box = h('div', { class: 'ct-bidbox ct-trumpbox' });
    box.append(h('p', { class: 'ct-boxhead', text: 'Pick trump from your first five cards' }));
    var row = h('div', { class: 'ct-trumps' });
    [3, 2, 1, 0].forEach(function (s) {
      var n = (st.hands[st.turn] || []).filter(function (c) { return suitOf(c) === s; }).length;
      var b = h('button', { type: 'button', class: 'ct-trump ct-s' + s, 'aria-label': SUIT[s] }, h('span', { text: SUIT[s] }), h('small', { text: '×' + n }));
      b.addEventListener('click', function () {
        if (!st || st.phase !== 'trump' || busy || queue.length || !mineToPlay(st.turn)) return;
        act({ a: 'trump', n: st.n, p: st.turn, s: s });
      });
      row.append(b);
    });
    box.append(row);
    return box;
  }

  /* ---------- cards in the middle of the screen: start, menu, result ---------- */
  function card(parts) { overlay.innerHTML = ''; overlay.append(h('div', { class: 'mg-card ct-card-dlg', role: 'dialog' }, parts)); overlay.hidden = false; }
  function gameSeg(onChange) {
    var seg = h('div', { class: 'mg-seg', role: 'group', 'aria-label': 'Game' });
    [['bridge', 'Bridge'], ['italian', 'Italian']].forEach(function (g) {
      var b = h('button', { type: 'button', 'aria-pressed': String(game === g[0]), text: g[1] });
      b.addEventListener('click', function () { if (game === g[0]) return; game = g[0]; MG.store.set('game', game); MG.sfx.tap(); onChange(); });
      seg.append(b);
    });
    return seg;
  }
  function targetSeg(onChange) {
    var seg = h('div', { class: 'mg-seg', role: 'group', 'aria-label': 'Points to win' });
    [50, 100].forEach(function (v) {
      var b = h('button', { type: 'button', 'aria-pressed': String(target === v), text: String(v) });
      b.addEventListener('click', function () { if (target === v) return; target = v; MG.store.set('target', v); MG.sfx.tap(); onChange(); });
      seg.append(b);
    });
    return seg;
  }
  function blurb() {
    return game === 'bridge' ? 'Contract bridge: bid for a contract with your partner, then take the tricks you promised.'
      : 'See five cards, bid 7 to 13 tricks, call trump, then play all 13 tricks with your partner.';
  }
  function showStart() {
    var play = h('button', { class: 'mg-btn', type: 'button', text: 'Play with the computer' });
    play.addEventListener('click', function () { MG.sfx.tap(); overlay.hidden = true; resumeOffline(); });
    var web = MG.onlineButton(showOnline);
    var parts = [h('div', { class: 'ct-logo', 'aria-hidden': 'true', html: '<span class="ct-s3">♠</span><span class="ct-s2">♥</span><span class="ct-s0">♣</span><span class="ct-s1">♦</span>' }),
      h('h2', { class: 'mg-title', text: game === 'bridge' ? 'Bridge' : 'Italian' }),
      h('div', { class: 'mg-field' }, h('span', { class: 'mg-label', text: 'Game' }), gameSeg(showStart)),
      h('p', { class: 'mg-sub', text: blurb() })];
    if (game === 'italian') parts.push(h('div', { class: 'mg-field' }, h('span', { class: 'mg-label', text: 'Points to win' }), targetSeg(showStart)));
    parts.push(play, web);
    card(parts);
    MG.focusSafe(play, 300);
  }
  function showMenu() {
    if (!overlay.hidden && overlay.querySelector('.ct-menu')) { overlay.hidden = true; return; }
    var close = h('button', { class: 'mg-btn is-small', type: 'button', text: 'Back to the game' });
    close.addEventListener('click', function () { overlay.hidden = true; MG.sfx.tap(); if (st && st.phase === 'done') showResult(); });
    var parts = [h('h2', { class: 'mg-title ct-menu', text: 'Menu' })];
    if (!online()) {
      var restart = h('button', { class: 'mg-btn is-small is-secondary', type: 'button', text: 'New game' });
      restart.addEventListener('click', function () { MG.sfx.tap(); overlay.hidden = true; newMatch(); });
      parts.push(h('div', { class: 'mg-field' }, h('span', { class: 'mg-label', text: 'Game' }), gameSeg(function () { overlay.hidden = true; newMatch(); })));
      if (game === 'italian') parts.push(h('div', { class: 'mg-field' }, h('span', { class: 'mg-label', text: 'Points to win' }), targetSeg(function () { overlay.hidden = true; newMatch(); })));
      parts.push(h('div', { class: 'mg-row' }, restart, MG.onlineButton(showOnline)));
    } else {
      var leave = h('button', { class: 'mg-linkbtn', type: 'button', text: 'Leave the online game' });
      leave.addEventListener('click', function () { if (net) net.leave(); offline(); showStart(); });
      parts.push(h('p', { class: 'mg-sub', text: 'Send the invite link again if someone lost it:' }), h('input', { class: 'mg-net-link', type: 'text', readonly: true, value: net ? net.link : '', 'aria-label': 'Invite link' }), leave);
    }
    parts.push(howTo(), close);
    card(parts);
    MG.focusSafe(close, 300);
  }
  function howTo() {
    var d = h('details', { class: 'ct-how' }, h('summary', { text: 'How to play' }));
    var lines = game === 'bridge' ? [
      'You and Partner play against Left and Right. Everyone gets 13 cards.',
      'Bidding: each bid names how many tricks over six your side will take and the trump suit (or NT, no trump). The last bid becomes the contract.',
      'Play: follow the suit that was led if you can. The highest card wins, unless someone plays a trump.',
      'Dummy: the declarer’s partner lays their cards face up and the declarer plays them.',
      'Make the contract to score; fall short and the other side scores.'
    ] : [
      'You and Partner play against Left and Right. Play goes round to the right.',
      'Everyone sees five cards and bids how many of the 13 tricks their side will take: 7 to 13.',
      'The highest bidder calls trump, everyone gets eight more cards, and all 13 tricks are played.',
      'Make your bid and you score that many points; miss it and you lose them. The other side loses 5 if it takes fewer than 5 tricks.',
      'The first side to reach the target wins the game.'
    ];
    lines.forEach(function (t) { d.append(h('p', { text: t })); });
    return d;
  }
  function showResult() {
    if (!st || st.phase !== 'done' || !overlay.hidden) return;
    var r = st.result, my = sideOf(me), sc = st.scAfter || st.sc, title, good = false, rows = [];
    if (st.game === 'bridge') {
      if (r.passed) title = 'Everyone passed';
      else {
        var ours = sideOf(st.contract.by) === my, made = r.made;
        title = ours ? (made ? 'Contract made!' : 'Contract went down') : (made ? 'They made their contract' : 'You beat their contract!');
        good = ours === made;
        rows.push(['Contract', contractHtml(st.contract), true], ['Declarer', nameOf(st.contract.by)], ['Tricks', String(st.tricks[sideOf(st.contract.by)])],
          ['This deal', (r.side === my ? '+' : '−') + r.pts]);
      }
    } else {
      var oursIt = sideOf(st.caller) === my;
      title = oursIt ? (r.made ? 'Bid made!' : 'Bid missed') : (r.made ? 'They made their bid' : 'You stopped their bid!');
      good = oursIt === r.made;
      rows.push(['Bid', st.high + ' ' + SUIT[st.trump]], ['Bidder', nameOf(st.caller)], ['Tricks', String(st.tricks[sideOf(st.caller)])],
        ['We', (r.delta[my] > 0 ? '+' : r.delta[my] < 0 ? '−' : '') + Math.abs(r.delta[my])], ['They', (r.delta[1 - my] > 0 ? '+' : r.delta[1 - my] < 0 ? '−' : '') + Math.abs(r.delta[1 - my])]);
      if (r.defSet) rows.push(['Under 5 tricks', '−5']);
      if (r.matchWon >= 0) { title = r.matchWon === my ? 'You win the game!' : 'They win the game'; good = r.matchWon === my; }
    }
    var dl = h('dl', { class: 'ct-res' });
    rows.forEach(function (x) { var dd = h('dd'); if (x[2]) dd.innerHTML = x[1]; else dd.textContent = x[1]; dl.append(h('dt', { text: x[0] }), dd); });
    var tot = sc.tot || [0, 0];
    var totals = h('div', { class: 'ct-tot' }, h('span', {}, h('small', { text: 'We' }), h('b', { text: String(tot[my]) })), h('span', {}, h('small', { text: 'They' }), h('b', { text: String(tot[1 - my]) })));
    var over = sc.won >= 0;
    var next = h('button', { class: 'mg-btn', type: 'button', text: over ? 'New game' : st.game === 'bridge' ? 'Next deal' : 'Next hand' });
    next.addEventListener('click', function () {
      MG.sfx.tap();
      if (online() && !authority()) { if (net.send({ a: 'next', n: st.n })) { waitNext = true; next.disabled = true; next.textContent = 'Dealing…'; } return; }
      overlay.hidden = true; MG.adBreak('next', 'ct-next', nextDeal);
    });
    card([h('div', { class: 'ct-logo is-small', 'aria-hidden': 'true', text: good ? '🎉' : '🃏' }), h('h2', { class: 'mg-title', text: title }), rows.length ? dl : null,
      totals, st.game === 'italian' ? h('p', { class: 'mg-hint', text: 'Points to win: ' + (sc.target || target) }) : null, next]);
    if (good) { MG.sfx.win(); if (r.matchWon >= 0 || st.game === 'bridge' && !r.passed) MG.confetti(over ? 140 : 60); } else MG.sfx.lose();
    MG.event('game_over', { mode: mode, game: st.game, result: good ? 'win' : 'lose' });
    if (!online()) MG.store.set('score-' + st.game, sc);
    MG.focusSafe(next, 400);
  }

  /* ---------- online: friends at the same table, each on their own device, with voice chat ---------- */
  function showOnline() {
    if (net) return;
    var count = Math.min(4, Math.max(2, MG.store.get('netSeats', 2) | 0));
    var seg = h('div', { class: 'mg-seg', role: 'group', 'aria-label': 'People' });
    [[2, '2 players'], [3, '3 players'], [4, '4 players']].forEach(function (m) {
      var b = h('button', { type: 'button', 'aria-pressed': String(count === m[0]), text: m[1] });
      b.addEventListener('click', function () { count = m[0]; seg.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); MG.sfx.tap(); });
      seg.append(b);
    });
    var go = h('button', { class: 'mg-btn', type: 'button', text: 'Make the invite link' });
    go.addEventListener('click', function () { MG.store.set('netSeats', count); goOnline(count); });
    var back = h('button', { class: 'mg-linkbtn', type: 'button', text: 'Back' });
    back.addEventListener('click', function () { if (st) { overlay.hidden = true; if (st.phase === 'done') showResult(); } else showStart(); });
    var parts = [h('div', { class: 'ct-logo is-small', 'aria-hidden': 'true', text: '🔗' }), h('h2', { class: 'mg-title', text: 'Play online' }),
      h('div', { class: 'mg-field' }, h('span', { class: 'mg-label', text: 'Game' }), gameSeg(showOnline))];
    if (game === 'italian') parts.push(h('div', { class: 'mg-field' }, h('span', { class: 'mg-label', text: 'Points to win' }), targetSeg(showOnline)));
    parts.push(h('div', { class: 'mg-field' }, h('span', { class: 'mg-label', text: 'People' }), seg),
      h('p', { class: 'mg-sub', text: 'Each person plays on their own phone or computer, and you can talk with voice chat. The computer takes the empty seats. The first two people play as partners.' }),
      go, back);
    card(parts);
    MG.focusSafe(go, 300);
  }
  function goOnline(seats) {
    if (net) return;
    clearTimeout(botTimer); botKey = ''; queue = []; busy = false;
    overlay.hidden = true; mode = 'online'; netOn = false; netSeats = seats || 2; mySeat = 0; me = 0; st = null; clearTable(); render();
    net = MG.online({
      root: root, seats: netSeats, what: game === 'bridge' ? 'Bridge' : 'Italian',
      onStart: function (info) {
        netOn = true; mySeat = info.seat; netSeats = info.seats;
        humans = [-1, -1, -1, -1];
        for (var r = 0; r < netSeats; r++) humans[POS_OF_SEAT[r]] = r;
        me = POS_OF_SEAT[mySeat];
        replay(info.log || []);
        if (!st && mySeat === 0) { startDeal(0, Math.floor(Math.random() * 4), freshScore()); MG.event('game_start', { mode: 'online', game: game, seats: netSeats }); }
      },
      onMsg: function (d, from) { if (online()) enqueue(d, from); },
      onPresence: function () { render(); },
      onLeave: function () { offline(); showStart(); },
      onRestart: function () { var n = netSeats; offline(); goOnline(n); }
    });
    if (MG.voice) { talk = MG.voice(net, { root: root }); hud.insertBefore(talk.el, soundBtn); }
  }
  function replay(log) { // the moves of this deal so far, from the room, at once
    fast = true; st = null; queue = []; busy = false;
    log.forEach(function (e) { if (e && e.d) enqueue(e.d, e.from); });
    fast = false;
    sentKey = {}; botKey = '';
    if (st && st.game === 'bridge' && st.dummyShown) sentKey['dm' + st.n] = 1;
    if (st && st.phase !== 'more') sentKey['mo' + st.n] = 1;
    rebuildView(); drive();
  }
  function offline() {
    if (talk) { try { talk.leave(); } catch (e) { /* gone */ } talk.el.remove(); talk = null; }
    net = null; netOn = false; mode = 'cpu'; mySeat = 0; me = 0; humans = [0, -1, -1, -1];
    clearTimeout(botTimer); botKey = ''; queue = []; busy = false; st = null; clearTable(); render();
  }

  /* ---------- start ---------- */
  window.addEventListener('resize', function () { if (!st) return; layer.classList.add('no-anim'); placeAll(false); void layer.offsetWidth; layer.classList.remove('no-anim'); });
  if (window.ResizeObserver) new ResizeObserver(function () { if (st && !busy) placeAll(false); }).observe(table);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !overlay.hidden && st && st.phase !== 'done') overlay.hidden = true; });
  MG.onPause(function () { /* nothing runs on a clock but the computer players, and they wait for the screen */ });
  renderSound(); measure(); render();
  if (MG.online.code) goOnline(2); // opened from a friend's invite link
  else showStart();
  MG.ready();
})();
