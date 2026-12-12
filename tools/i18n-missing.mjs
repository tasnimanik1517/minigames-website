#!/usr/bin/env node
/* Lists the in-game texts a language has not translated yet (and has not marked as skipped).
 *   node tools/i18n-missing.mjs <code>   -> prints { "English": "" } for the missing texts */
import fs from 'node:fs';
process.chdir(new URL('..', import.meta.url).pathname);
const code = process.argv[2];
const src = JSON.parse(fs.readFileSync('i18n/_source/ingame.json', 'utf8'));
const f = `i18n/${code}/ingame.json`;
const d = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {};
const skip = new Set(d._skip || []);
const miss = Object.fromEntries(Object.keys(src).filter(k => d[k] === undefined && !skip.has(k)).map(k => [k, src[k]]));
console.log(JSON.stringify(miss, null, 1));
