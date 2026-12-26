#!/usr/bin/env node
/* Renders the link preview of an online game in every language:
 *   public/<slug>/online-<code>.jpg   1200x630, about playing with friends
 * Messenger, WhatsApp, Facebook and the like show it for invite links (see joinPage in worker.js) and
 * for the game's own page. The words come from "online" in games/<slug>/meta.json and
 * i18n/<code>/games/<slug>.json; run this again after changing them.
 *   npm i --no-save @fontsource/poppins @fontsource/noto-sans @fontsource/baloo-da-2 @fontsource/baloo-2 \
 *     @fontsource/noto-sans-arabic @fontsource/noto-sans-jp @fontsource/noto-sans-kr @fontsource/noto-sans-sc \
 *     @fontsource/noto-sans-tc @fontsource/noto-sans-thai
 *   node tools/online-cards.mjs [code ...]
 * FONT_DIR points at another node_modules folder that holds the fonts. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { covers } from './covers.mjs';
import { languages, english } from '../src/languages.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const FONTS = path.resolve(process.env.FONT_DIR || path.join(ROOT, 'node_modules'), '@fontsource');
const req = createRequire(import.meta.url);
const { chromium } = (() => { for (const c of ['playwright', '/opt/npm-tools/node_modules/playwright']) { try { return req(c); } catch { /* next */ } } throw new Error('Missing dependency: playwright'); })();
const rj = p => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

// Poppins has Latin letters only; each other script gets a rounded, friendly face of its own.
const FACE = { bn: 'Baloo Da 2', hi: 'Baloo 2', ar: 'Noto Sans Arabic', ur: 'Noto Sans Arabic', fa: 'Noto Sans Arabic', ja: 'Noto Sans JP', ko: 'Noto Sans KR', zh: 'Noto Sans SC', 'zh-tw': 'Noto Sans TC', th: 'Noto Sans Thai', ru: 'Noto Sans', uk: 'Noto Sans', el: 'Noto Sans', vi: 'Noto Sans' };
const fontCss = face => [500, 700, 800].map(w => path.join(FONTS, face.toLowerCase().replace(/ /g, '-'), `${w}.css`))
  .filter(f => fs.existsSync(f)).map(f => `<link rel="stylesheet" href="${pathToFileURL(f)}">`).join('');

const LOGO = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="44" height="44"><rect width="32" height="32" rx="9" fill="#E8481C"/><rect x="6.5" y="6.5" width="8.5" height="8.5" rx="2.6" fill="#fff"/><rect x="17" y="6.5" width="8.5" height="8.5" rx="2.6" fill="#fff" fill-opacity=".6"/><rect x="6.5" y="17" width="8.5" height="8.5" rx="2.6" fill="#fff" fill-opacity=".6"/><path d="M18.4 18.2v6.6a.9.9 0 0 0 1.35.78l5.5-3.3a.9.9 0 0 0 0-1.56l-5.5-3.3a.9.9 0 0 0-1.35.78Z" fill="#FFC22E"/></svg>';
const MIC = '<svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="#2A1E12" stroke-width="2.4" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3" fill="#2A1E12"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/></svg>';
// a player: a round face in the token's colour
const face = (c, d, mouth) => `<svg viewBox="0 0 100 100" width="118" height="118"><circle cx="50" cy="50" r="48" fill="#fff"/><circle cx="50" cy="50" r="41" fill="${c}"/><path d="M50 91a41 41 0 0 0 41-41c0-4-.6-8-1.700-11.500C84 62 68 76 46 76c-11 0-21-3-29-8.500A41 41 0 0 0 50 91Z" fill="${d}" opacity=".45"/><ellipse cx="37" cy="44" rx="5" ry="7" fill="#2A1E12"/><ellipse cx="63" cy="44" rx="5" ry="7" fill="#2A1E12"/>${mouth}</svg>`;
const SMILE = '<path d="M35 60q15 15 30 0" fill="none" stroke="#2A1E12" stroke-width="5" stroke-linecap="round"/>';
const LAUGH = '<path d="M33 57h34a17 17 0 0 1-34 0Z" fill="#2A1E12"/><path d="M41 69a11 8 0 0 1 18 0 17 17 0 0 1-18 0Z" fill="#fff" opacity=".85"/>';

function card(L, g, board) {
  const o = g.online, f = FACE[L.code] || 'Poppins', rtl = L.dir === 'rtl';
  return `<!doctype html><html lang="${L.hreflang}" dir="${L.dir || 'ltr'}"><head><meta charset="utf-8">${fontCss('Poppins')}${f === 'Poppins' ? '' : fontCss(f)}<style>
*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;overflow:hidden;position:relative;color:#fff;
  font-family:${f === 'Poppins' ? '' : `"${f}",`}Poppins,sans-serif;background:radial-gradient(90% 120% at ${rtl ? 22 : 78}% 45%,#B5321F,#6E1A14 62%,#4E100D)}
.panel{position:absolute;inset-block:0;inset-inline-start:0;width:610px;padding:46px 0 46px;padding-inline-start:56px;display:flex;flex-direction:column}
.brand{display:flex;align-items:center;gap:13px;font:700 25px Poppins,sans-serif;direction:ltr;align-self:flex-start}
.mid{margin-block:auto;display:grid;gap:18px}
h1{margin:0;font-weight:800;line-height:${/^(Poppins|Noto Sans)$/.test(f) ? 1.08 : 1.2};letter-spacing:${f === 'Poppins' ? '-.02em' : 0};text-wrap:balance;word-break:${L.code === 'ja' ? 'auto-phrase' : L.code === 'ko' ? 'keep-all' : 'normal'}}
p{margin:0;font-size:25px;font-weight:500;line-height:1.4;color:rgba(255,255,255,.9);max-width:520px}
.pills{display:flex;flex-wrap:wrap;gap:10px}
.pills span{background:#FFC22E;color:#2b1d00;font-weight:700;font-size:22px;line-height:1.3;padding:9px 19px;border-radius:999px;white-space:nowrap}
.scene{position:absolute;top:0;${rtl ? 'left' : 'right'}:0;width:590px;height:630px}
.board{position:absolute;left:104px;top:124px;width:382px;height:382px;border-radius:24px;border:9px solid #fff;transform:rotate(-7deg);
  background:url(${board}) center/100%;box-shadow:0 34px 60px -18px rgba(0,0,0,.6)}
.pl{position:absolute;filter:drop-shadow(0 10px 12px rgba(0,0,0,.35))}
.say{position:absolute;background:#fff;border-radius:22px;padding:11px 15px;display:flex;filter:drop-shadow(0 8px 10px rgba(0,0,0,.3))}
.dice{position:absolute;left:252px;top:474px;width:94px;height:94px;border-radius:22px;background:linear-gradient(160deg,#fff,#ECE6DC);transform:rotate(13deg);box-shadow:inset 0 -6px 0 rgba(0,0,0,.12),0 16px 24px -8px rgba(0,0,0,.55);display:grid;grid-template-columns:repeat(2,1fr);place-items:center;padding:13px 15px}
.dice i{width:17px;height:17px;border-radius:50%;background:#1E2433}
</style></head><body>
<div class="scene" dir="ltr"><div class="board"></div>
<div class="pl" style="left:38px;top:58px">${face('#EF5A4D', '#A8261B', LAUGH)}</div><div class="pl" style="left:428px;top:42px">${face('#2BBB68', '#13733A', SMILE)}</div>
<div class="pl" style="left:440px;top:446px">${face('#FFC83A', '#B9820A', LAUGH)}</div><div class="pl" style="left:48px;top:458px">${face('#4A8DF5', '#1B4FA8', SMILE)}</div>
<div class="say" style="left:160px;top:36px">${MIC}</div><div class="say" style="left:376px;top:538px">${MIC}</div>
<div class="dice"><i></i><i></i><i></i><i></i><i></i><i></i></div></div>
<div class="panel"><div class="brand">${LOGO}MiniGames.website</div>
<div class="mid"><h1>${esc(o.cta.replace(g.title, g.title.replace(/ /g, '\u00a0')))}</h1><p>${esc(o.inviteText)}</p></div>
<div class="pills">${o.sub.split(' · ').map(x => `<span>${esc(x)}</span>`).join('')}</div></div>
<script>addEventListener('load',function(){document.fonts.ready.then(function(){ // the biggest title that fits in three lines
  var h=document.querySelector('h1'),p=document.querySelector('.panel'),m=document.querySelector('.mid'),s=74;
  do{h.style.fontSize=s+'px';s-=2}while(s>40&&(h.scrollWidth>h.clientWidth||m.offsetHeight>330||h.offsetHeight/parseFloat(getComputedStyle(h).lineHeight)>3.1));
  document.fonts.ready.then(function(){document.documentElement.dataset.ready='1'})})})</script></body></html>`;
}

const only = process.argv.slice(2);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cards-'));
const browser = await chromium.launch();
const pg = await browser.newPage({ viewport: { width: 1200, height: 630 } });
for (const slug of fs.readdirSync(path.join(ROOT, 'games'))) {
  const en = rj(`games/${slug}/meta.json`);
  if (!en.online) continue;
  // the board as the game itself draws it
  const cover = covers[slug]();
  await pg.setViewportSize({ width: 1600, height: 1200 });
  await pg.setContent(cover.html, { waitUntil: 'load' });
  await pg.waitForSelector('html[data-ready="1"]');
  await pg.waitForTimeout(150);
  const board = 'data:image/png;base64,' + (await pg.locator('.ld-board').screenshot()).toString('base64');
  await pg.setViewportSize({ width: 1200, height: 630 });
  for (const L of [english, ...languages]) {
    if (only.length && !only.includes(L.code)) continue;
    const file = `i18n/${L.code}/games/${slug}.json`;
    if (L.code !== 'en' && !fs.existsSync(path.join(ROOT, file))) continue;
    const g = L.code === 'en' ? en : rj(file);
    if (!g.online) { console.log(`${L.code}: no "online" texts yet`); continue; }
    const need = FACE[L.code] || 'Poppins';
    if (!fontCss(need)) throw new Error(`font "${need}" not found in ${FONTS} (see the top of this file)`);
    const html = path.join(tmp, L.code + '.html');
    fs.writeFileSync(html, card(L, g, board));
    await pg.goto(pathToFileURL(html).href, { waitUntil: 'load' });
    await pg.waitForSelector('html[data-ready="1"]');
    const out = path.join(ROOT, 'public', slug, `online-${L.code}.jpg`);
    await pg.screenshot({ path: out, type: 'jpeg', quality: 84 });
    console.log(`${slug}/online-${L.code}.jpg ${(fs.statSync(out).size / 1024).toFixed(0)} KB`);
  }
}
await browser.close();
fs.rmSync(tmp, { recursive: true, force: true });
