// Languages of the site besides English. Each one goes live on its `release` date (Bangladesh time):
// before that date the build leaves out its pages, its sitemap, its hreflang links and its footer link.
// The daily release workflow (.github/workflows/daily-release.yml) rebuilds the site on release days.
//
// Chosen 2026-12-11 by likely audience for free browser games in the language (traffic of the big
// browser-game portals by country, whether people search for these games in their own language, and
// whether Google or Bing is used there). Dropped as not worth it: Indian regional languages and Filipino
// (searches happen in English or Hindi), Norwegian, Hebrew, the Baltic languages, African languages and
// other small languages with very few searches for these games.
//   code:     URL folder (/es/ludo/) and file folder in i18n/
//   hreflang: value for <link rel="alternate" hreflang> and <html lang>
//   dir:      'rtl' for right-to-left scripts
export const languages = [
  // Wave 1: live now
  { code: 'bn', hreflang: 'bn', name: 'বাংলা', english: 'Bengali', release: '2026-12-11' },
  { code: 'hi', hreflang: 'hi', name: 'हिन्दी', english: 'Hindi', release: '2026-12-11' },
  { code: 'pt', hreflang: 'pt-BR', name: 'Português', english: 'Portuguese (Brazil)', release: '2026-12-11' },
  { code: 'es', hreflang: 'es', name: 'Español', english: 'Spanish', release: '2026-12-11' },
  { code: 'ja', hreflang: 'ja', name: '日本語', english: 'Japanese', release: '2026-12-11' },
  { code: 'id', hreflang: 'id', name: 'Bahasa Indonesia', english: 'Indonesian', release: '2026-12-11' },
  { code: 'ar', hreflang: 'ar', name: 'العربية', english: 'Arabic', release: '2026-12-11', dir: 'rtl' },
  { code: 'tr', hreflang: 'tr', name: 'Türkçe', english: 'Turkish', release: '2026-12-11' },
  { code: 'ru', hreflang: 'ru', name: 'Русский', english: 'Russian', release: '2026-12-11' },
  { code: 'fr', hreflang: 'fr', name: 'Français', english: 'French', release: '2026-12-11' },
  { code: 'de', hreflang: 'de', name: 'Deutsch', english: 'German', release: '2026-12-11' },
  { code: 'vi', hreflang: 'vi', name: 'Tiếng Việt', english: 'Vietnamese', release: '2026-12-11' },
  { code: 'ur', hreflang: 'ur', name: 'اردو', english: 'Urdu', release: '2026-12-11', dir: 'rtl' },
  { code: 'it', hreflang: 'it', name: 'Italiano', english: 'Italian', release: '2026-12-11' },
  { code: 'pl', hreflang: 'pl', name: 'Polski', english: 'Polish', release: '2026-12-11' },
  // Wave 2: one month later
  { code: 'th', hreflang: 'th', name: 'ไทย', english: 'Thai', release: '2027-01-11' },
  { code: 'ko', hreflang: 'ko', name: '한국어', english: 'Korean', release: '2027-01-11' },
  { code: 'fa', hreflang: 'fa', name: 'فارسی', english: 'Persian', release: '2027-01-11', dir: 'rtl' },
  { code: 'zh', hreflang: 'zh-Hans', name: '简体中文', english: 'Chinese (Simplified)', release: '2027-01-11' },
  { code: 'zh-tw', hreflang: 'zh-Hant', name: '繁體中文', english: 'Chinese (Traditional, Taiwan)', release: '2027-01-11' },
  { code: 'nl', hreflang: 'nl', name: 'Nederlands', english: 'Dutch', release: '2027-01-11' },
  { code: 'uk', hreflang: 'uk', name: 'Українська', english: 'Ukrainian', release: '2027-01-11' },
  { code: 'ms', hreflang: 'ms', name: 'Bahasa Melayu', english: 'Malay', release: '2027-01-11' },
  { code: 'ro', hreflang: 'ro', name: 'Română', english: 'Romanian', release: '2027-01-11' },
  { code: 'cs', hreflang: 'cs', name: 'Čeština', english: 'Czech', release: '2027-01-11' },
  { code: 'el', hreflang: 'el', name: 'Ελληνικά', english: 'Greek', release: '2027-01-11' },
  { code: 'hu', hreflang: 'hu', name: 'Magyar', english: 'Hungarian', release: '2027-01-11' },
  { code: 'sv', hreflang: 'sv', name: 'Svenska', english: 'Swedish', release: '2027-01-11' },
  { code: 'fi', hreflang: 'fi', name: 'Suomi', english: 'Finnish', release: '2027-01-11' },
  { code: 'da', hreflang: 'da', name: 'Dansk', english: 'Danish', release: '2027-01-11' },
];

export const english = { code: 'en', hreflang: 'en', name: 'English', english: 'English', release: '2000-01-01' };

// Games that stay English-only: they are played with English words.
export const englishOnlyGames = ['hangman', 'word-guess', 'endless-craft', 'typing-speed-test'];
