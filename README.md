# Hanzi — HSK Mandarin

A static flashcard app for Mandarin vocabulary (HSK 1–6): read the hanzi, type the pinyin, track progress locally, and study offline.

## Learning features

- **Lenient pinyin checking.** Tone marks are optional, as are spaces, apostrophes and hyphens; `v` and `u:` work for `ü`, and tone numbers are accepted. Longer answers (4+ letters) also accept one small typo, shown as a “Close enough” badge. Short syllables remain strict.
- **Optional pinyin parts.** Deck entries such as `méi(yǒu)` and `shú/shóu` accept either listed form.
- **Listen.** A speaker button reads the current hanzi with the browser’s `zh-CN` speech synthesis when the device supports it (an installed Chinese voice is required on some systems). The button stays hidden otherwise.
- **Review missed words.** A session summary offers a focused replay of anything missed or revealed.

## Run locally

```bash
python3 server.py 8123
```

Then open `http://127.0.0.1:8123/`. The service worker and PWA installation also work on `localhost` / `127.0.0.1` (secure context).

## Deploy to GitHub Pages

No build step is required; everything is static.

```bash
git init
git add .
git commit -m "Hanzi"
git branch -M main
git remote add origin https://github.com/<account>/<repo>.git
git push -u origin main
```

Then on GitHub: **Settings → Pages → Build and deployment → Deploy from a branch**, select the `main` branch and the root (`/`) folder. The app will be available at `https://<account>.github.io/<repo>/` (or at the root if the repository is called `<account>.github.io`).

- All paths are relative: the site works from a GitHub Pages subfolder.
- `server.py` is not executed by GitHub Pages; it is only for local testing.
- `.nojekyll` avoids unnecessary Jekyll processing.
- `.ux-verify/` (test harness and screenshots) is excluded via `.gitignore` and should not be published.
- The site contains no cookies, no analytics, and no requests to Google Fonts: Inter is self-hosted in `fonts/`.

## Install on iPhone

1. Open the GitHub Pages URL (HTTPS) in Safari.
2. Share → **Add to Home Screen**.
3. Launch the app from the icon: it opens in standalone mode (no address bar) and works offline after the first full load.

The app does not need a Node server: GitHub Pages is enough.

Installing the PWA on iPhone requires an HTTPS URL, which GitHub Pages provides. Testing over a local network via `http://<mac-ip>:8123/` does not allow the service worker to activate on the phone (insecure context) and does not reproduce installation conditions.

## Progress and cookies

- No cookies are used.
- Progress (unlocked levels) is stored only in `localStorage` under the key `hsk_flashcards_v3` on the device.
- No cookie banner is required as long as no tracker or analytics tool is added.
- Verify on iPhone: the `localStorage` of an app installed on the home screen can be separate from Safari's storage. Progress made in Safari may therefore not appear in the installed app. A simple progress export/import is the no-backend solution.

## Updating the app

After changing `style.css`, `app.js`, or the data:

1. bump `?v=12` to the next version (for example `?v=13`) in `index.html` (CSS and script);
2. in `sw.js`, update `VERSION` and the matching versioned URLs in `PRECACHE_PATHS`.

The service worker is network-first with an offline cache fallback; old caches are removed on activation. If an iPhone update looks stale, close and reopen the app.

## PWA files

- `manifest.json` — name, icons, `start_url`, `standalone` display, colors.
- `sw.js` — precache of the app, the six datasets, icons, and fonts.
- `icons/` — 192, 512, maskable 512, and `apple-touch-icon` 180 icons.
- `fonts/` — self-hosted Inter (OFL license in `fonts/OFL.txt`).
- `index.html` — iOS metadata, `viewport-fit=cover`, manifest, Apple icon, and font preload.

## Verification performed

Automated Chromium/Playwright tests (desktop and mobile emulation, including a `/repo/` subpath):

- valid manifest with no installability errors;
- active service worker with 18 precached resources;
- offline reload and playable offline games on all six levels;
- no external requests, no cookies, no console errors;
- 0 axe accessibility violations on the menu, setup, game, and end screens;
- no horizontal overflow at 320 px;
- pinyin tolerance cases: tone/space/apostrophe/uppercase variants, one-typo answers, short strict answers, all 5,400 deck entries, and optional parenthetical/slash forms;
- the Listen button is reachable and reads the current hanzi through a stubbed `speechSynthesis`.

Known limitation: installation on a physical iPhone and the separate storage behavior between Safari and the home-screen app could not be tested here. Confirm on your phone after deployment.

## Font license

Inter is distributed under the SIL Open Font License 1.1; see `fonts/OFL.txt`.
