# Project: FitnessAgent

## Overview
FitnessAgent is a workout generator, planner, and logger for my iPhone. It creates
personalized plans and tracks progress over time.

## Tech stack
- A Progressive Web App (PWA): plain HTML, CSS, and JavaScript. No frameworks,
  no build step, no npm packages.
- Installed on the iPhone via Safari → Share → Add to Home Screen; must look and
  feel like a native iOS app.
- Data stays on the phone in `localStorage` (via `js/store.js`). No accounts or server.

## Commands
- Run locally: `python -m http.server 8000`, then open http://localhost:8000
- Test on iPhone (same Wi-Fi): open `http://<PC's IP>:8000` in Safari
  (find the IP with `ipconfig`). Offline mode only works over HTTPS (GitHub Pages).
- Deploy: `git push` to `master`. GitHub Pages publishes it to
  https://mikeford0.github.io/FitnessAgent/ in about a minute.
  Bump `CACHE_VERSION` in `sw.js` first, or installed phones keep the old version.

## Architecture
- `index.html`: all screens; each tab is a `<section class="tab">`
- `css/style.css`: iOS dark-mode styling (colors in `:root`)
- `js/store.js`: saving/loading data and unit conversion
- `js/app.js`: tabs, log, settings
- `sw.js`: service worker for offline use
- `manifest.json`, `icons/`: Home Screen app name and icon

## Conventions
- Keep code as simple and readable as possible.
- Look and feel of a native iOS app, dark mode: system font, iOS system colors,
  large titles, grouped lists, bottom tab bar, respect safe areas.
- Units: store weights in kg and distances in km; convert to the user's
  chosen display unit (lb/mi or kg/km) only when displaying.
- When adding or renaming a file, add it to `FILES` in `sw.js` and bump `CACHE_VERSION`.
- Insert user-typed text with `textContent`, never `innerHTML`.

## Workflow
- This folder is the git repo for the app.
- Before deleting or overwriting any file, tell me what will change.

## How to talk to me
- I'm learning; when explaining a concept, include a short example.
- Keep answers brief unless I ask for more detail.

(The CLAUDE.md tutorial lessons are in TUTORIAL.md.)
