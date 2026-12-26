#!/usr/bin/env node
/* SEO checks on the built site (dist/), in every language. Run after `node build.mjs`.
 * Fails (exit 1) on problems search engines punish or that cut a page out of the results:
 *   - title over 60 characters, or the same title on two pages
 *   - description missing, over 165 characters, or the same on two pages
 *   - not exactly one <h1>, no canonical link, hreflang links that point to pages that do not exist
 *   - sitemap URLs that are missing from dist/ or carry noindex
 *   - a link preview picture (og:image) that does not exist, or JSON-LD that does not parse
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
  const h1 = (html.match(/<h1[\s>]/g) || []).length;
  if (h1 !== 1) errors.push(`${u}: ${h1} <h1> elements (want 1)`);
  if (!/<link rel="canonical" href="[^"]+">/.test(html)) errors.push(`${u}: no canonical link`);
  for (const m of html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)">/g)) {
    if (!exists(m[2])) errors.push(`${u}: hreflang ${m[1]} points to a missing page ${m[2]}`);
  }
  const og = (html.match(/<meta property="og:image" content="([^"]*)"/) || [])[1] || '';
  if (!og || !fs.existsSync(path.join(DIST, og.replace(SITE, '')))) errors.push(`${u}: og:image is missing (${og || 'none'})`);
  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try { JSON.parse(m[1]); } catch (e) { errors.push(`${u}: JSON-LD does not parse (${e.message})`); }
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
