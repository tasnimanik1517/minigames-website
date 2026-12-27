import { site } from './site.mjs';
import { esc, u, lu, lpath, t, base, env, jsonld, fmtDate } from './lib.mjs';
export { u as urlFor } from './lib.mjs';

/* Every page is rendered for one language at a time. The build sets env.lang / env.ui / env.langGames
 * and passes a ctx whose games, categories and titles are already in that language (English text for
 * English, the translation in i18n/<code>/ for the others). */

/* ------------------------------------------------------------------ icons */
const I = {
  search: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>',
  close: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  moon: '<svg class="i-moon" viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M20.5 14.6A8.5 8.5 0 0 1 9.4 3.5a8.5 8.5 0 1 0 11.1 11.1Z"/></svg>',
  sun: '<svg class="i-sun" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4.2" fill="currentColor"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/></svg>',
  expand: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
  share: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12M7.5 7.5 12 3l4.5 4.5"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>',
  chevron: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>',
  chevronLeft: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 6-6 6 6 6"/></svg>',
  play: '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M8 5.6v12.8a1 1 0 0 0 1.5.86l10.2-6.4a1 1 0 0 0 0-1.72L9.5 4.74A1 1 0 0 0 8 5.6Z"/></svg>',
  dice: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="4.5"/><circle cx="8.5" cy="8.5" r="1.4" fill="currentColor" stroke="none"/><circle cx="15.5" cy="15.5" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/></svg>',
  bolt: '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M13.5 2 4 13.5h6.5L9.5 22 20 9.5h-6.6L13.5 2Z"/></svg>',
  shield: '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M12 2 4 5v6.5c0 5 3.4 9 8 10.5 4.6-1.5 8-5.5 8-10.5V5l-8-3Zm-1.2 13.6-3.5-3.5 1.4-1.4 2.1 2.1 4.6-4.6 1.4 1.4-6 6Z"/></svg>',
  phone: '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M8 2h8a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Zm0 3v13h8V5H8Zm4 14.2a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z"/></svg>',
  user: '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9Zm0 2c-4.4 0-8 2.2-8 5v2h16v-2c0-2.8-3.6-5-8-5Z"/></svg>',
  friends: '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M8 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm8 0a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM2 20c0-3.3 2.7-6 6-6 1.6 0 3 .6 4 1.6A5.9 5.9 0 0 1 16 14c3.3 0 6 2.7 6 6v1H2v-1Z"/></svg>',
  globe: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.6 3.8 5.6 3.8 9s-1.2 6.4-3.8 9c-2.6-2.6-3.8-5.6-3.8-9S9.4 5.6 12 3Z"/></svg>',
};

export function logo() {
  return `<svg class="logo-mark" viewBox="0 0 32 32" width="32" height="32" aria-hidden="true">
<rect width="32" height="32" rx="9" fill="var(--brand)"/>
<rect x="6.5" y="6.5" width="8.5" height="8.5" rx="2.6" fill="#fff"/>
<rect x="17" y="6.5" width="8.5" height="8.5" rx="2.6" fill="#fff" fill-opacity=".6"/>
<rect x="6.5" y="17" width="8.5" height="8.5" rx="2.6" fill="#fff" fill-opacity=".6"/>
<path d="M18.4 18.2v6.6a.9.9 0 0 0 1.35.78l5.5-3.3a.9.9 0 0 0 0-1.56l-5.5-3.3a.9.9 0 0 0-1.35.78Z" fill="var(--accent)"/>
</svg><span class="logo-word">MiniGames<span>.website</span></span>`;
}


/* ------------------------------------------------------------------ language helpers */
let C = null; // the ctx of the page being rendered (set by every page function)
const isEn = () => env.lang.code === 'en';
function catOf(slug) { return C.catBy[slug]; }
function catName(c) { return c.name; }
function catGames(c) { return c.games; }

/** <link rel="alternate" hreflang> set for a page. `alt` is a list of { hreflang, path }. */
function alternates(alt) {
  if (!alt || alt.length < 2) return '';
  const en = alt.find(a => a.hreflang === 'en');
  return alt.map(a => `<link rel="alternate" hreflang="${a.hreflang}" href="${site.url}${a.path}">`).join('\n')
    + (en ? `\n<link rel="alternate" hreflang="x-default" href="${site.url}${en.path}">` : '') + '\n';
}

/* The installed app opens at /?source=app. There it goes to the language the person chose on the site
 * before, or else to the first language in their phone's settings that the site has; English otherwise.
 * Only the app start does this: people and search engines who open the home page stay on it. */
function appLangScript(langs) {
  const list = langs.filter(l => l.code !== 'en').map(l => [l.code, l.hreflang.toLowerCase()]);
  return `(function(){try{if(!/[?&]source=app/.test(location.search))return;var L=${JSON.stringify(list)},c=null;
try{c=JSON.parse(localStorage.getItem('mg:lang'))}catch(e){}
if(!c){var n=navigator.languages&&navigator.languages.length?navigator.languages:[navigator.language||''];
for(var i=0;i<n.length&&!c;i++){var x=String(n[i]).toLowerCase(),p=x.split('-')[0];if(p==='en'){c='en';break}
for(var j=0;j<L.length;j++)if(L[j][1]===x){c=L[j][0];break}
for(j=0;j<L.length&&!c;j++)if(L[j][0]===p||L[j][1].split('-')[0]===p)c=L[j][0]}}
for(var k=0;k<L.length;k++)if(L[k][0]===c){location.replace('/'+c+'/');return}}catch(e){}})();`;
}

/* ------------------------------------------------------------------ head */
/* Search results show about 60 characters of a title. When the page's own title already fills that, the
 * " | MiniGames.website" ending is left off, so the words people search for are the ones that stay visible
 * (Google shows the site name above the result anyway). */
const TITLE_MAX = 60;
export function fitTitle(title) {
  const tail = ' | ' + site.name;
  return [...title].length > TITLE_MAX && title.endsWith(tail) ? title.slice(0, -tail.length) : title;
}

/* Facebook reads og:locale only as language_TERRITORY, from its own list of locales ("bn" alone is not
 * on it). A new language needs a line here; tools/seo-check.mjs fails without one. */
const OG_LOCALES = {
  en: 'en_US', bn: 'bn_IN', hi: 'hi_IN', pt: 'pt_BR', es: 'es_ES', ja: 'ja_JP', id: 'id_ID', ar: 'ar_AR',
  tr: 'tr_TR', ru: 'ru_RU', fr: 'fr_FR', de: 'de_DE', vi: 'vi_VN', ur: 'ur_PK', it: 'it_IT', pl: 'pl_PL',
  th: 'th_TH', ko: 'ko_KR', fa: 'fa_IR', zh: 'zh_CN', 'zh-tw': 'zh_TW', nl: 'nl_NL', uk: 'uk_UA', ms: 'ms_MY',
  ro: 'ro_RO', cs: 'cs_CZ', el: 'el_GR', hu: 'hu_HU', sv: 'sv_SE', fi: 'fi_FI', da: 'da_DK',
};

export function head(p) {
  const canonical = site.url + (p.path || '/');
  const og = p.ogImage || site.url + '/og-default.jpg';
  const robots = p.noindex ? 'noindex, follow' : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';
  const L = env.lang;
  return `<!doctype html>
<html lang="${L.hreflang}"${L.dir ? ` dir="${L.dir}"` : ''}${isEn() ? '' : ` data-l="${L.code}"`}${env.preview ? ` data-base="${base()}" data-preview="1"` : ''}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(fitTitle(p.title))}</title>
<meta name="description" content="${esc(p.description)}">
<meta name="robots" content="${robots}">${p.noCanonical ? '' : `
<link rel="canonical" href="${canonical}">`}
${p.noindex ? '' : alternates(p.alternates)}${p.invite ? `<meta name="mg:invite-title" content="${esc(p.invite.inviteTitle)}">
<meta name="mg:invite-text" content="${esc(p.invite.inviteText)}">
` : ''}<meta name="p:domain_verify" content="23fe3549e74ba12234c8f6850047ac23">
<meta name="theme-color" content="#F3F4F8" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#10121C" media="(prefers-color-scheme: dark)">
<link rel="icon" href="${u('/favicon.ico')}" sizes="32x32">
<link rel="icon" href="${u('/icon.svg')}" type="image/svg+xml">
<link rel="apple-touch-icon" href="${u('/apple-touch-icon.png')}">
<link rel="manifest" href="${u('/manifest.webmanifest')}">${isEn() ? `
<link rel="alternate" type="application/rss+xml" title="${esc(site.name)} – new games" href="${site.url}/feed.xml">` : ''}${isEn() && (p.path || '/') === '/' && C && C.languages.length > 1 ? `
<script>${appLangScript(C.languages)}</script>` : ''}
<meta property="og:site_name" content="${esc(site.name)}">
<meta property="og:type" content="${p.ogType || 'website'}">
<meta property="og:title" content="${esc(p.ogTitle || p.title)}">
<meta property="og:description" content="${esc(p.description)}">
${p.noCanonical ? '' : `<meta property="og:url" content="${canonical}">`}
<meta property="og:image" content="${og}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(p.ogAlt || p.ogTitle || p.title)}">
<meta property="og:locale" content="${OG_LOCALES[L.code]}">
${p.published ? `<meta property="article:published_time" content="${p.published}">\n<meta property="article:modified_time" content="${p.modified || p.published}">\n` : ''}<meta name="twitter:card" content="summary_large_image">
<style>${p.css}</style>
${p.preload || ''}${env.preview ? '' : `<script type="speculationrules">{"prefetch":[{"where":{"and":[{"href_matches":"/*"},{"not":{"href_matches":"/cdn-cgi/*"}}]},"eagerness":"moderate"}]}</script>\n`}${(p.jsonld || []).map(jsonld).join('\n')}
</head>`;
}

/* ------------------------------------------------------------------ header / footer */
export function header({ cats = true, active = '' } = {}) {
  return `<a class="skip" href="#main">${esc(t('skip'))}</a>
<header class="site-header">
  <div class="wrap header-row">
    <a class="logo" href="${lu('/')}" aria-label="${esc(t('home_aria', { site: site.name }))}">${logo()}</a>
    <form class="search" role="search" action="${lu('/all-games/')}" method="get" autocomplete="off">
      <label class="sr" for="q">${esc(t('search_label'))}</label>
      <span class="search-icon">${I.search}</span>
      <input id="q" name="q" type="search" placeholder="${esc(t('search_label'))}" enterkeyhint="search" spellcheck="false" aria-controls="search-results" aria-expanded="false" aria-autocomplete="list">
      <button class="search-close icon-btn" type="button" aria-label="${esc(t('search_close'))}">${I.close}</button>
      <div class="search-results" id="search-results" role="listbox" aria-label="${esc(t('search_results'))}" hidden></div>
    </form>
    <div class="header-actions">
      <button class="icon-btn search-open" type="button" aria-label="${esc(t('search_label'))}">${I.search}</button>
${C.languages.length > 1 ? `      <a class="icon-btn lang-open" href="#languages" aria-label="${esc(t('footer_language'))}: ${esc(env.lang.name || 'English')}">${I.globe}</a>
` : ''}    </div>
  </div>
</header>
${cats ? catNav(active) : ''}`;
}

export function catNav(active) {
  const list = C.cats.filter(c => c.count >= site.minNavCategory || c.slug === active);
  return `<nav class="cats" aria-label="${esc(t('cats_aria'))}"><div class="wrap cats-row">
<a class="chip${active === 'home' ? ' is-active' : ''}" href="${lu('/')}"${active === 'home' ? ' aria-current="page"' : ''}>${esc(t('all_games'))}</a>
${list.map(c => `<a class="chip${active === c.slug ? ' is-active' : ''}" href="${lu('/' + c.slug + '-games/')}" style="--cc:${c.color}"${active === c.slug ? ' aria-current="page"' : ''}><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="${c.icon}"/></svg>${esc(catName(c))}</a>`).join('\n')}
</div></nav>`;
}

/** Language list: each language links to this same page in that language (or its home page when the
 * page has no version there). `alt` is the page's hreflang set. */
function languageNav(alt) {
  if (C.languages.length < 2) return '';
  const byLang = Object.fromEntries((alt || []).map(a => [a.hreflang, a.path]));
  return `<nav class="footer-langs" id="languages" aria-label="${esc(t('footer_language'))}"><h2>${I.globe}${esc(t('footer_language'))}</h2><ul>${C.languages.map(l => {
    const path = byLang[l.hreflang] || (l.code === 'en' ? '/' : '/' + l.code + '/');
    const cur = l.code === env.lang.code;
    return `<li><a href="${u(path)}" hreflang="${l.hreflang}" lang="${l.hreflang}"${cur ? ' aria-current="true"' : ''}>${esc(l.name)}</a></li>`;
  }).join('')}</ul></nav>`;
}

export function footer(alt) {
  const list = C.cats.filter(c => c.count >= site.minNavCategory);
  return `<footer class="site-footer">
  <div class="wrap footer-grid">
    <div class="footer-brand">
      <a class="logo" href="${lu('/')}" aria-label="${esc(t('home_aria', { site: site.name }))}">${logo()}</a>
      <p>${esc(t('footer_about', { site: site.name }))}</p>
    </div>
    <nav aria-label="${esc(t('footer_categories'))}"><h2>${esc(t('footer_categories'))}</h2><ul>${list.map(c => `<li><a href="${lu('/' + c.slug + '-games/')}">${esc(catGames(c))}</a></li>`).join('')}<li><a href="${lu('/all-games/')}">${esc(t('all_games'))}</a></li></ul></nav>
    <nav aria-label="${esc(t('site_nav'))}"><h2>${esc(site.shortName)}</h2><ul>
      <li><a href="${u('/about/')}">${esc(t('about'))}</a></li>
      <li><a href="${u('/contact/')}">${esc(t('contact'))}</a></li>
      <li><a href="${u('/privacy-policy/')}">${esc(t('privacy'))}</a></li>
      <li><a href="${u('/terms/')}">${esc(t('terms'))}</a></li>
    </ul></nav>
  </div>
${C.languages.length > 1 ? `  <div class="wrap">${languageNav(alt)}</div>
` : ''}  <div class="wrap footer-base"><p>&copy; ${new Date().getUTCFullYear()} ${esc(site.name)}</p></div>
</footer>`;
}

/* ------------------------------------------------------------------ tiles */
function catLabel(g) { const c = catOf(g.categories[0]); return c ? catName(c) : ''; }
function playersLabel(g) { return g.players === '1' ? t('players_1') : t('players_n', { n: g.players }); }

export function picture(g, { sizes = '(min-width: 1280px) 200px, (min-width: 860px) 23vw, (min-width: 560px) 31vw, 46vw', eager = false, priority = false, cls = '' } = {}) {
  const b = '/' + g.slug + '/';
  return `<picture>
<source type="image/avif" srcset="${u(b + 'thumb-400.avif')} 400w, ${u(b + 'thumb-800.avif')} 800w" sizes="${sizes}">
<img${cls ? ` class="${cls}"` : ''} src="${u(b + 'thumb-400.webp')}" srcset="${u(b + 'thumb-400.webp')} 400w, ${u(b + 'thumb-800.webp')} 800w" sizes="${sizes}" width="400" height="300" alt="" ${eager ? 'loading="eager"' : 'loading="lazy"'} decoding="async"${priority ? ' fetchpriority="high"' : ''}>
</picture>`;
}

export function tile(g, { eager = false, priority = false, sizes } = {}) {
  // "New" for 14 days. The page can be served long after the build, so site.js re-checks the date in the browser.
  const isNew = (Date.now() - Date.parse(g.added)) / 864e5 < 14;
  return `<a class="tile" href="${lu('/' + g.slug + '/')}" style="--tc:${g.color}" data-title="${esc(g.title.toLowerCase())}" data-tags="${esc(g.categories.join(' '))}">
<span class="tile-media">${picture(g, { eager, priority, sizes })}${isNew ? `<span class="badge" data-added="${g.added}">${esc(t('badge_new'))}</span>` : ''}</span>
<span class="tile-info"><span class="tile-title">${esc(g.shortTitle || g.title)}</span><span class="tile-meta">${esc(catLabel(g))} · ${g.players === '1' ? '1P' : g.players + 'P'}</span></span>
</a>`;
}

/* With only a few games the grid uses fewer, bigger columns on wide screens (see .grid.max-N in site.css),
 * so the image sizes hint changes with it. */
const capSizes = {
  3: '(min-width: 1320px) 420px, (min-width: 560px) 31vw, 46vw',
  4: '(min-width: 1320px) 315px, (min-width: 860px) 23vw, (min-width: 560px) 31vw, 46vw',
  5: '(min-width: 1320px) 250px, (min-width: 1100px) 19vw, (min-width: 860px) 23vw, (min-width: 560px) 31vw, 46vw',
};
export function grid(list, { eagerCount = 4, label = '', cls = '' } = {}) {
  const cap = list.length <= 5 ? Math.max(3, list.length) : 0;
  return `<div class="grid-wrap"><div class="grid${cap ? ' max-' + cap : ''}${cls ? ' ' + cls : ''}"${label ? ` aria-label="${esc(label)}"` : ''}>
${list.map((g, i) => tile(g, { eager: i < eagerCount, priority: i === 0, sizes: cap ? capSizes[cap] : undefined })).join('\n')}
</div></div>`;
}

export function adSlot(name) {
  if (!site.adsenseClient || !site.adSlots[name]) return '';
  return `<div class="ad-slot ad-${name}"><span class="ad-label">Advertisement</span><ins class="adsbygoogle" style="display:block" data-ad-client="${site.adsenseClient}" data-ad-slot="${site.adSlots[name]}" data-ad-format="auto" data-full-width-responsive="true"></ins></div>`;
}

function scripts(ctx) {
  // Strings the site script shows (search, share), for pages that are not in English.
  const strings = isEn() ? '' : `<script>window.MG_T=${JSON.stringify(Object.fromEntries(['search_none', 'search_count_1', 'search_count_n', 'link_copied', 'copy_prompt', 'badge_new', 'install_title', 'install_text', 'install_button', 'install_ios', 'install_close'].map(k => [k, t(k)]))).replace(/</g, '\\u003c')}</script>\n`;
  return `${strings}<script src="${u(ctx.assets.js)}" defer></script>
${site.adsenseClient ? `<script>window.MG_ADS=${JSON.stringify(site.adsenseClient)}</script>` : ''}`;
}

function breadcrumbs(items) {
  return {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: items.map(([name, p], i) => ({ '@type': 'ListItem', position: i + 1, name, item: site.url + p })),
  };
}

/* ------------------------------------------------------------------ pages */
export function pageHome(ctx) {
  C = ctx;
  const games = ctx.games;
  const popular = [...games].sort((a, b) => (b.featured - a.featured) || b.popularity - a.popularity);
  const fresh = [...games].sort((a, b) => b.added.localeCompare(a.added));
  const sectioned = games.length >= site.sectionedHomeAt;
  // The hero is the game to play online with friends (Ludo). A language without it shows the newest game
  // while it is new, otherwise the most played one.
  const online = games.find(g => g.online);
  const heroIsNew = (Date.now() - Date.parse(fresh[0].added)) / 864e5 < 14;
  const hero = online || (heroIsNew ? fresh[0] : popular[0]);
  const heroUrl = lu('/' + hero.slug + '/') + (online ? '#online' : ''); // #online opens the invite screen
  const heroCta = online ? online.online.cta : t('play_title', { title: hero.title });
  // Each game shows up once on the home page, so the shelves don't repeat each other
  const shown = new Set([hero]);
  const take = (list, n) => { const out = list.filter(g => !shown.has(g)).slice(0, n); out.forEach(g => shown.add(g)); return out; };
  const popularShelf = take(popular, sectioned ? 8 : 99);
  const friends = take(popular.filter(g => g.categories.includes('two-player')), 8);
  const freshShelf = take(fresh, 8);
  const first = hero;
  const catBy = ctx.catBy;
  const moods = [
    { cat: catBy['two-player'], emoji: '🤝', title: t('mood_friend'), sub: n => t('mood_friend_sub', { n }) },
    { cat: catBy.puzzle, emoji: '🧩', title: t('mood_brain'), sub: n => t('mood_brain_sub', { n }) },
    { cat: catBy.arcade, emoji: '⚡', title: t('mood_quick'), sub: n => t('mood_quick_sub', { n }) },
    catBy.word && catBy.word.count >= 3
      ? { cat: catBy.word, emoji: '🔤', title: t('mood_word'), sub: n => t('mood_word_sub', { n }) }
      : { cat: catBy.classic, emoji: '⭐', title: t('mood_classic'), sub: n => t('mood_classic_sub', { n }) },
  ].filter(m => m.cat && m.cat.count >= 3);
  const shelf = (id, title, list, more) => `<section class="wrap home-section" aria-labelledby="${id}-h">
    <div class="section-head"><h2 id="${id}-h">${esc(title)}</h2><span class="shelf-tools">${more ? `<a class="see-all" href="${lu(more)}">${esc(t('see_all'))} ${I.chevron}</a>` : ''}<button class="shelf-btn" type="button" data-dir="-1" aria-label="${esc(t('scroll_back', { title: isEn() ? title.toLowerCase() : title }))}" hidden>${I.chevronLeft}</button><button class="shelf-btn" type="button" data-dir="1" aria-label="${esc(t('scroll_forward', { title: isEn() ? title.toLowerCase() : title }))}" hidden>${I.chevron}</button></span></div>
    <div class="recent-row shelf">${list.map((g, i) => tile(g, { eager: id === 'popular' && i < 4, sizes: '(min-width: 1100px) 310px, (min-width: 560px) 34vw, 62vw' })).join('\n')}</div>
  </section>`;
  const T = s => ctx.titles[s] || s;
  const faq = [
    [t('home_faq_q1'), t('home_faq_a1', { a: T('snake'), b: T('tic-tac-toe') })],
    [t('home_faq_q2'), t('home_faq_a2')],
    [t('home_faq_q3'), t('home_faq_a3', { n: games.length })],
    ...(online ? [online.online.homeFaq] : []),
  ];
  const path = lpath('/');
  return `${head({
    css: ctx.css, path, alternates: ctx.alt('/'),
    title: t('home_title', { n: games.length }),
    ogTitle: t('home_og_title', { site: site.name }),
    description: t('home_description', { n: games.length, examples: ['snake', '2048', 'tic-tac-toe', 'dino-runner'].map(T).join(', ') }),
    preload: `<link rel="preload" as="image" type="image/avif" imagesrcset="${u('/' + first.slug + '/thumb-400.avif')} 400w, ${u('/' + first.slug + '/thumb-800.avif')} 800w" imagesizes="(min-width: 1100px) 600px, (min-width: 760px) 50vw, 92vw" fetchpriority="high">\n`,
    jsonld: [
      isEn()
        ? { '@context': 'https://schema.org', '@type': 'WebSite', '@id': site.url + '/#website', name: site.name, alternateName: ['MiniGames', 'Mini Games Website', 'minigames.website'], url: site.url + '/', inLanguage: 'en', publisher: { '@id': site.url + '/#org' } }
        : { '@context': 'https://schema.org', '@type': 'WebSite', '@id': site.url + path + '#website', name: site.name, url: site.url + path, inLanguage: env.lang.hreflang, publisher: { '@id': site.url + '/#org' } },
      { '@context': 'https://schema.org', '@type': 'Organization', '@id': site.url + '/#org', name: site.name, url: site.url + '/', logo: { '@type': 'ImageObject', url: site.url + '/icon-512.png', width: 512, height: 512 } },
      { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
    ],
  })}
<body class="page-home">
${header({ active: 'home' })}
<main id="main">
  <section class="hero" aria-labelledby="hero-h">
    <div class="wrap hero-grid">
      <div class="hero-text">
        <p class="hero-eyebrow">${esc(t('home_eyebrow', { n: games.length }))}</p>
        <h1 id="hero-h">${esc(t('home_h1_a'))} <span>${esc(t('home_h1_b'))}</span></h1>
        <p class="hero-sub">${esc(t('home_sub'))}</p>
        <div class="hero-actions">
          <a class="btn btn-primary" href="${heroUrl}">${online ? I.friends : I.play}<span>${esc(heroCta)}</span></a>
          <a class="btn btn-soft" href="${lu('/all-games/')}" data-surprise="${esc(games.map(g => g.slug).join(' '))}">${I.dice}<span>${esc(t('surprise'))}</span></a>
        </div>
        ${online ? `<p class="hero-note">${esc(online.online.sub)}</p>` : ''}
      </div>
      <a class="hero-card" href="${heroUrl}" style="--tc:${hero.color}" aria-label="${esc(heroCta)}">
        <span class="hero-card-media">${picture(hero, { eager: true, priority: true, sizes: '(min-width: 1100px) 600px, (min-width: 760px) 50vw, 92vw' })}</span>
        <span class="hero-card-label"><span class="hero-card-kicker">${esc(online ? hero.title : heroIsNew ? t('hero_new') : t('hero_popular'))}</span><span class="hero-card-title">${esc(online ? online.online.button : hero.title)}</span><span class="hero-card-play" aria-hidden="true">${I.play}</span></span>
      </a>
    </div>
  </section>
  <section class="wrap home-section recent" id="recent" hidden aria-labelledby="recent-h">
    <div class="section-head"><h2 id="recent-h">${esc(t('continue'))}</h2></div>
    <div class="recent-row shelf" id="recent-row"></div>
  </section>
  <script>${ctx.recentInline}</script>
  ${sectioned ? `<section class="wrap home-section" aria-labelledby="moods-h">
    <div class="section-head"><h2 id="moods-h">${esc(t('moods_h'))}</h2></div>
    <div class="moods">${moods.map(m => `<a class="mood" href="${lu('/' + m.cat.slug + '-games/')}" style="--cc:${m.cat.color}"><span class="mood-emoji" aria-hidden="true">${m.emoji}</span><span class="mood-text"><span class="mood-title">${esc(m.title)}</span><span class="mood-sub">${esc(m.sub(m.cat.count))}</span></span></a>`).join('')}</div>
  </section>` : ''}
  ${shelf('popular', sectioned ? t('popular') : t('all_games'), popularShelf, '/all-games/')}
  ${adSlot('home')}
  ${sectioned && friends.length >= 3 ? shelf('friends', t('play_friend'), friends, '/two-player-games/') : ''}
  ${sectioned && freshShelf.length >= 3 ? shelf('new', t('more_to_try'), freshShelf) : ''}
  <section class="wrap home-section home-all">
    <a class="btn btn-big" href="${lu('/all-games/')}">${esc(t('browse_all', { n: games.length }))} ${I.chevron}</a>
  </section>
  <section class="wrap home-section home-about">
    <p>${esc(t('home_about', { site: site.name }))} <a href="${u('/about/')}">${esc(t('home_about_link'))}</a></p>
  </section>
  <section class="wrap home-section home-faq" aria-labelledby="faq-h">
    <div class="section-head"><h2 id="faq-h">${esc(t('questions'))}</h2></div>
    <div class="faq">${faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</div>
  </section>
</main>
${footer(ctx.alt('/'))}
${scripts(ctx)}
</body>
</html>`;
}

export function pageCategory(ctx, cat) {
  C = ctx;
  const list = ctx.games.filter(g => g.categories.includes(cat.slug)).sort((a, b) => b.popularity - a.popularity);
  const p0 = '/' + cat.slug + '-games/';
  const path = lpath(p0);
  const alt = ctx.alt(p0);
  return `${head({
    css: ctx.css, path, alternates: alt,
    title: t('cat_title', { cat: cat.title, site: site.name }),
    description: cat.description,
    noindex: list.length < site.minIndexableCategory,
    jsonld: [breadcrumbs([[t('home'), lpath('/')], [catGames(cat), path]]), {
      '@context': 'https://schema.org', '@type': 'CollectionPage', name: catGames(cat), url: site.url + path, inLanguage: env.lang.hreflang,
      isPartOf: { '@id': site.url + lpath('/') + '#website' },
      mainEntity: { '@type': 'ItemList', itemListElement: list.map((g, i) => ({ '@type': 'ListItem', position: i + 1, url: site.url + lpath('/' + g.slug + '/'), name: g.title })) },
    }],
  })}
<body class="page-cat">
${header({ active: cat.slug })}
<main id="main">
  <section class="wrap page-head" style="--cc:${cat.color}">
    <h1>${esc(catGames(cat))}</h1>
    <p>${esc(cat.intro)}</p>
  </section>
  <section class="wrap" aria-label="${esc(catGames(cat))}">${grid(list, { eagerCount: 6 })}</section>
  ${adSlot('category')}
  <section class="wrap prose cat-about" aria-labelledby="cat-about-h">
    <h2 id="cat-about-h">${esc(t('cat_list_h'))}</h2>
    <ul>${list.map(g => `<li><a href="${lu('/' + g.slug + '/')}">${esc(g.title)}</a>: ${esc(g.description)}</li>`).join('')}</ul>
  </section>
</main>
${footer(alt)}
${scripts(ctx)}
</body>
</html>`;
}

export function pageAllGames(ctx) {
  C = ctx;
  const coll = new Intl.Collator(env.lang.hreflang);
  const list = [...ctx.games].sort((a, b) => coll.compare(a.title, b.title));
  const alt = ctx.alt('/all-games/');
  return `${head({
    css: ctx.css, path: lpath('/all-games/'), alternates: alt,
    title: t('all_title', { site: site.name }),
    description: t('all_description', { site: site.name }),
    jsonld: [breadcrumbs([[t('home'), lpath('/')], [t('all_games'), lpath('/all-games/')]])],
  })}
<body class="page-all">
${header({ active: '' })}
<main id="main">
  <section class="wrap page-head">
    <h1>${esc(t('all_games'))}</h1>
    <p id="all-count">${esc(t('all_count', { n: list.length }))}</p>
  </section>
  <section class="wrap" aria-label="${esc(t('all_games'))}">${grid(list, { eagerCount: 6 })}<p class="empty" id="no-results" hidden>${esc(t('no_results'))} <a href="${lu('/all-games/')}">${esc(t('show_all'))}</a></p></section>
</main>
${footer(alt)}
${scripts(ctx)}
</body>
</html>`;
}

/* In-text links written in meta.json and the translations: [[slug]] or [[slug|anchor text]] for a game,
 * [[cat:skill|skill games]] for a category. A link is only made when the target is live in this language,
 * so scheduled games appear as plain text until their release day (pages are rebuilt every release day). */
function rich(t0) {
  return esc(t0).replace(/\[\[(cat:)?([a-z0-9-]+)(?:\|([^\]]+))?\]\]/g, (m, isCat, slug, label) => {
    if (isCat) {
      const c = catOf(slug);
      const text = label || (c ? catGames(c) : slug);
      return c && c.count > 0 ? `<a href="${lu('/' + slug + '-games/')}">${text}</a>` : text;
    }
    const g = C.live.get(slug);
    const text = label || esc(g ? g.title : C.titles[slug] || slug);
    return g && g.slug !== env.currentGame ? `<a href="${lu('/' + slug + '/')}">${text}</a>` : text;
  });
}

function renderSection(sec, g) {
  const esc = rich; // every text field in a section may carry [[links]]
  const paras = (sec.p || []).map(t => `<p>${esc(t)}</p>`).join('');
  const after = !!(sec.dl || sec.table);
  let out = `<h2>${esc(sec.h)}</h2>`;
  if (!after) out += paras;
  if (sec.ol) out += `<ol>${sec.ol.map(t => `<li>${esc(t)}</li>`).join('')}</ol>`;
  if (sec.ul) out += `<ul>${sec.ul.map(t => `<li>${esc(t)}</li>`).join('')}</ul>`;
  if (sec.table) out += `<div class="table-wrap"><table><thead><tr>${sec.table.head.map(h => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${sec.table.rows.map(r => `<tr>${r.map((c, i) => i === 0 ? `<th scope="row">${esc(c)}</th>` : `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  if (sec.dl) out += `<dl class="defs">${sec.dl.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`;
  if (after) out += paras;
  if (sec.after) out += sec.after.map(t => `<p>${esc(t)}</p>`).join('');
  if (sec.controls) out += `<dl class="controls">${g.controls.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`;
  if (sec.faq) out += `<div class="faq">${sec.faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</div>`;
  return out;
}

export function pageGame(ctx, g) {
  C = ctx; env.currentGame = g.slug;
  const p0 = '/' + g.slug + '/';
  const path = lpath(p0);
  const alt = ctx.alt(p0);
  const primary = catOf(g.categories[0]);
  const [aw, ah] = g.aspect.split('/').map(s => +s.trim());
  const [mw, mh] = (g.aspectMobile || g.aspect).split('/').map(s => +s.trim());
  const related = ctx.related[g.slug];
  const shown = new Set(related.slice(0, 8).map(o => o.slug).concat(g.slug));
  const side = [...ctx.games].sort((a, b) => b.popularity - a.popularity).filter(o => !shown.has(o.slug)).slice(0, 8);
  // A game with an online mode shares a card about playing with friends, in the page's language.
  const og = site.url + '/' + g.slug + (g.online ? `/online-${env.lang.code}.jpg` : '/og.jpg');
  const plain = s => s.replace(/\[\[(?:cat:)?(?:[^\]|]+\|)?([^\]]+)\]\]/g, (m, x) => C.titles[x] || x);
  const faqItems = g.sections.flatMap(s => (s.faq || []).map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: plain(a) } })));
  const frameSrc = env.preview ? u(p0 + 'game.html') + (isEn() ? '' : '?hl=' + env.lang.code) : p0 + 'game' + (isEn() ? '' : '?hl=' + env.lang.code);
  const shareUrl = site.url + path;
  const others = alt.filter(a => a.hreflang !== env.lang.hreflang);
  // "1", "1–2", "1–4": the players range for the structured data (Ludo and Bridge seat four).
  const [minP, maxP = minP] = String(g.players).split(/[–-]/).map(n => +n.trim());
  // On a translated page the game's English name is a second name of the same game. (The "aka" search words
  // are not used here: many are other companies' trademarks, kept only for the site search.)
  const names = g.enTitle && g.enTitle !== g.title ? [g.enTitle] : [];
  return `${head({
    css: ctx.css, path, alternates: alt,
    title: t('game_title_suffix', { seo: g.seoTitle, site: site.name }),
    ogTitle: g.online ? g.online.cta : t('game_og_title', { title: g.title, site: site.name }),
    invite: g.online,
    description: g.description,
    ogImage: og, ogType: 'article', ogAlt: t('game_frame_title', { title: g.title }),
    published: g.added, modified: g.updated,
    jsonld: [
      breadcrumbs([[t('home'), lpath('/')], [catGames(primary), lpath('/' + primary.slug + '-games/')], [g.title, path]]),
      {
        '@context': 'https://schema.org', '@type': 'WebPage', '@id': site.url + path, url: site.url + path, name: g.seoTitle,
        description: g.description, inLanguage: env.lang.hreflang, isPartOf: { '@id': site.url + lpath('/') + '#website' },
        primaryImageOfPage: { '@type': 'ImageObject', url: og, width: 1200, height: 630 },
        datePublished: g.added, dateModified: g.updated,
        mainEntity: {
          '@type': g.online ? 'VideoGame' : 'Game', name: g.title, description: g.description, url: site.url + path, image: og,
          ...(names.length ? { alternateName: names } : {}),
          genre: g.categories.map(c => catOf(c)?.name).filter(Boolean),
          numberOfPlayers: { '@type': 'QuantitativeValue', minValue: minP, maxValue: maxP },
          inLanguage: env.lang.hreflang,
          ...(g.online ? {
            playMode: ['https://schema.org/SinglePlayer', 'https://schema.org/MultiPlayer'],
            gamePlatform: 'Web browser', applicationCategory: 'Game', operatingSystem: 'Any',
            featureList: g.online.sub.split(' · '),
            offers: { '@type': 'Offer', price: 0, priceCurrency: 'USD' },
            potentialAction: { '@type': 'PlayAction', name: g.online.button, target: site.url + path + '#online' },
          } : {}),
          isAccessibleForFree: true, publisher: { '@id': site.url + '/#org' },
        },
      },
      ...(faqItems.length ? [{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faqItems }] : []),
    ],
  })}
<body class="page-game">
${header({ cats: false })}
<main id="main">
  <div class="game-top">
    <div class="game-stage">
      <div class="game-frame" id="game-frame" style="--aw:${aw};--ah:${ah};--mw:${mw};--mh:${mh}" data-slug="${g.slug}" data-title="${esc(g.title)}" data-color="${g.color}">
        <iframe src="${frameSrc}" title="${esc(t('game_frame_title', { title: g.title }))}" allow="fullscreen; autoplay; gamepad; microphone" allowfullscreen loading="eager"></iframe>
        <button class="fs-exit" type="button" hidden>${I.close}<span>${esc(t('exit_fullscreen'))}</span></button>
      </div>
    </div>
    <div class="wrap game-bar">
      <div class="game-id">
        <img class="game-icon" src="${u(p0 + 'icon-96.webp')}" width="48" height="48" alt="" decoding="async">
        <div><h1>${esc(g.title)}</h1><p class="game-sub"><a href="${lu('/' + primary.slug + '-games/')}">${esc(catName(primary))}</a> · ${esc(playersLabel(g))} · ${esc(g.time)}</p></div>
      </div>
      <div class="game-actions">
        <button class="act" type="button" data-act="fullscreen" aria-label="${esc(t('fullscreen_aria'))}">${I.expand}<span>${esc(t('fullscreen'))}</span></button>
        <button class="act" type="button" data-act="share" aria-label="${esc(t('share_aria'))}">${I.share}<span>${esc(t('share'))}</span></button>
      </div>
    </div>${g.online ? `
    <div class="wrap"><a class="btn btn-primary play-online" href="#online">${I.friends}<span><b>${esc(g.online.button)}</b><small>${esc(g.online.sub)}</small></span></a></div>` : ''}
  </div>
  <section class="wrap more-row" aria-labelledby="more-h">
    <div class="section-head"><h2 id="more-h">${esc(t('more_games'))}</h2><a class="see-all" href="${lu('/all-games/')}">${esc(t('all_games'))} ${I.chevron}</a></div>
    <div class="recent-row">${related.slice(0, 8).map(r => tile(r)).join('\n')}</div>
  </section>
  <div class="wrap game-body">
  <article class="game-article prose">
    <nav class="crumbs" aria-label="${esc(t('breadcrumb'))}"><a href="${lu('/')}">${esc(t('home'))}</a>${I.chevron}<a href="${lu('/' + primary.slug + '-games/')}">${esc(catGames(primary))}</a>${I.chevron}<span aria-current="page">${esc(g.title)}</span></nav>
    <p class="lede">${rich(g.lede)}</p>
    ${g.sections.map((sec, i) => renderSection(sec, g) + (i === 1 ? adSlot('gameContent') : '')).join('\n    ')}
    <p class="updated">${esc(t('updated', { date: fmtDate(g.updated) }))}</p>
    ${others.length ? `<nav class="game-langs" aria-labelledby="game-langs-h"><h2 id="game-langs-h">${esc(t('other_languages'))}</h2><ul>${others.map(a => `<li><a href="${u(a.path)}" hreflang="${a.hreflang}" lang="${a.hreflang}" title="${esc(a.title)}">${esc(a.name)}</a></li>`).join('')}</ul></nav>` : ''}
  </article>
  <aside class="game-side" aria-labelledby="side-h">
    <div class="section-head"><h2 id="side-h">${esc(t('popular_side'))}</h2></div>
    <ul class="side-list">${side.map(o => `<li><a href="${lu('/' + o.slug + '/')}">${picture(o, { sizes: '112px' })}<span><span class="side-title">${esc(o.shortTitle || o.title)}</span><span class="side-meta">${esc(catLabel(o))} · ${esc(playersLabel(o))}</span></span></a></li>`).join('')}</ul>
    <a class="see-all side-all" href="${lu('/all-games/')}">${esc(t('all_n_games', { n: ctx.games.length }))} ${I.chevron}</a>
  </aside>
  </div>
  ${adSlot('gameBottom')}
</main>
${footer(alt)}
<div class="share-sheet" id="share-sheet" hidden>
  <div class="share-card" role="dialog" aria-modal="true" aria-labelledby="share-h">
    <h2 id="share-h">${esc(t('share_h', { title: g.title }))}</h2>
    <div class="share-links">
      <a data-net="whatsapp" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(t('share_text', { title: g.title }) + ': ' + shareUrl)}">WhatsApp</a>
      <a data-net="facebook" target="_blank" rel="noopener" href="https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}">Facebook</a>
      <a data-net="pinterest" target="_blank" rel="noopener" href="https://www.pinterest.com/pin/create/button/?url=${encodeURIComponent(shareUrl)}&amp;media=${encodeURIComponent(site.url + '/' + g.slug + '/pin.jpg')}&amp;description=${encodeURIComponent(t('share_pin', { title: g.title, tagline: g.tagline, site: site.name }))}">Pinterest</a>
      <a data-net="x" target="_blank" rel="noopener" href="https://x.com/intent/post?text=${encodeURIComponent(t('share_text', { title: g.title }))}&amp;url=${encodeURIComponent(shareUrl)}">X</a>
      <a data-net="telegram" target="_blank" rel="noopener" href="https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&amp;text=${encodeURIComponent(t('share_text', { title: g.title }))}">Telegram</a>
      <a data-net="reddit" target="_blank" rel="noopener" href="https://www.reddit.com/submit?url=${encodeURIComponent(shareUrl)}&amp;title=${encodeURIComponent(t('share_text', { title: g.title }))}">Reddit</a>
    </div>
    <button class="btn-copy" type="button" data-url="${shareUrl}">${esc(t('copy_link'))}</button>
    <button class="share-close icon-btn" type="button" aria-label="${esc(t('close'))}">${I.close}</button>
  </div>
</div>
${scripts(ctx)}
</body>
</html>`;
}

export function pageStatic(ctx, pg) {
  C = ctx;
  return `${head({ css: ctx.css, path: '/' + pg.slug + '/', title: pg.title + ' | ' + site.name, description: pg.description, jsonld: [breadcrumbs([['Home', '/'], [pg.h1, '/' + pg.slug + '/']])] })}
<body class="page-static">
${header({ cats: false })}
<main id="main" class="wrap prose static">
  <h1>${esc(pg.h1)}</h1>
  ${pg.body}
</main>
${footer()}
${scripts(ctx)}
</body>
</html>`;
}

export function page404(ctx) {
  C = ctx;
  const top = [...ctx.games].sort((a, b) => b.popularity - a.popularity).slice(0, 6);
  return `${head({ css: ctx.css, path: '/404', title: t('notfound_title', { site: site.name }), description: t('notfound_description'), noindex: true, noCanonical: true })}
<body class="page-404">
${header({ cats: false })}
<main id="main">
  <section class="wrap page-head"><h1>${esc(t('notfound_h1'))}</h1><p>${esc(t('notfound_sub'))}</p></section>
  <section class="wrap">${grid(top, { eagerCount: 6 })}</section>
</main>
${footer()}
${scripts(ctx)}
</body>
</html>`;
}

/* ------------------------------------------------------------------ game frame (iframe document) */
/* One frame per game, shared by every language: a page in another language loads it as game?hl=<code>.
 * The l10n script then loads /l10n/<code>.<hash>.js, which translates the game's buttons and messages. */
export function gameFrame(ctx, g, parts) {
  return `<!doctype html>
<html lang="en" data-slug="${g.slug}" data-aspect="${(([w, h]) => +(w / h).toFixed(3))(g.aspect.split('/').map(Number))}"${g.formerSlug ? ` data-former="${g.formerSlug}"` : ''}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex">
<title>${esc(g.title)}</title>
<link rel="canonical" href="${site.url}/${g.slug}/">
<style>${parts.css}</style>
${ctx.l10nLoader || ''}
</head>
<body>
<div id="game"></div>
<script>window.GAME_OPTIONS=${JSON.stringify(g.options || {})};</script>
<script>${parts.js}</script>
</body>
</html>`;
}
