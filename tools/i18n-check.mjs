#!/usr/bin/env node
/* Checks the translation files of one or more languages without building the site:
 *   node tools/i18n-check.mjs bn [hi ...]      (no codes: every language in i18n/)
 * Reports missing UI strings, missing or extra game fields, a different number of controls or
 * sections than English, [[links]] to unknown games, lost {placeholders}, English left in place,
 * and SEO titles or descriptions that are too long. */
import fs from 'node:fs';
import path from 'node:path';
import { languages, englishOnlyGames } from '../src/languages.mjs';
import { categories } from '../src/site.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const rj = p => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));
const uiEn = rj('i18n/en/ui.json');
const ingameEn = rj('i18n/_source/ingame.json');
const slugs = fs.readdirSync(path.join(ROOT, 'games')).filter(d => !englishOnlyGames.includes(d));
const allSlugs = fs.readdirSync(path.join(ROOT, 'games'));
const cats = new Set(categories.map(c => c.slug));
const codes = process.argv.slice(2).length ? process.argv.slice(2) : languages.map(l => l.code).filter(c => fs.existsSync(path.join(ROOT, 'i18n', c)));
const ph = s => (String(s).match(/\{\w+\}/g) || []).sort().join(',');
const len = s => [...String(s)].length;
let bad = 0;
for (const code of codes) {
  const L = languages.find(l => l.code === code);
  const out = [], warn = [];
  if (!L) { console.log(`${code}: not a language in src/languages.mjs`); bad++; continue; }
  const dir = `i18n/${code}`;
  // ui.json
  if (fs.existsSync(path.join(ROOT, dir, 'ui.json'))) {
    let ui; try { ui = rj(`${dir}/ui.json`); } catch (e) { out.push(`ui.json: ${e.message}`); ui = {}; }
    for (const k of Object.keys(uiEn)) {
      if (k.startsWith('_')) continue;
      if (typeof ui[k] !== 'string' || !ui[k].trim()) { out.push(`ui.json: missing "${k}"`); continue; }
      if (ph(ui[k]) !== ph(uiEn[k])) out.push(`ui.json "${k}": placeholders ${ph(ui[k]) || 'none'}, English has ${ph(uiEn[k]) || 'none'}`);
      if (ui[k] === uiEn[k] && /[a-z]{4,}/.test(uiEn[k]) && !['english_page'].includes(k)) warn.push(`ui.json "${k}" is still English`);
    }
    for (const k of Object.keys(ui)) if (!(k in uiEn)) warn.push(`ui.json: unknown key "${k}"`);
  } else warn.push('no ui.json yet');
  // ingame.json
  if (fs.existsSync(path.join(ROOT, dir, 'ingame.json'))) {
    let ig; try { ig = rj(`${dir}/ingame.json`); } catch (e) { out.push(`ingame.json: ${e.message}`); ig = {}; }
    let n = 0;
    for (const [k, v] of Object.entries(ig)) {
      if (k.startsWith('_')) continue;
      if (!(k in ingameEn)) { warn.push(`ingame.json: "${k}" is not in i18n/_source/ingame.json (keys must be copied exactly)`); continue; }
      if (typeof v !== 'string') { out.push(`ingame.json "${k}": not a string`); continue; }
      if ((k.match(/\{x\}/g) || []).length !== (v.match(/\{x\}/g) || []).length) out.push(`ingame.json "${k}": the translation must keep {x} exactly ${(k.match(/\{x\}/g) || []).length} time(s)`);
      n++;
    }
    warn.push(`ingame.json: ${n} of ${Object.keys(ingameEn).length} texts translated`);
  } else warn.push('no ingame.json yet');
  // games
  const gdir = path.join(ROOT, dir, 'games');
  const files = fs.existsSync(gdir) ? fs.readdirSync(gdir).filter(f => f.endsWith('.json')) : [];
  for (const f of files) {
    const slug = f.slice(0, -5), w = `games/${f}`;
    if (!slugs.includes(slug)) { out.push(`${w}: not a game to translate`); continue; }
    let x; try { x = rj(`${dir}/${w}`); } catch (e) { out.push(`${w}: ${e.message}`); continue; }
    const en = rj(`games/${slug}/meta.json`);
    for (const k of ['title', 'seoTitle', 'description', 'tagline', 'lede', 'time', 'aka', 'controls', 'sections']) if (x[k] === undefined || x[k] === '' || (Array.isArray(x[k]) && !x[k].length)) out.push(`${w}: missing "${k}"`);
    if (en.online) for (const k of Object.keys(en.online)) if (!x.online || !x.online[k]) out.push(`${w}: missing "online.${k}"`);
    if (len(x.seoTitle) > 65) warn.push(`${w}: seoTitle is ${len(x.seoTitle)} characters (aim for 60 or fewer)`);
    if (len(x.description) > 165) out.push(`${w}: description is ${len(x.description)} characters (165 at most, aim for 150)`);
    if (Array.isArray(x.controls) && x.controls.length !== en.controls.length) out.push(`${w}: ${x.controls.length} controls, English has ${en.controls.length}`);
    if (Array.isArray(x.controls) && x.controls.some(c => !Array.isArray(c) || c.length !== 2)) out.push(`${w}: every control must be [how, what]`);
    if (Array.isArray(x.sections)) {
      if (x.sections.length !== en.sections.length) out.push(`${w}: ${x.sections.length} sections, English has ${en.sections.length}`);
      x.sections.forEach((s, i) => {
        const e = en.sections[i] || {};
        const kinds = o => ['p', 'ol', 'ul', 'dl', 'table', 'faq', 'controls', 'after'].filter(k => o[k]).join('+');
        if (kinds(s) !== kinds(e)) out.push(`${w}: section ${i + 1} has ${kinds(s) || 'nothing'}, English has ${kinds(e)}`);
        if (!s.h) out.push(`${w}: section ${i + 1} has no heading "h"`);
      });
    }
    const text = JSON.stringify(x);
    for (const m of text.matchAll(/\[\[(cat:)?([a-z0-9-]+)(?:\|[^\]]*)?\]\]/g)) {
      if (m[1] ? !cats.has(m[2]) : !allSlugs.includes(m[2])) out.push(`${w}: link to unknown ${m[1] ? 'category' : 'game'} "${m[2]}"`);
    }
    const enLinks = (JSON.stringify(en.sections) + en.lede).match(/\[\[[^\]|]+/g) || [];
    const trLinks = (JSON.stringify(x.sections) + x.lede).match(/\[\[[^\]|]+/g) || [];
    if (trLinks.length < enLinks.length) warn.push(`${w}: ${trLinks.length} [[links]], English has ${enLinks.length}`);
    const texts = []; (function walk(o) { if (typeof o === 'string') texts.push(o); else if (o && typeof o === 'object') Object.values(o).forEach(walk); })(x);
    if (texts.some(s => (s.match(/\[\[/g) || []).length !== (s.match(/\]\]/g) || []).length)) out.push(`${w}: a [[link]] is not closed`);
    // English sentences left in place
    const strings = []; (function walk(o) { if (typeof o === 'string') strings.push(o); else if (o && typeof o === 'object') Object.values(o).forEach(walk); })({ l: x.lede, s: x.sections, c: x.controls, d: x.description });
    const enStrings = new Set(); (function walk(o) { if (typeof o === 'string') enStrings.add(o); else if (o && typeof o === 'object') Object.values(o).forEach(walk); })({ l: en.lede, s: en.sections, c: en.controls, d: en.description });
    const same = strings.filter(s => enStrings.has(s) && s.split(' ').length > 3);
    if (same.length && !['en'].includes(code)) out.push(`${w}: ${same.length} English sentence(s) left untranslated, e.g. "${same[0].slice(0, 60)}"`);
  }
  warn.push(`${files.length} of ${slugs.length} games translated` + (files.length < slugs.length ? ` (missing: ${slugs.filter(s => !files.includes(s + '.json')).join(', ')})` : ''));
  console.log(`\n${code} (${L.english}): ${out.length ? out.length + ' problem(s)' : 'OK'}`);
  out.forEach(s => console.log('  ✗ ' + s)); warn.forEach(s => console.log('  · ' + s));
  if (out.length) bad++;
}
process.exitCode = bad ? 1 : 0;
