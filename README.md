# Scorebook

A score-tracking notebook for card, board and dice games. Installable web app (PWA).
Full product spec: [SPEC.md](SPEC.md).

## Run it

```sh
npm install
npm run dev        # this computer only: http://localhost:5173
npm run dev:lan    # also on your phone/tablet over the same Wi-Fi
```

With `dev:lan`, open the **Network** URL Vite prints (e.g. `http://192.168.1.20:5173`) in Chrome on the device.
If it doesn't load, allow Node.js through Windows Firewall on private networks.

Plain `http://` on the LAN is not a "secure context", so a few browser features
(Wake Lock, service worker / install) only work once the app is on HTTPS (GitHub Pages, Phase 7)
or on `localhost`. Everything else, including saving to IndexedDB, works.

## Other scripts

```sh
npm test           # unit tests (game logic, number pad)
npm run typecheck  # TypeScript only
npm run build      # typecheck + production build into dist/
npm run preview    # serve the production build (service worker works on localhost)
npm run icons      # redraw the app icons (public/icons) after a design change
```

## Layout

```
src/
  db/          data model (types.ts), Dexie database (db.ts), built-in templates, hooks, actions
  game/        pure game logic (logic.ts), leaderboard ranking (standings.ts), number-pad state (entry.ts),
               useGameEditor (auto-save + undo)
  lib/         ids, hashing (stable tilt / Rough.js seeds), formatting, style metadata, long-press
  components/  RoughFrame, SketchButton, ScoreGrid, ScoreEntryPanel, ReorderList, Toast, ConfirmDialog…
  screens/     one file per screen in SPEC.md §3
  styles/      tokens, notebook page, paper/ink/font styles, components, screens, picker, game
```

### How saving works

Edits show at once and are written to IndexedDB 300 ms after the last change, or immediately
when the app is hidden. Each unsaved change is also copied synchronously to `localStorage` until
IndexedDB has it, so a score typed right before the app is killed is recovered on the next open.

## Build phases

See SPEC.md §5. Done: **Phase 1 (skeleton)**, **Phase 2 (Game Card)**, **Phase 3 (Display Mode)**,
**Phase 4 (Home + Build a Card)**, **Phase 5 (History + Records)**.

Phase 5 also pulled in the core of Phase 6's Finish Game flow (finish / winner stamp / reopen),
because wins, streaks and margins need finished games. Settings → Players covers rename, merge
duplicates and delete (SPEC.md §3.7).

**Phase 6 (polish)** is done too: crossed-out deletions, draw-in leader circles, Rough.js
arrows and frames, sliding sheets, the winner stamp, an automatic "Finish game?" when a round
takes someone to the target, a friendly error screen, and the tablet-landscape split view
(grid left, live standings and score pad right). All motion respects reduced-motion settings.

Built-in cards can be edited and duplicated but not deleted; an edited built-in offers
"Restore original" in its menu.

**Phase 7 (install, offline, backup)** is built: web app manifest and Rough.js-drawn icons,
a service worker that precaches the whole app (works in airplane mode after the first visit),
an update notice that never appears mid-game, and Settings → Backup (save / share / restore,
with merge-or-replace and Undo) plus a gentle Home reminder after two weeks without a backup.
Each screen is its own chunk and the libraries are split out, so no file is over 320 KB.

**After launch (rules, new cards, doodles):**

- Every card can carry a **Rule book** link (official rules, opened in a new tab) and
  **House rules** (free text for guests). Both are in the game's ⋮ menu and the Home card
  menu, and editable in Build a Card. House rules live on the card, so every game of it
  shows the latest version; they don't count as "modified" for Restore original.
- New built-ins: **Skull King**, **Hand and Foot**, **Mexican Train**. `ensureBuiltIns()`
  runs at startup and adds missing built-ins and rule links to older databases, without
  refilling a link the player removed.
- Easter egg: in Display Mode, tap **Ada**'s name → **Doodle** to draw in pen under the
  leaderboard. The doodle is saved on the game (and in backups); points are stored in
  pad-widths, and a doodle drawn on a tall screen shrinks to fit a wide one.

## Deploy (GitHub Pages)

`.github/workflows/deploy.yml` builds, tests and publishes on every push to `main`.
One-time setup: repo Settings → Pages → Source: **GitHub Actions**. The site is then at
`https://<user>.github.io/<repo>/`. Open it in Chrome on each device and choose **Install**.
