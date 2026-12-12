#!/usr/bin/env node
/* Tells Bing, Yandex, Seznam, Naver, Yep and the other IndexNow search engines which pages are new or
 * changed, so they crawl them within hours instead of weeks (Google does not use IndexNow; it reads
 * the sitemaps). Run after a build (it reads the sitemaps in dist/, so only live pages are sent):
 *   node tools/indexnow.mjs --languages bn,hi     every page of these languages (release day)
 *   node tools/indexnow.mjs --changed <from> <to> pages whose source changed between two commits
 *   node tools/indexnow.mjs --all                 every page of the site (first launch)
 *   add --dry to print the list without sending it.
 * The key is the file public/<key>.txt that holds its own name. */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { site } from '../src/site.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const DIST = path.join(ROOT, 'dist');
const args = process.argv.slice(2);
const dry = args.includes('--dry');

const keyFile = fs.readdirSync(path.join(ROOT, 'public')).find(f => /^[a-f0-9]{8,128}\.txt$/.test(f) && fs.readFileSync(path.join(ROOT, 'public', f), 'utf8').trim() === f.slice(0, -4));
if (!keyFile) { console.error('No IndexNow key file in public/'); process.exit(1); }
const key = keyFile.slice(0, -4);

// live URLs per language, from the built sitemaps
const live = {};
for (const f of fs.readdirSync(DIST).filter(f => /^sitemap-[a-z-]+\.xml$/.test(f))) {
  live[f.slice(8, -4)] = [...fs.readFileSync(path.join(DIST, f), 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
}
const all = Object.values(live).flat();

let urls = [];
if (args.includes('--all')) urls = all;
const li = args.indexOf('--languages');
if (li >= 0) for (const code of (args[li + 1] || '').split(/[ ,]+/).filter(Boolean)) urls.push(...(live[code] || []));
const ci = args.indexOf('--changed');
if (ci >= 0) {
  const [from, to] = [args[ci + 1], args[ci + 2]];
  let files = [];
  try { files = execFileSync('git', ['diff', '--name-only', from, to], { cwd: ROOT, encoding: 'utf8' }).split('\n').filter(Boolean); }
  catch { console.log('Could not compare the commits; sending nothing.'); }
  for (const f of files) {
    let m;
    if ((m = f.match(/^games\/([a-z0-9-]+)\/meta\.json$/))) urls.push(`${site.url}/${m[1]}/`);
    else if ((m = f.match(/^i18n\/([a-z-]+)\/games\/([a-z0-9-]+)\.json$/))) urls.push(`${site.url}/${m[1]}/${m[2]}/`);
    else if ((m = f.match(/^i18n\/([a-z-]+)\/ui\.json$/))) urls.push(...(live[m[1]] || []).filter(u => /\/(all-games\/|[a-z0-9-]+-games\/)?$/.test(u.replace(site.url + '/' + m[1], ''))));
  }
}
urls = [...new Set(urls)].filter(u => all.includes(u));
if (!urls.length) { console.log('IndexNow: nothing to send.'); process.exit(0); }
console.log(`IndexNow: ${urls.length} URLs`);
if (dry) { console.log(urls.join('\n')); process.exit(0); }
const host = new URL(site.url).host;
for (let i = 0; i < urls.length; i += 10000) {
  const res = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST', headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host, key, keyLocation: `${site.url}/${keyFile}`, urlList: urls.slice(i, i + 10000) }),
  });
  console.log(`IndexNow answered ${res.status} ${res.statusText}`);
  if (res.status >= 400 && res.status !== 429) process.exitCode = 1;
}
