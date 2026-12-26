#!/usr/bin/env node
/* MiniGames.website static build. Zero runtime dependencies; uses esbuild for minification when available.
 *   node build.mjs            -> dist/          (deploy this folder)
 *   node build.mjs --preview  -> dist-preview/  (relative links, opens without a server) */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { site, categories, categoryBySlug, staticPages } from './src/site.mjs';
import { env, esc, lpath, t } from './src/lib.mjs';
import { languages, english, englishOnlyGames } from './src/languages.mjs';
import * as T from './src/templates.mjs';

const PREVIEW = process.argv.includes('--preview');
env.preview = PREVIEW;
const ROOT = path.dirname(new URL(import.meta.url).pathname);
const OUT = path.join(ROOT, PREVIEW ? 'dist-preview' : 'dist');
const rd = p => fs.readFileSync(path.join(ROOT, p), 'utf8');

/* ---------- minifiers ---------- */
let esbuild = null;
const req = createRequire(import.meta.url);
for (const cand of ['esbuild', '/opt/npm-tools/node_modules/esbuild']) { try { esbuild = req(cand); break; } catch { /* try next */ } }
const minCss = css => esbuild
  ? esbuild.transformSync(css, { loader: 'css', minify: true, target: ['chrome100', 'safari15', 'firefox100'] }).code.trim()
  : css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').replace(/\s*([{};,>])\s*/g, '$1').replace(/;}/g, '}').trim();
const minJs = js => esbuild ? esbuild.transformSync(js, { loader: 'js', minify: true, target: 'es2017' }).code.trim() : js;
const hash = s => crypto.createHash('sha256').update(s).digest('hex').slice(0, 10);

/* ---------- output helpers ---------- */
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
function write(rel, content) {
  const file = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
}
function page(urlPath, render) {
  env.current = urlPath;
  const html = render();
  write(urlPath.endsWith('/') ? urlPath + 'index.html' : urlPath, html);
}
function copyDir(src, dst) {
  if (!fs.existsSync(src)) return;
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, e.name), d = path.join(dst, e.name);
    if (e.isDirectory()) { fs.mkdirSync(d, { recursive: true }); copyDir(s, d); }
    else fs.copyFileSync(s, d);
  }
}

/* ---------- load + validate games ---------- */
// Release schedule: a game goes live on its "added" date, Bangladesh time. A daily GitHub Action
// (.github/workflows/daily-release.yml) pushes an empty commit on release days so Cloudflare rebuilds.
// `--all` (or MG_ALL=1, or a preview build) includes scheduled games too, for local testing.
// Cloudflare branch builds (preview links on workers.dev, sent with noindex) show everything too.
const BRANCH_BUILD = !!process.env.WORKERS_CI_BRANCH && process.env.WORKERS_CI_BRANCH !== 'main';
const ALL = PREVIEW || BRANCH_BUILD || process.argv.includes('--all') || process.env.MG_ALL === '1';
const TODAY = process.env.MG_TODAY || new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const errors = [];
const allGames = fs.readdirSync(path.join(ROOT, 'games'))
  .filter(d => fs.existsSync(path.join(ROOT, 'games', d, 'meta.json')))
  .map(d => {
    const g = JSON.parse(rd(`games/${d}/meta.json`));
    const need = ['slug', 'title', 'seoTitle', 'description', 'tagline', 'lede', 'sections', 'categories', 'engine', 'aspect', 'players', 'time', 'controls', 'added', 'updated', 'popularity', 'color'];
    for (const k of need) if (g[k] === undefined) errors.push(`${d}: missing "${k}"`);
    if (g.slug !== d) errors.push(`${d}: slug "${g.slug}" must match folder name`);
    for (const c of g.categories || []) if (!categoryBySlug[c]) errors.push(`${d}: unknown category "${c}"`);
    if ((g.description || '').length > 165) errors.push(`${d}: description is ${g.description.length} chars (keep under 165)`);
    if (!fs.existsSync(path.join(ROOT, 'engines', g.engine))) errors.push(`${d}: engine "${g.engine}" not found`);
    for (const img of ['thumb-400.webp', 'thumb-400.avif', 'thumb-800.webp', 'thumb-800.avif', 'og.jpg', 'pin.jpg', 'icon-96.webp']) {
      if (!fs.existsSync(path.join(ROOT, 'public', d, img))) errors.push(`${d}: missing image public/${d}/${img} (run: node tools/make-images.mjs)`);
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(g.added || '')) errors.push(`${d}: "added" must be a YYYY-MM-DD date`);
    return g;
  });
if (errors.length) { console.error('Build failed:\n  ' + errors.join('\n  ')); process.exit(1); }
const games = allGames.filter(g => ALL || g.added <= TODAY);
const scheduled = allGames.filter(g => !games.includes(g)).sort((a, b) => a.added < b.added ? -1 : 1);

/* ---------- languages ----------
 * English is built from games/<slug>/meta.json. Every other language is built from i18n/<code>/:
 * ui.json (site text), ingame.json (text inside the games) and games/<slug>.json (the game pages).
 * A language goes live on its release date, and only once it has its ui.json and at least
 * MIN_GAMES translated games, so a half-finished language never goes out. */
const MIN_GAMES = 10;
const readJson = p => JSON.parse(rd(p));
const uiEn = readJson('i18n/en/ui.json');
env.uiEn = uiEn;
const TR_NEED = ['title', 'seoTitle', 'description', 'tagline', 'lede', 'sections', 'controls'];
const LINK = /\[\[(cat:)?([a-z0-9-]+)(?:\|[^\]]+)?\]\]/g;
function loadLanguage(L) {
  const dir = path.join(ROOT, 'i18n', L.code);
  if (!fs.existsSync(path.join(dir, 'ui.json'))) return null;
  const ui = readJson(`i18n/${L.code}/ui.json`);
  for (const k of Object.keys(uiEn)) if (!k.startsWith('_') && ui[k] === undefined) errors.push(`${L.code}/ui.json: missing "${k}"`);
  const tr = {};
  const gdir = path.join(dir, 'games');
  for (const f of fs.existsSync(gdir) ? fs.readdirSync(gdir).filter(f => f.endsWith('.json')) : []) {
    const slug = f.replace(/\.json$/, '');
    const en = allGames.find(g => g.slug === slug);
    const where = `${L.code}/games/${f}`;
    if (!en) { errors.push(`${where}: no English game "${slug}"`); continue; }
    if (englishOnlyGames.includes(slug)) { errors.push(`${where}: ${slug} stays English-only`); continue; }
    let x;
    try { x = readJson(`i18n/${L.code}/games/${f}`); } catch (e) { errors.push(`${where}: ${e.message}`); continue; }
    for (const k of TR_NEED) if (!x[k] || (Array.isArray(x[k]) && !x[k].length)) errors.push(`${where}: missing "${k}"`);
    if (Array.isArray(x.controls) && x.controls.length !== en.controls.length) errors.push(`${where}: ${x.controls.length} controls, English has ${en.controls.length}`);
    if ([...(x.description || '')].length > 170) errors.push(`${where}: description is ${[...x.description].length} characters (keep under 165)`);
    for (const m of JSON.stringify(x).matchAll(LINK)) {
      if (m[1] ? !categoryBySlug[m[2]] : !allGames.some(g => g.slug === m[2])) errors.push(`${where}: link to unknown ${m[1] ? 'category' : 'game'} "${m[2]}"`);
    }
    if (en.online) for (const k of Object.keys(en.online)) if (!x.online || !x.online[k]) errors.push(`${where}: missing "online.${k}"`);
    tr[slug] = x;
  }
  let ingame = {};
  if (fs.existsSync(path.join(dir, 'ingame.json'))) ingame = readJson(`i18n/${L.code}/ingame.json`);
  return { ...L, ui, tr, ingame };
}
const langData = [];
for (const L of languages) {
  const d = loadLanguage(L);
  if (!d) continue;
  const live = ALL || L.release <= TODAY;
  if (Object.keys(d.tr).length < MIN_GAMES) { console.log(`${L.code}: ${Object.keys(d.tr).length} games translated, not built yet (needs ${MIN_GAMES})`); continue; }
  if (live) langData.push(d);
}
if (errors.length) { console.error('Build failed:\n  ' + errors.join('\n  ')); process.exit(1); }
const enData = { ...english, ui: uiEn, tr: null, ingame: {} };
const built = [enData, ...langData]; // languages that are live in this build, English first

/** The games and categories of one language, ready for the templates. */
function languageView(L) {
  const list = L.code === 'en' ? games : games.filter(g => L.tr[g.slug]).map(g => {
    const x = L.tr[g.slug];
    return { ...g, title: x.title, shortTitle: x.shortTitle, seoTitle: x.seoTitle, description: x.description, tagline: x.tagline,
      lede: x.lede, sections: x.sections, controls: x.controls, online: x.online, time: x.time || g.time, aka: x.aka || [], enTitle: g.title };
  });
  // English category descriptions are put together from the intro; the intro's first sentence is left
  // out when it would push the description past 160 characters (search results cut it there).
  const catDescription = c => {
    const head = `Play free ${c.name.toLowerCase()} games online at ${site.name}.`, tail = 'No download, works on phone and computer.';
    const full = `${head} ${c.intro.split('. ')[0].replace(/\.$/, '')}. ${tail}`;
    return full.length <= 160 ? full : `${head} ${tail}`;
  };
  const tt = k => L.ui[k] ?? uiEn[k];
  const cats = categories.map(c => L.code === 'en'
    ? { ...c, games: c.name + ' games', title: c.name + ' Games',
      description: catDescription(c) }
    : { ...c, name: tt(`cat_${c.slug}_name`), games: tt(`cat_${c.slug}_games`), title: tt(`cat_${c.slug}_games`), intro: tt(`cat_${c.slug}_intro`), description: tt(`cat_${c.slug}_description`) });
  for (const c of cats) c.count = list.filter(g => g.categories.includes(c.slug)).length;
  const related = {};
  for (const g of list) {
    related[g.slug] = list.filter(o => o !== g)
      .map(o => ({ o, s: o.categories.filter(c => g.categories.includes(c)).length * 10 + o.popularity / 10 }))
      .sort((a, b) => b.s - a.s).map(x => x.o);
  }
  const titles = Object.fromEntries(allGames.map(g => [g.slug, (L.tr && L.tr[g.slug] && L.tr[g.slug].title) || g.title]));
  return { list, cats, catBy: Object.fromEntries(cats.map(c => [c.slug, c])), related, titles, slugs: new Set(list.map(g => g.slug)) };
}
const views = Object.fromEntries(built.map(L => [L.code, languageView(L)]));
// A game with an online mode has a preview card for shared links in every language.
for (const L of built) for (const g of views[L.code].list) {
  if (g.online && !fs.existsSync(path.join(ROOT, 'public', g.slug, `online-${L.code}.jpg`))) errors.push(`${g.slug}: missing image public/${g.slug}/online-${L.code}.jpg (run: node tools/online-cards.mjs ${L.code})`);
}
if (errors.length) { console.error('Build failed:\n  ' + errors.join('\n  ')); process.exit(1); }

/** Every live language version of a page, given its English path: [{ hreflang, path, name, title }]. */
function alternatesFor(p0) {
  const m = p0.match(/^\/([a-z0-9-]+)\/$/);
  const cat = p0.match(/^\/([a-z0-9-]+)-games\/$/);
  return built.flatMap(L => {
    const v = views[L.code];
    if (p0 === '/' || p0 === '/all-games/') return [{ hreflang: L.hreflang, path: lpath(p0, L.code, v.slugs), name: L.name, title: L.name }];
    if (cat && p0 !== '/all-games/') {
      const c = v.catBy[cat[1]];
      return c && c.count >= site.minIndexableCategory ? [{ hreflang: L.hreflang, path: lpath(p0, L.code, v.slugs), name: L.name, title: c.games }] : [];
    }
    if (m && v.slugs.has(m[1])) return [{ hreflang: L.hreflang, path: lpath(p0, L.code, v.slugs), name: L.name, title: v.titles[m[1]] }];
    return [];
  });
}

/* ---------- assets ---------- */
const css = minCss(rd('src/styles/site.css'));
const js = minJs(rd('src/scripts/site.js'));
const jsPath = `/assets/site.${hash(js)}.js`;
write(jsPath, js);
for (const e of fs.readdirSync(path.join(ROOT, 'public'), { withFileTypes: true })) { // images of scheduled games stay out until release day
  if (e.isDirectory() && scheduled.some(g => g.slug === e.name)) continue;
  const s = path.join(ROOT, 'public', e.name), d = path.join(OUT, e.name);
  if (e.isDirectory()) { fs.mkdirSync(d, { recursive: true }); copyDir(s, d); } else fs.copyFileSync(s, d);
}

function recentInline(L, v) {
  // Runs while the page is parsed, so the "Continue playing" row is in place before the first paint (no layout shift).
  const map = Object.fromEntries(v.list.map(g => [g.slug, [esc(g.shortTitle || g.title), g.color]]));
  const B = PREVIEW ? './' : '/', I = PREVIEW ? 'index.html' : '';
  const P = L.code === 'en' ? '' : L.code + '/';
  return minJs(`(function(){try{var r=JSON.parse(localStorage.getItem('mg:recent')||'[]');if(!r.length)return;var G=${JSON.stringify(map)},h='',n=0;
var F=${JSON.stringify(Object.fromEntries(games.filter(g => g.formerSlug).map(g => [g.formerSlug, g.slug])))};r=r.map(function(s){return F[s]||s});r.forEach(function(s){var g=G[s];if(!g||n>=10)return;h+='<a class="tile" href="${B}${P}'+s+'/${I}" style="--tc:'+g[1]+'"><span class="tile-media"><img src="${B}'+s+'/thumb-400.webp" width="400" height="300" alt="" decoding="async" loading="'+(n<3?'eager':'lazy')+'"></span><span class="tile-info"><span class="tile-title">'+g[0]+'</span></span></a>';n++});
if(h){document.getElementById('recent-row').innerHTML=h;document.getElementById('recent').hidden=false}}catch(e){}})();`);
}

/* ---------- in-game text ----------
 * /l10n/<code>.<hash>.js holds one language's translations of the text inside the games plus a small
 * translator: it watches the game's page and swaps every English text (and aria-label, title,
 * placeholder) it has a translation for. The game frame is shared by all languages; the page in another
 * language opens it as game?hl=<code>, and the loader in the frame's head picks the file. */
function compileIngame(dict) {
  const s = {}, p = [];
  const reEsc = x => x.replace(/[.*+?^$()|[\]\\]/g, '\\$&');
  const unesc = x => x.replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
  for (let [k, v] of Object.entries(dict)) {
    if (k.startsWith('_') || typeof v !== 'string' || !v.trim() || v === k) continue;
    k = unesc(k); v = unesc(v);
    if (!k.includes('{x}')) { s[k] = v; continue; }
    const parts = k.split('{x}');
    if (parts.length - 1 !== v.split('{x}').length - 1) continue; // translation lost a placeholder
    if ((parts.join('').match(/\p{L}/gu) || []).length < 3) continue; // too little fixed text to match safely
    let i = 0;
    // A {x} at the very end may be empty ("Tap Start to begin.{x}" before any best score exists), and
    // so may one at the very start that runs straight into a word ("{x}Wins against the computer: {x}").
    const fixed = parts.join('').length;
    const empty = j => j === parts.length - 1 && !parts[j] && fixed >= 4 || j === 1 && !parts[0] && /^\S/.test(parts[1]) && fixed >= 4;
    const re = '^' + parts.map(reEsc).map((x, j) => j === 0 ? x : (empty(j) ? '(.*?)' : '(.+?)') + x).join('') + '$';
    p.push([re, v.replace(/\{x\}/g, () => '$' + (++i))]);
  }
  return { s, p };
}
/* For right-to-left languages each translated text gets dir="auto" on its element, so its full stop and
 * question mark land on the correct side. The translator also catches text drawn on a game's canvas (fillText, strokeText, measureText), and
 * translates the changing part of a pattern too when it is itself a known text ("Level: {x}" with
 * {x} = "Hard"). Text inside <script> and <style> is never touched: the observer sees an inline game script
 * while the page is still loading, and a pattern such as "{x} bubbles popped.{x}" could match its code. Results are cached, so canvas games that redraw every frame stay fast. */
const TRANSLATOR = `(function(D){var S=D.s,P=D.p.map(function(x){return[new RegExp(x[0]),x[1]]}),A=['aria-label','title','placeholder'],C={},CN=0;
function look(k,d){var v=S[k];if(v!==undefined)return v;if(d>2)return;for(var i=0;i<P.length;i++){var m=k.match(P[i][0]);if(m)return P[i][1].replace(/\\$(\\d)/g,function(_,n){var g=m[n]||'',t=g.trim(),u=t&&look(t,d+1);return u===undefined||!t?g:g.replace(t,u)})}}
function tr(o){if(!o)return o;var k=o.replace(/\\s+/g,' ').trim();if(!k||!/[A-Za-z]/.test(k))return o;var v=look(k,0);return v===undefined?o:o.replace(o.trim(),v)}
function ct(o){if(typeof o!=='string'||!/[A-Za-z]/.test(o))return o;var v=C[o];if(v===undefined){if(CN>2000){C={};CN=0}v=C[o]=tr(o);CN++}return v}
var X=window.CanvasRenderingContext2D&&CanvasRenderingContext2D.prototype;if(X)['fillText','strokeText','measureText'].forEach(function(f){var g=X[f];if(g)X[f]=function(t){var a=Array.prototype.slice.call(arguments);a[0]=ct(t);return g.apply(this,a)}});
function at(n){for(var i=0;i<A.length;i++){var v=n.getAttribute(A[i]);if(v){var t=tr(v);if(t!==v)n.setAttribute(A[i],t)}}}
function walk(n){if(n.nodeType===3){var q=n.parentNode;if(q&&/^(SCRIPT|STYLE|TEXTAREA)$/.test(q.nodeName))return;var o=n.nodeValue,t=tr(o);if(t!==o){n.nodeValue=t;var e=n.parentNode;if(D.rtl&&e&&e.nodeType===1&&!e.hasAttribute('dir'))e.setAttribute('dir','auto')}}else if(n.nodeType===1){if(n.tagName==='SCRIPT'||n.tagName==='STYLE')return;at(n);for(var c=n.firstChild;c;c=c.nextSibling)walk(c)}}
new MutationObserver(function(ms){for(var i=0;i<ms.length;i++){var m=ms[i];if(m.type==='characterData')walk(m.target);else if(m.type==='attributes')at(m.target);else for(var j=0;j<m.addedNodes.length;j++)walk(m.addedNodes[j])}}).observe(document.documentElement,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:A});
document.documentElement.lang=D.lang;if(document.body)walk(document.body)})`;
const l10nFiles = {};
for (const L of langData) {
  const body = minJs(`${TRANSLATOR}(${JSON.stringify({ lang: L.hreflang, rtl: L.dir === 'rtl' ? 1 : 0, ...compileIngame(L.ingame) })});`);
  const f = `/l10n/${L.code}.${hash(body)}.js`;
  write(f, body);
  l10nFiles[L.code] = f;
}
const l10nLoader = langData.length ? `<script>(function(){var m=location.search.match(/[?&]hl=([a-z-]+)/),F=${JSON.stringify(l10nFiles)};if(m&&F[m[1]])document.write('<script src="'+${PREVIEW ? "'..'" : "''"}+F[m[1]]+'"><\\/script>')})();</script>` : '';

const ctxBase = { css, assets: { js: jsPath }, l10nLoader, languages: built.map(L => ({ code: L.code, hreflang: L.hreflang, name: L.name })), alt: alternatesFor };
function ctxFor(L) {
  const v = views[L.code];
  env.lang = L; env.ui = L.ui; env.langGames = v.slugs;
  return { ...ctxBase, games: v.list, cats: v.cats, catBy: v.catBy, related: v.related, titles: v.titles,
    live: new Map(v.list.map(o => [o.slug, o])), recentInline: recentInline(L, v) };
}

/* ---------- pages ---------- */
const sdkCss = rd('sdk/mg.css'), sdkJs = rd('sdk/mg.js');
const engineCache = {};
const sitemapUrls = {};
const newestOf = list => list.map(g => g.updated).sort().pop() || new Date().toISOString().slice(0, 10);
for (const L of built) {
  const ctx = ctxFor(L);
  const v = views[L.code];
  const P = p => lpath(p, L.code, v.slugs);
  const newest = newestOf(v.list);
  page(P('/'), () => T.pageHome(ctx));
  page(P('/all-games/'), () => T.pageAllGames(ctx));
  for (const c of ctx.cats) if (c.count > 0) page(P(`/${c.slug}-games/`), () => T.pageCategory(ctx, c));
  for (const g of ctx.games) {
    page(P(`/${g.slug}/`), () => T.pageGame(ctx, g));
    if (L.code !== 'en') continue;
    if (!engineCache[g.engine]) {
      const dir = `engines/${g.engine}/`;
      engineCache[g.engine] = {
        css: minCss(sdkCss + '\n' + rd(dir + g.engine + '.css')),
        js: minJs(sdkJs + '\n' + rd(dir + g.engine + '.js')),
      };
    }
    page(`/${g.slug}/game.html`, () => T.gameFrame(ctx, g, engineCache[g.engine]));
  }
  if (L.code === 'en') {
    for (const slug of staticPages) {
      const raw = rd(`src/pages/${slug}.html`);
      const m = raw.match(/^<!--(\{[\s\S]*?\})-->\s*/);
      const meta = JSON.parse(m[1]);
      page(`/${slug}/`, () => {
        // links inside page bodies are written root-relative; adapt them for preview builds
        const body = raw.slice(m[0].length).replace(/href="(\/[^"]*)"/g, (_, p) => `href="${T.urlFor(p)}"`);
        return T.pageStatic(ctx, { slug, ...meta, body });
      });
    }
    page('/404.html', () => T.page404(ctx));
  }
  // search index of this language
  write(P('/') + 'games.json', JSON.stringify([...v.list]
    .sort((a, b) => b.popularity - a.popularity)
    .map(g => ({ slug: g.slug, title: g.title, cat: v.catBy[g.categories[0]].name, tags: g.categories.map(c => v.catBy[c].name), alt: [...(g.aka || []), ...(g.enTitle ? [g.enTitle] : [])].join(' '), pop: g.popularity }))));
  sitemapUrls[L.code] = [
    { loc: P('/'), lastmod: newest },
    { loc: P('/all-games/'), lastmod: newest },
    ...v.cats.filter(c => c.count >= site.minIndexableCategory).map(c => ({ loc: P(`/${c.slug}-games/`), lastmod: newest })),
    ...v.list.map(g => ({ loc: P(`/${g.slug}/`), lastmod: g.updated, image: `/${g.slug}/thumb-800.webp` })),
    ...(L.code === 'en' ? staticPages.map(s => ({ loc: `/${s}/` })) : []),  // no lastmod: the old hardcoded 2026-11-02 date was stale
  ];
}
env.lang = english; env.ui = uiEn; env.langGames = views.en.slugs;

/* ---------- data + SEO files ---------- */
write('/games.json', JSON.stringify(games
  .sort((a, b) => b.popularity - a.popularity)
  .map(g => ({ slug: g.slug, title: g.title, cat: categoryBySlug[g.categories[0]].name, tags: g.categories.map(c => categoryBySlug[c].name), alt: (g.aka || []).join(' '), pop: g.popularity }))));

const today = new Date().toISOString().slice(0, 10);
const newest = newestOf(games);
// One sitemap per language (sitemap-en.xml, sitemap-bn.xml, ...) under a sitemap index at /sitemap.xml,
// so Search Console reports indexing per language. Search-result URLs (?q=...) are not landing pages:
// with the literal template string they 200 with zero results and Google lists them as soft 404s.
const smFile = code => `/sitemap-${code}.xml`;
for (const L of built) {
  write(smFile(L.code), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${sitemapUrls[L.code].map(x => `  <url><loc>${site.url}${x.loc}</loc>${x.lastmod ? `<lastmod>${x.lastmod}</lastmod>` : ''}${x.image ? `<image:image><image:loc>${site.url}${x.image}</image:loc></image:image>` : ''}</url>`).join('\n')}
</urlset>
`);
}
write('/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${built.map(L => `  <sitemap><loc>${site.url}${smFile(L.code)}</loc><lastmod>${newestOf(views[L.code].list)}</lastmod></sitemap>`).join('\n')}
</sitemapindex>
`);
// AI-training crawlers we keep out. This replaces Cloudflare's managed robots.txt
// (Bot Preference Sync), whose fixed list also blocked the Baidu and Petal search engines.
const blockedCrawlers = ['Amazonbot', 'Applebot-Extended', 'Bytespider', 'CCBot', 'ClaudeBot', 'Diffbot',
  'Google-Extended', 'GPTBot', 'omgili', 'anthropic-ai', 'Claude-Web', 'cohere-ai', 'MistralAI-Training',
  'meta-externalagent', 'GoogleOther', 'AwarioSmartBot', 'AwarioRssBot', 'Google-CloudVertexBot',
  'QualifiedBot', 'Cotoyogi', 'ICC-Crawler', 'atlassian-bot', 'FishBot', 'BorderxBot', 'NavuBot',
  'SemrushBot-SWA', 'WARDBot', 'magpie-crawler', 'KimiBot', 'CitibotSiteCrawler'];
write('/robots.txt', `User-agent: *
Content-Signal: search=yes,ai-train=no,use=reference
Allow: /
Disallow: /*?q=

${blockedCrawlers.map(b => `User-agent: ${b}\nDisallow: /\n`).join('\n')}
Sitemap: ${site.url}/sitemap.xml
`);

// RSS feed: lets Pinterest (and any feed reader) pick up new games automatically.
const rssDate = d => new Date(d + 'T09:00:00Z').toUTCString();
write('/feed.xml', `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:media="http://search.yahoo.com/mrss/">
<channel>
<title>${esc(site.name)} – new games</title>
<link>${site.url}/</link>
<atom:link href="${site.url}/feed.xml" rel="self" type="application/rss+xml"/>
<description>New free mini games from ${esc(site.name)}. Play instantly on phone or computer.</description>
<language>en</language>
<lastBuildDate>${rssDate(newest)}</lastBuildDate>
${[...games].sort((a, b) => b.added.localeCompare(a.added)).map(g => `<item>
<title>${esc(g.title)} – ${esc(g.tagline)}</title>
<link>${site.url}/${g.slug}/</link>
<guid isPermaLink="true">${site.url}/${g.slug}/</guid>
<pubDate>${rssDate(g.added)}</pubDate>
<description>${esc(g.description)}</description>
<enclosure url="${site.url}/${g.slug}/pin.jpg" type="image/jpeg" length="${fs.statSync(path.join(ROOT, 'public', g.slug, 'pin.jpg')).size}"/>
<media:content url="${site.url}/${g.slug}/pin.jpg" medium="image" type="image/jpeg" width="1000" height="1500"/>
</item>`).join('\n')}
</channel>
</rss>
`);

write('/manifest.webmanifest', JSON.stringify({
  id: '/', name: site.name, short_name: site.shortName, start_url: '/?source=app', scope: '/', display: 'standalone', background_color: '#F3F4F8', theme_color: '#E8481C',
  description: site.tagline,
  icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/icon-512.png', sizes: '512x512', type: 'image/png' }, { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }],
}, null, 2));

// Service worker: makes the site an installable app and keeps played games working offline (src/scripts/sw.js).
// Its version follows the site's own scripts and styles, so a new release replaces the old kept copies.
write('/sw.js', minJs(rd('src/scripts/sw.js').replace('__VERSION__', hash(js + css + rd('sdk/mg.js') + rd('sdk/mg.css')))));

write('/_headers', `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(self), geolocation=(), payment=(), usb=()
  X-Frame-Options: SAMEORIGIN

/assets/*
  Cache-Control: public, max-age=31536000, immutable

/sw.js
  Cache-Control: no-cache

/*.avif
  Cache-Control: public, max-age=604800, stale-while-revalidate=86400

/*.webp
  Cache-Control: public, max-age=604800, stale-while-revalidate=86400

/*.jpg
  Cache-Control: public, max-age=604800, stale-while-revalidate=86400

/*.png
  Cache-Control: public, max-age=604800, stale-while-revalidate=86400

/*/game
  X-Robots-Tag: noindex
  Content-Security-Policy: frame-ancestors 'self'

/*/game.html
  X-Robots-Tag: noindex
  Content-Security-Policy: frame-ancestors 'self'

https://:version.:subdomain.workers.dev/*
  X-Robots-Tag: noindex

/games.json
  Cache-Control: public, max-age=300

/*/games.json
  Cache-Control: public, max-age=300

/l10n/*
  Cache-Control: public, max-age=31536000, immutable

/feed.xml
  Content-Type: application/rss+xml; charset=utf-8
`);

// Games renamed away from trademarked names on 2026-12-05 ("formerSlug" in meta.json):
// the old URLs, images and game frames move permanently to the new ones.
function renamedRedirects() {
  return allGames.filter(g => g.formerSlug).map(g => [
    `/${g.formerSlug} /${g.slug}/ 301`, `/${g.formerSlug}/ /${g.slug}/ 301`, `/${g.formerSlug}/* /${g.slug}/:splat 301`,
  ].join('\n')).join('\n') + '\n# Renamed games end.\n';
}
// Old image URLs (shared on social media / indexed by image search) keep working.
write('/_redirects', `# Old image URLs (shared on social media / indexed by image search) keep working.
/assets/rock-paper-scissors-lizard-spock.webp /rock-paper-scissors/thumb-800.webp 301
/snake/thumbnail.webp /snake/thumb-800.webp 301
/rock-paper-scissors-lizard-spock/thumbnail.webp /rock-paper-scissors/thumb-800.webp 301
# Retired game variants: send visitors and search engines to the classic version.
# (The 4x4 tic tac toe variant is NOT here: it became a real game again on 2026-11-11.)
/rock-paper-scissors-lizard-spock /rock-paper-scissors/ 301
/rock-paper-scissors-lizard-spock/ /rock-paper-scissors/ 301
/rock-paper-scissors-lizard-spock/* /rock-paper-scissors/ 301
# Alchemy Lab retired 2026-11-10: its book lives on inside Endless Craft.
/alchemy-lab /endless-craft/ 301
/alchemy-lab/ /endless-craft/ 301
/alchemy-lab/* /endless-craft/ 301
# Minesweeper retired 2026-11-11: players found it incomprehensible; removed at the owner's direction.
/minesweeper /all-games/ 301
/minesweeper/ /all-games/ 301
/minesweeper/* /all-games/ 301
${renamedRedirects()}# Old internal template page.
/game-template / 301
/game-template/ / 301
/game-template/* / 301
/index.html / 301
`);
if (site.adsenseClient) write('/ads.txt', `google.com, ${site.adsenseClient.replace('ca-', '')}, DIRECT, f08c47fec0942fa0\n`);

/* ---------- report ---------- */
let total = 0, files = 0;
(function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else { total += fs.statSync(p).size; files++; } } })(OUT);
console.log(`Built ${games.length} games, ${files} files, ${(total / 1024).toFixed(0)} KB -> ${path.relative(ROOT, OUT)}${esbuild ? '' : ' (no esbuild: JS not minified)'}`);
console.log(ALL ? `All ${allGames.length} games included (scheduled ones too).`
  : `Release date ${TODAY}: ${games.length} live, ${scheduled.length} scheduled${scheduled.length ? ` (next: ${scheduled[0].title} on ${scheduled[0].added})` : ''}.`);
