import path from 'node:path';

export const env = { preview: false, current: '/' };

export function esc(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** Internal URL. In production it is root-relative ("/snake/"). In preview mode (static files opened
 *  without a server) it becomes relative to the current page and points at index.html explicitly. */
export function u(p) {
  if (!env.preview || /^(https?:|mailto:|#|data:)/.test(p)) return p;
  const m = p.match(/^([^?#]*)(.*)$/);
  let target = m[1] || '/';
  const rest = m[2] || '';
  if (target.endsWith('/')) target += 'index.html';
  const fromDir = env.current.endsWith('/') ? env.current : env.current.replace(/[^/]*$/, '');
  let rel = path.posix.relative(fromDir, target);
  if (!rel) rel = './';
  return rel + rest;
}

/** Relative prefix from the current page to the site root (preview mode only). */
export function base() {
  if (!env.preview) return '/';
  const fromDir = env.current.endsWith('/') ? env.current : env.current.replace(/[^/]*$/, '');
  const depth = fromDir.split('/').filter(Boolean).length;
  return depth ? '../'.repeat(depth) : './';
}

export function jsonld(obj) {
  return `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>`;
}

export function fmtDate(iso) {
  const d = new Date(iso + 'T00:00:00Z');
  const loc = env.lang.code === 'en' ? 'en-GB' : env.lang.hreflang;
  return d.toLocaleDateString(loc, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
}

/* ---------- languages ----------
 * env.lang is the language being built ({ code, hreflang, dir, ... }, code 'en' for English),
 * env.ui its UI strings (i18n/<code>/ui.json, falling back to English), env.langGames the set of
 * game slugs that have a page in that language. */
Object.assign(env, { lang: { code: 'en', hreflang: 'en' }, ui: {}, uiEn: {}, langGames: new Set() });

/** UI string by key, with {name} placeholders filled from vars. */
export function t(key, vars) {
  let s = env.ui[key] ?? env.uiEn[key];
  if (s === undefined) throw new Error(`missing UI string "${key}"`);
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? String(vars[k]) : m));
  return s;
}

/** Path of a page in the current language: /es/ludo/ for a translated game, the English path otherwise. */
export function lpath(p, code = env.lang.code, gamesInLang = env.langGames) {
  if (code === 'en') return p;
  const m = p.match(/^\/([a-z0-9-]+)\/$/);
  if (p === '/' || p === '/all-games/' || /^\/[a-z0-9-]+-games\/$/.test(p) || (m && gamesInLang.has(m[1]))) return '/' + code + p;
  return p;
}

/** Internal link in the current language (lpath + preview handling). */
export function lu(p) { return u(lpath(p)); }
