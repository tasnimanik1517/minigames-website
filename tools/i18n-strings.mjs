#!/usr/bin/env node
/* Collects the English text the games show (buttons, titles, messages) from sdk/mg.js and the engines
 * of the translated games into i18n/_source/ingame.json. Translators turn that into
 * i18n/<code>/ingame.json; the game frame then swaps each English text for its translation (see
 * the l10n script in build.mjs). A text built from pieces ("Best: " + best) is listed as
 * "Best: {x}", where {x} stands for the part that changes.
 *   node tools/i18n-strings.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { englishOnlyGames } from '../src/languages.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const games = fs.readdirSync(path.join(ROOT, 'games')).filter(d => !englishOnlyGames.includes(d))
  .map(d => JSON.parse(fs.readFileSync(path.join(ROOT, 'games', d, 'meta.json'), 'utf8')));
const files = ['sdk/mg.js', ...[...new Set(games.map(g => g.engine))].map(e => `engines/${e}/${e}.js`)];

const out = {};
const CODEY = /^[a-z0-9]+([-_.][a-z0-9]+)*$|^[#.\[]|=>|\(\)|^(mg|ttt|c4|ludo)-|[{}<>;=]|^https?:|^\w+\(|\.(js|css|png|webp|svg|json)$|^(Arrow|Key|Digit)\w+$|^(Space|Enter|Escape|Backspace|Tab)$|^[A-Z]{2,}$|^[a-z]+[A-Z]\w*$|^\d|^rgba?\(|^#[0-9a-f]+$/;
// Short all-capital labels that the games show as text (buttons, badges); other capitals are code.
const CAPS = /^(SHOOT|NEXT|DUCK|JUMP|FIRE|CPU|VS|PERFECT!|JACKPOT!|BOOM!|PINBALL|LEVEL \{x\}|WAVE \{x\}|SPEED|⚠ DANGER LINE)$/;
// Not shown to players: media queries, CSS class lists, selectors, fonts, "use strict".
const NOTTEXT = /^\(.*:.*\)$|^use strict$|^[a-z0-9]+(-[a-z0-9{}]+)+( [a-z0-9{}-]+)*$|^[a-z]+ [a-z0-9]*\{x\}$|^[a-z]+(, [a-z]+)+$|px sans-serif$|^(Arrow|Slash)$/;
function keep(s) {
  const t = s.trim();
  if (NOTTEXT.test(t)) return false;
  if (CAPS.test(t) || /^\d+(?:–\d+)? \p{L}{2}/u.test(t) && !/[{}<>;=]/.test(t)) return true;
  if (t.length < 2 || !/\p{L}{2}/u.test(t)) return false;
  if (CODEY.test(t)) return false;
  if (!/\s/.test(t) && !/^[A-Z][a-z’']+[!?.]?$/.test(t) && !/^[A-Z][a-z]+([A-Z][a-z]+)?$/.test(t)) return false;
  return true;
}
for (const f of files) {
  const src = fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  const put = s => (out[s] = out[s] || new Set()).add(f.split('/')[1].replace('.js', ''));
  const add = s => { s = s.replace(/\s+/g, ' ').trim(); if (keep(s) || keep(s.replace(/\{x\}/g, '')) || /\{x\}/.test(s) && keep(s.replace(/\{x\}/g, '0'))) put(s); };
  // a run of text between html tags ("or", "pause" around <kbd> keys) is shown even when it is one small word
  const addRun = s => { const t = s.replace(/\s+/g, ' ').trim(); if (/^\p{Ll}{2,}[.!]?$/u.test(t) && !/^(px|em|rem|ms|vh|vw|auto|none|true|false|null)$/.test(t)) put(t); else add(s); };
  // A text and the pieces joined to it with +:  'Best: ' + n + ' moves'  ->  "Best: {x} moves".
  // Each expression (a name, a call, a bracket without quotes) becomes {x}.
  const LIT = String.raw`'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"`;
  const EXPR = String.raw`(?:\((?:[^()'"\n]|\([^()'"\n]*\))*\)|[\w.\[\]])+`;
  const re = new RegExp(`(?:(${EXPR})\\s*\\+\\s*)?(${LIT})((?:\\s*\\+\\s*(?:${LIT}|${EXPR}))*)`, 'g');
  const piece = new RegExp(`\\s*\\+\\s*(?:(${LIT})|(${EXPR}))`, 'y');
  const unq = l => l.slice(1, -1).replace(/\\(['"\\])/g, '$1').replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/\\n/g, ' ');
  let m;
  while ((m = re.exec(src))) {
    // joined to something more (a bracket with quotes inside, a ternary) before or after: that part is {x} too
    const before = !m[1] && /[\w)\]]\s*\+\s*$/.test(src.slice(Math.max(0, m.index - 40), m.index));
    const after = /^\s*\+/.test(src.slice(re.lastIndex, re.lastIndex + 10));
    let s = (m[1] || before ? '{x}' : '') + unq(m[2]);
    piece.lastIndex = 0; let q;
    while ((q = piece.exec(m[3]))) s += q[1] ? unq(q[1]) : '{x}';
    if (after) s += '{x}';
    s = s.replace(/(\{x\})+/g, '{x}');
    if (/<[a-z]/i.test(s)) { s.replace(/<[^>]+>/g, '\u0000').split('\u0000').forEach(addRun); continue; } // html: keep its text runs
    add(s);
  }
  // template literals: `Level ${n}` -> "Level {x}"
  const tl = /`((?:\\.|[^`\\])*)`/g;
  while ((m = tl.exec(src))) {
    const s = m[1].replace(/\$\{[^}]*\}/g, '{x}');
    if (/<[a-z]/i.test(s)) { s.replace(/<[^>]+>/g, '\u0000').split('\u0000').forEach(addRun); continue; }
    add(s);
  }
}
const sorted = Object.fromEntries(Object.keys(out).sort().map(k => [k, [...out[k]].join(' ')]));
fs.mkdirSync(path.join(ROOT, 'i18n/_source'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'i18n/_source/ingame.json'), JSON.stringify(sorted, null, 1) + '\n');
console.log(Object.keys(sorted).length + ' texts from ' + files.length + ' files -> i18n/_source/ingame.json');
