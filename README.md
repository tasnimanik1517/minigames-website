# MiniGames.website

Static site for https://minigames.website, deployed on Cloudflare Pages.

- `npm run build` builds the site into `dist/` (Cloudflare Pages output directory).
- `npm run images` renders cover art (tiles, social cards, Pinterest pins) and the game logos + site thumbnail (`public/`).
- `npm run check` builds, then runs gameplay, console-error and Core Web Vitals checks in headless Chromium.
- `npm run seo` builds and runs `tools/seo-check.mjs` on every page in every language: titles up to 60 characters, descriptions under 165, no duplicates, one `<h1>`, a canonical link, hreflang links and sitemap URLs that point to real indexable pages. `npm run check` runs it too. Run it before adding a language.
- `worker.js` is the site Worker: it serves `dist/` as before and adds `GET /api/craft?a=&b=` (AI crafting results for Endless Craft, via Groq). It needs the `GROQ_API_KEY` secret set in the Cloudflare dashboard; without it the endpoint returns 503 and the site works exactly as before.
- Online play with a friend: `worker.js` also serves `/api/room/<game>/<CODE>` (a WebSocket). Each room is a `GameRoom` Durable Object (SQLite-backed, so it runs on the Workers Free plan) that seats the players, relays their moves and keeps the moves of the current game, so a reload rejoins. The client is `MG.online()` in `sdk/mg.js`; Tic Tac Toe, Tic Tac Toe 4x4, Four in a Row, Rock Paper Scissors, Ludo and Bridge & Italian use it. Bridge & Italian (`engines/cards`) seats up to 4 people: the first player deals and runs the computer seats, and each hand goes only to its owner with `api.sendTo(seat, d)` (the room replays such a move only to that seat and its sender). Add a game's slug to `ONLINE_GAMES` in `worker.js` when you give it an online mode.
- Voice chat in online games: `MG.voice(net, { root })` in `sdk/mg.js` adds a voice chat button for the players of an online room (Ludo and Bridge & Italian use it; up to 6 players). Voice goes straight between the players' browsers (WebRTC, Opus with echo cancelling and loss repair); the room only passes on the short set-up messages (`sig`) and never stores them. `/api/ice` tells the browsers which servers help them connect: free public STUN by default. To add Cloudflare's TURN relay for networks that block a direct link, create a TURN key in the Cloudflare dashboard (Realtime > TURN Server) and set the Worker secrets `TURN_KEY_ID` and `TURN_KEY_API_TOKEN`. Cloudflare's TURN is free for the first 1,000 GB, then billed per GB.
- Invite links: online games share `/<lang>/<game>/join/<CODE>`. The Worker answers that address with a small page whose link preview (`og:url`) points back to the invite itself and which then opens the game with `?room=CODE`. Messenger and Facebook open the `og:url` of a pasted link, and the game page's own `og:url` has no room in it, so a plain `?room=` link pasted into Messenger lost the room.
- In-app browsers (Messenger, Facebook, Instagram, TikTok and others): the game plays as usual, but voice chat does not work there. `MG.voice` then shows a short note with "Open in Chrome" on Android (an `intent://` link) or the steps for iPhone, plus Copy link. The link carries `pid=` so the player keeps the same seat in the real browser.
- App: the site is an installable web app (`manifest.webmanifest`, `/sw.js` from `src/scripts/sw.js`). The service worker loads pages from the network first and keeps a copy for offline play; hashed files and images are served from its cache; `/api/`, invite links and rooms are never cached. `site.js` shows an "Install" bar at most twice (Android: the browser's install prompt; iPhone: Add to Home Screen steps), never on game pages or inside in-app browsers. The installed app opens `/?source=app`, which goes to the language the person last chose in the language list, or else the first language of their phone that the site has, or English. Browsers do not allow an app to install itself without the person's tap.

## Languages
The site is in English plus 30 languages (`src/languages.mjs`): 15 went live on 2026-12-11 and 15 go live on 2027-01-11. Translations live in `i18n/` (see `i18n/README.md`); each language has its own URLs (`/es/ludo/`), hreflang links, `<html lang>` and sitemap (`/sitemap.xml` is an index of `/sitemap-<code>.xml`). Text inside the games is translated in the browser from `i18n/<code>/ingame.json`.

- `.github/workflows/daily-release.yml` runs every day at 00:05 Dhaka time. When a game or a language is due, it pushes an empty commit to `main` so Cloudflare rebuilds, then sends the new pages to IndexNow.
- `.github/workflows/indexnow.yml` sends changed pages to IndexNow (Bing, Yandex, Seznam, Naver, Yep) after each push to `main`. Run it by hand with `all` to send every page.
- `worker.js` answers 410 Gone for URLs that are not pages of this site (the old owner's URLs in Search Console).

## Adding a game
1. `engines/<engine>/<engine>.js` + `.css`: the game, built on the shared SDK in `sdk/` (scores, sound, pause, ad breaks).
2. `games/<slug>/meta.json`: title, SEO title, description, categories, controls and the page sections written for this game.
3. Cover art in `tools/covers.mjs` (every game gets its own art direction), then `npm run images`.
4. `npm run check`, review the thumbnail sheet in `review/`, then commit.
