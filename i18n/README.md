# Translations

The English site is built from `games/<slug>/meta.json` and `src/`. Every other language lives in
`i18n/<code>/` and goes live on its release date in `src/languages.mjs` (15 languages on 2026-12-11,
15 more on 2027-01-11). The pages of a language are at `/<code>/`, `/<code>/<slug>/`,
`/<code>/<category>-games/` and `/<code>/all-games/`; each page lists its other language versions
with hreflang, and each language has its own sitemap (`/sitemap-<code>.xml`).

```
i18n/en/ui.json              English site text (the source for every ui.json)
i18n/_source/ingame.json     English text inside the games (made by tools/i18n-strings.mjs)
i18n/<code>/ui.json          site text: header, footer, home page, categories, game page labels
i18n/<code>/ingame.json      text inside the games: { "English text": "translation" }
i18n/<code>/games/<slug>.json  one game page
```

Hangman, Word Guess, Endless Craft and Typing Speed Test stay English-only: they are played with
English words. Static pages (About, Contact, Privacy, Terms) stay in English.

Check a language with `node tools/i18n-check.mjs <code>`; `node build.mjs --all` builds every
language, released or not. A language is built only once it has its `ui.json` and at least 10 games.

## A game file

```json
{
  "title": "the name players in this language actually use for the game",
  "aka": ["6 to 10 search phrases people type in this language", "including other local names"],
  "seoTitle": "Title – main search phrase (60 characters or fewer)",
  "description": "Meta description, 150 characters or fewer, with the title and what you do.",
  "tagline": "One short line.",
  "time": "10–20 min",
  "lede": "Opening paragraph.",
  "controls": [["how", "what it does"], "... the same number and order as English"],
  "sections": ["... the same sections, in the same order and of the same kind as English"],
  "nameNote": "Which name was chosen and where it was confirmed (not shown on the site)."
}
```

`ludo.json` also has `online` (the same keys as in `games/ludo/meta.json`): the texts of its online mode on
the home page, the button under the game, the link preview card and the invite. `online.button` and
`online.sub` must read the same as those two texts in `ingame.json`, and the steps in the "online with
friends" section name the buttons exactly as `ingame.json` does. Then make the card:
`node tools/online-cards.mjs <code>` (without the texts or the card, the language is built
without the online extras).

Sections keep the English keys: `h` (heading), `p` (paragraphs), `ol`/`ul` (lists), `after`
(paragraphs below a list), `dl`
(pairs), `table` (`head` and `rows`), `faq` (question/answer pairs) and `"controls": true`
(the controls table is filled from `controls`). `[[slug]]` and `[[cat:slug|label]]` are links: keep
them exactly, translate only the label after `|`. `[[slug]]` with no label shows the game's name in
this language.

## How to write

- Write as a native speaker writing for players, not as a translation. Use the words players use,
  the usual terms for tap, board, level and score, and the common local name of each game.
- Find the real local name: the language's Wikipedia article, local forums and Reddit, app store
  listings and toy shops. If there are several, pick the one most people search for and put the
  others in `aka`. Where no local name exists, write the clearest description, not a literal
  word-for-word copy of the English name.
- The games were renamed away from trademarks (Tetris, Flappy Bird, Crossy Road, Space Invaders,
  Bubble Shooter, Fruit Ninja, Doodle Jump, Connect Four, Pong, Breakout). Never use a trademark as
  the title; it may appear only in `aka` and in the "Is this the official …?" answer, as in English.
- Keep every fact as in English: rules, points, numbers, modes, what the game can and cannot do.
  Do not add features. Keep Western digits (0–9), as the games show them.
- Keep the trademark answers ("Is this the official …?") in meaning.
- Key names: keep Space, Enter, Esc, WASD and letter keys; translate "arrow keys" and "button".
- No English left in the text apart from key names and brand names.
