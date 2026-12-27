# Project: FitnessAgent

## Overview
FitnessAgent is a powerlifting/bodybuilding program app for my iPhone. A setup
screen builds a program (compound lifts + accessories), each workout is logged,
and weights progress automatically based on history.

## Training logic (js/program.js)
- Main lifts: squat, bench, deadlift, OHP. Starting weights come from a recent
  heavy set via estimated 1RM (Epley), started at 90%.
- Barbell lifts: hit all target reps → add weight (beginner lower body +10 lb/5 kg,
  else +5 lb/2.5 kg). Miss twice in a row → drop 10%.
- Everything else (dumbbell, cable, machine): double progression within a rep
  range, then add weight.
- Weights round to plates: 5 lb / 2.5 kg steps.
- Each set has its own weight (`exercise.weights`; older saves lack it, so always
  read via `setWeights()`). Progression uses `judgeSets()`: a set lighter than the
  working weight counts as a miss. Progress uses the best set's e1RM.
- Sequence, not calendar: one 6-workout cycle (`ROTATION`): Legs A, Push A,
  Pull A, Legs B, Push B, Pull B. The user trains whenever; the next workout is
  the next in the cycle. Never 2 leg workouts within 3, no pressing twice in a row.
- Variety: a slot written as `["leg_curl", "seated_leg_curl"]` rotates each block
  (`program.block`, `slotVariant()`); options must share a pattern. Main lifts never
  rotate, and for powerlifting secondary lifts don't either (skill practice).
  No exercise twice in a cycle (before swaps). Push B's paused bench (not close-grip: wrists) gives
  bench a 2nd exposure per cycle (strength benefits from frequency). B days are `light: true`:
  accessories use `lightAccessory` reps, with progress saved under `id@light`.
- Many barbell/cable exercises have a dumbbell `alt` with the same movement
  pattern; `program.swaps[slotId] = true` means "use this block's variation's alt",
  offered on the Workout screen.
- Balance rules for shoulder health and avoiding muscular imbalances: per-cycle
  pulling ≥ pressing, rear-delt/rotator-cuff work every cycle, quads ≈ hamstrings.
  These are listed above `ROTATION` in program.js and enforced by
  `tests/check-balance.js` for every goal, block variation, and equipment option.
- 4-week blocks (`BLOCK_WEEKS`, `weekPlan()`): Volume (reps +3), Strength
  (standard), Heavy (reps −2, +1 set), Deload (half sets, 80% weight, no
  progression). A block "week" = one pass through the cycle (`program.week`); the
  UI calls it a "cycle" since it isn't a calendar week.
  Barbell weights are stored for the standard reps and converted per week via
  estimated 1RM. Deload sessions are excluded from Progress charts.
  Deloads are a setting (`program.deloads`): "always" (week 4, default for
  experienced) or "auto" (3-week blocks, default for beginners).
- Workout length: weeks 1–3 must estimate 60–90 min (`TARGET_MINUTES`); deload
  is shorter on purpose but ≤ 90. The
  estimate = warm-up + sets + rests + setup per exercise; days add accessories
  in priority order until they reach the goal's `targetMinutes` (bodybuilding 75,
  others 60). Also enforced by the check script.

## Evidence rules (from the Dec 2026 research review; keep changes consistent)
- Effort: every exercise shows reps-in-reserve (`EFFORT`): main 2–3, secondary
  1–3, accessories 0–2, deload 4+. Growth needs sets near failure; strength doesn't.
- Volume: bodybuilding must give chest, back, quads, hams ≥ 15 fractional sets
  per cycle, ≈ 10 a week at 4 workouts a week (checked in `tests/check-balance.js`;
  add new exercises to its `MUSCLES`).
- Reps used for 1RM math stay ≤ 10 (Epley is unreliable above that): setup heavy
  set 1–10 reps, Volume week capped at 10.
- Rests: ≥ 90 s for accessories, 2–4 min for compounds.
- Planned deloads and the shoulder/balance rules are practice-based, not proven;
  don't describe them to the user as evidence-based.
- Programs store `days`, not a copy of the split, so edits to `SPLITS` apply to
  existing programs. Changing the saved format: bump `PROGRAM_VERSION` and add
  an upgrade step in `migrateProgram()` (unmigratable programs redo setup).

## Tech stack
- A Progressive Web App (PWA): plain HTML, CSS, and JavaScript. No frameworks,
  no build step, no npm packages.
- Installed on the iPhone via Safari → Share → Add to Home Screen; must look and
  feel like a native iOS app.
- Data stays on the phone in `localStorage` (via `js/store.js`). No accounts or server.

## Commands
- Run locally: `python -m http.server 8000`, then open http://localhost:8000
- Check program balance: `node tests/check-balance.js`. Run it after any change
  to `js/exercises.js` or `js/program.js`; it must pass.
- Test on iPhone (same Wi-Fi): open `http://<PC's IP>:8000` in Safari
  (find the IP with `ipconfig`). Offline mode only works over HTTPS (GitHub Pages).
- Deploy: `git push` to `master`. GitHub Pages publishes it to
  https://mikeford0.github.io/FitnessAgent/ in about a minute.
  Bump `CACHE_VERSION` in `sw.js` first, or installed phones keep the old version.

## Architecture
- `index.html`: all screens; each tab is a `<section class="tab">`
- `css/style.css`: iOS dark-mode styling (colors in `:root`)
- `js/store.js`: saving/loading data, unit conversion, plate rounding, 1RM math
- `js/exercises.js`: exercise library (main / secondary / accessory)
- `js/program.js`: goal schemes, day splits, building sessions, progression
- `js/chart.js`: SVG line chart of estimated 1RM (Progress tab)
- `js/app.js`: setup, workout (sets checked off turn green), week, history,
  progress, and settings screens
- Saved data (localStorage keys): `unit`, `program`, `history`, `session`
  (the in-progress workout, saved on every input)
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
