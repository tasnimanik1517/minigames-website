#!/usr/bin/env node
/* SEO checks on the built site (dist/), in every language. Run after `node build.mjs`.
 * Fails (exit 1) on problems search engines punish or that cut a page out of the results:
 *   - title over 60 characters, or the same title on two pages
 *   - description missing, over 165 characters, or the same on two pages
 *   - JSON-LD that does not parse
 *   - not exactly one <h1>, no canonical link, hreflang links that point to pages that do not exist
 *   - a share card (Open Graph / Twitter) that is incomplete, or whose picture is missing or not 1200x630
 *   - a game page without its share button and share links
 *   - sitemap URLs that are missing from dist/ or carry noindex
 * Warns about thin pages (under 200 words of visible text; skipped for Chinese and Japanese). */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const DIST = path.join(ROOT, 'dist');
const SITE = 'https://minigames.website';
if (!fs.existsSync(DIST)) { console.error('No dist/ folder: run node build.mjs first.'); process.exit(1); }

const pages = [];
(function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p); else if (e.name === 'index.html') pages.push(p);
  }
})(DIST);

const dec = s => s.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const len = s => [...s].length;
const urlOf = f => '/' + path.relative(DIST, path.dirname(f)).split(path.sep).filter(Boolean).map(x => x + '/').join('');
const exists = u => fs.existsSync(path.join(DIST, u.replace(SITE, ''), 'index.html'));
const errors = [], warnings = [], titles = new Map(), descs = new Map();
const seen = (map, key, u) => { if (!map.has(key)) map.set(key, []); map.get(key).push(u); };

/** "1200x630" for a site JPEG in dist/, '' when the file is missing or not a JPEG. */
const sizes = new Map();
function jpegSize(url) {
  if (sizes.has(url)) return sizes.get(url);
  const file = path.join(DIST, url.replace(SITE, ''));
  let out = '';
  if (url.startsWith(SITE + '/') && fs.existsSync(file)) {
    const b = fs.readFileSync(file);
    // walk the segments to the frame header (SOF0-SOF15, except DHT C4, JPG C8 and DAC CC)
    for (let i = 2; b.readUInt16BE(0) === 0xffd8 && i + 9 < b.length && b[i] === 0xff; i += 2 + b.readUInt16BE(i + 2)) {
      const m = b[i + 1];
      if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) { out = b.readUInt16BE(i + 7) + 'x' + b.readUInt16BE(i + 5); break; }
    }
  }
  sizes.set(url, out);
  return out;
}

for (const f of pages) {
  const html = fs.readFileSync(f, 'utf8');
  const u = urlOf(f);
  if (/<meta name="robots" content="noindex/.test(html)) continue;
  const title = dec((html.match(/<title>([^<]*)<\/title>/) || [])[1] || '');
  const desc = dec((html.match(/<meta name="description" content="([^"]*)"/) || [])[1] || '');
  const lang = (html.match(/<html lang="([^"]+)"/) || [])[1] || '';
  if (!title) errors.push(`${u}: no <title>`);
  else if (len(title) > 60) errors.push(`${u}: title is ${len(title)} characters (keep to 60): ${title}`);
  if (!desc) errors.push(`${u}: no meta description`);
  else if (len(desc) > 165) errors.push(`${u}: description is ${len(desc)} characters (keep under 165)`);
  seen(titles, title, u); seen(descs, desc, u);
  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try { JSON.parse(m[1]); } catch (e) { errors.push(`${u}: JSON-LD does not parse (${e.message})`); }
  }
  const h1 = (html.match(/<h1[\s>]/g) || []).length;
  if (h1 !== 1) errors.push(`${u}: ${h1} <h1> elements (want 1)`);
  if (!/<link rel="canonical" href="[^"]+">/.test(html)) errors.push(`${u}: no canonical link`);
  for (const m of html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)">/g)) {
    if (!exists(m[2])) errors.push(`${u}: hreflang ${m[1]} points to a missing page ${m[2]}`);
  }
  // Share card: what Facebook, WhatsApp, Messenger, Telegram and X show when the page is shared.
  const card = p => { const all = [...html.matchAll(new RegExp(`<meta (?:property|name)="${p}" content="([^"]*)">`, 'g'))]; if (all.length > 1) errors.push(`${u}: ${p} is there ${all.length} times`); return all[0] ? dec(all[0][1]).trim() : ''; };
  for (const p of ['og:site_name', 'og:type', 'og:title', 'og:description', 'og:image:alt']) if (!card(p)) errors.push(`${u}: no ${p}`);
  if (card('og:url') !== SITE + u) errors.push(`${u}: og:url is "${card('og:url')}"`);
  if (!/^[a-z]{2}_[A-Z]{2}$/.test(card('og:locale'))) errors.push(`${u}: og:locale is "${card('og:locale')}" (want language_TERRITORY, see OG_LOCALES in src/templates.mjs)`);
  if (card('twitter:card') !== 'summary_large_image') errors.push(`${u}: twitter:card is not summary_large_image`);
  const img = card('og:image'), size = jpegSize(img);
  if (size !== '1200x630') errors.push(`${u}: og:image ${img || '(none)'} is ${size || 'missing'} (want a 1200x630 JPEG)`);
  if (html.includes('<body class="page-game">')) {
    if (!html.includes('data-act="share"')) errors.push(`${u}: no share button`);
    for (const net of ['whatsapp', 'facebook', 'pinterest', 'x', 'telegram', 'reddit']) {
      const link = (html.match(new RegExp(`<a data-net="${net}"[^>]* href="([^"]+)"`)) || [])[1] || '';
      if (!link.includes(encodeURIComponent(SITE + u))) errors.push(`${u}: ${net} share link does not carry this page's address`);
    }
  }
  if (!/^(ja|zh)/.test(lang)) {
    const words = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;
    if (words < 200) warnings.push(`${u}: only ${words} words of text`);
  }
}
for (const [k, v] of titles) if (k && v.length > 1) errors.push(`same title on ${v.join(', ')}: ${k}`);
for (const [k, v] of descs) if (k && v.length > 1) errors.push(`same description on ${v.join(', ')}`);

// Every sitemap URL must be a real, indexable page.
let smCount = 0;
for (const f of fs.readdirSync(DIST).filter(f => /^sitemap-.+\.xml$/.test(f))) {
  for (const m of fs.readFileSync(path.join(DIST, f), 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)) {
    if (/\.(webp|jpg|png|avif)$/.test(m[1])) continue;
    smCount++;
    const file = path.join(DIST, m[1].replace(SITE, ''), 'index.html');
    if (!fs.existsSync(file)) errors.push(`${f}: ${m[1]} is not a page`);
    else if (/<meta name="robots" content="noindex/.test(fs.readFileSync(file, 'utf8'))) errors.push(`${f}: ${m[1]} is noindex`);
  }
}

for (const w of warnings) console.log('warning: ' + w);
for (const e of errors) console.log('ERROR: ' + e);
console.log(`SEO check: ${pages.length} pages, ${smCount} sitemap URLs, ${errors.length} errors, ${warnings.length} warnings.`);
process.exit(errors.length ? 1 : 0);
