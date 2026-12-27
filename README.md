# Hanzi — HSK Mandarin

A simple offline-ready PWA for HSK 1–6 pinyin flashcards. Read the hanzi, type its pinyin, and press Enter to check.

**Author:** [ayamoa](https://github.com/ayamoa)

## Features

- **Lenient pinyin** — tones, spaces, and hyphens are optional; one small typo is accepted and marked “Close enough”.
- **Listen** — reads the current hanzi aloud with a Chinese voice when available.
- **Review missed words** — retry only the words missed or revealed at the end of a session.
- **Saved progress** — mastered words, the selected mode, and unlocked levels are stored on the device.
- **Offline PWA** — installable as an app and works offline after the first load.

## Data

The HSK 3.0 (2026) vocabulary data comes from [ayamoa/HSK3.0-vocab](https://github.com/ayamoa/HSK3.0-vocab). Download the six JSON files:

- [HSK1.json](https://raw.githubusercontent.com/ayamoa/HSK3.0-vocab/main/JSON/HSK1.json) — 300 words
- [HSK2.json](https://raw.githubusercontent.com/ayamoa/HSK3.0-vocab/main/JSON/HSK2.json) — 204 words
- [HSK3.json](https://raw.githubusercontent.com/ayamoa/HSK3.0-vocab/main/JSON/HSK3.json) — 500 words
- [HSK4.json](https://raw.githubusercontent.com/ayamoa/HSK3.0-vocab/main/JSON/HSK4.json) — 1,019 words
- [HSK5.json](https://raw.githubusercontent.com/ayamoa/HSK3.0-vocab/main/JSON/HSK5.json) — 1,577 words
- [HSK6.json](https://raw.githubusercontent.com/ayamoa/HSK3.0-vocab/main/JSON/HSK6.json) — 1,800 words

Total: **5,400 words**. Each file contains the new words for that level; HSK 7–9 are not included. The full set is also available in the [JSON folder](https://github.com/ayamoa/HSK3.0-vocab/tree/main/JSON).

## Install

Open the hosted site over HTTPS. This is a web app, not an App Store or Google Play download.

- **Web:** In Chrome or Edge, click the install icon in the address bar.
- **Android:** In Chrome, open the menu and choose **Install app** or **Add to Home screen**.
- **iOS:** In Safari, tap **Share** and choose **Add to Home Screen**.

## Notes

- Progress is stored locally in the browser; no account, cookies, analytics, or external font requests are used.
- On iPhone, Safari and the home-screen app can have separate storage, so progress may not transfer between them.
- Session statistics such as the streak and first-try score reset when a new session starts.
