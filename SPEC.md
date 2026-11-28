# Scorebook — Product & Build Spec

> Working name. Rename freely.
> A score-tracking app for card/board/dice games that looks and feels like it's being sketched in a notebook.
> Target devices: Samsung Galaxy S23 (phone) and Lenovo Tab P11 (tablet). Must work in portrait AND landscape.

---

## 0. Key design decisions (read first)

These extend the original idea and are required, not optional:

1. **Installable web app (PWA), not native Android.** Capacitor can wrap it into an APK later if needed. (§1)
2. **Templates are separate from Games.** Home cards are templates (rules + style); tapping one starts a fresh game, so a card is never overwritten. (§2, §3.1)
3. **Saved player roster.** Players are reused across games so records and stats follow the same person. (§2, §3.3, §3.7)
4. **Finish Game flow.** Sets the winner(s) by the high/low rule; needed for win-based records. (§3.3)
5. **Optional target score** ("first to 500") on templates; the game ends when someone reaches it. (§2, §3.2, §3.3)
6. **Auto-calculated records** (most wins, best game, best round, biggest margin, longest streak) alongside free-text misc records. (§3.6)
7. **Backup export/import** as a JSON file, because browser storage can be wiped. (§3.7)
8. **Keep the screen awake** (Wake Lock) while a game is open. (§3.4)
9. **Tablet landscape split view:** grid on the left, live leaderboard on the right. Nice-to-have, built in Phase 6. (§3.3)

---

## 1. Tech approach

**Build it as an installable Progressive Web App (PWA).**

- Both target devices are Android with Chrome, so a PWA installs to the home screen, runs full-screen with no browser bar, works offline, and handles both orientations.
- No Android Studio, no Play Store, no signing keys. Updates go out with a normal push.
- If a real APK is ever needed, wrap the same code with **Capacitor** later. Nothing in this spec has to change for that.

**Stack**
- Vite + React + TypeScript
- **Dexie** (IndexedDB wrapper) for local storage. Everything stays on the device, with no accounts and no server.
- **vite-plugin-pwa** for the manifest, service worker, and offline caching
- **Rough.js** for hand-drawn borders, underlines, arrows, and boxes
- Handwriting fonts **bundled locally** (not loaded from Google Fonts at runtime) so they work offline: Patrick Hand, Caveat, Kalam, Gochi Hand, Architects Daughter (all OFL licensed)
- Hosting: **GitHub Pages** (free). PWA install needs HTTPS, and Pages provides it.

**Dev loop:** run `npm run dev -- --host`, then open the printed network URL on the phone/tablet over the same Wi-Fi to test on real hardware while building.

---

## 2. Core concepts (data model)

Keep **Templates** (the rules and style for a kind of game) separate from **Games** (one actual play session). The home screen shows templates; tapping one starts a new game from it.

```ts
Template {
  id, name                       // "Phase 10", "Hearts", "Custom: Family Rummy"
  winCondition: 'high' | 'low'
  targetScore?: number           // optional. e.g. 500: game ends when someone reaches or passes it
  increments: number[]           // quick-tap buttons, e.g. [1, 5, 10] or [5, 25]
  allowNegative: boolean
  style: CardStyle
  isBuiltIn: boolean
  createdAt, updatedAt
}

CardStyle {
  paper: 'lined' | 'graph' | 'dot' | 'legal-yellow' | 'kraft' | 'blank' | 'index-card'
  ink:   'pencil' | 'blue-pen' | 'black-pen' | 'red-pen' | 'marker'
  font:  'patrick-hand' | 'caveat' | 'kalam' | 'gochi-hand' | 'architects-daughter'
}

Player {                         // saved roster, so records follow a person across games
  id, name, color?, createdAt
}

Game {
  id, templateId
  templateSnapshot: Template     // copy the rules at start so later template edits don't rewrite history
  playerIds: string[]            // column order
  rounds: Round[]
  status: 'active' | 'finished'
  winnerIds?: string[]           // set when finished (array to allow ties)
  startedAt, updatedAt, finishedAt?
}

Round { number, scores: Record<playerId, number | null>, note?: string }

Record {
  id, templateId, playerId, gameId?
  text: string                   // "Went out on the first hand", "Lowest round ever: -40"
  createdAt
}
```

**Auto-save:** every edit writes to IndexedDB right away (debounce around 300 ms). There is no save button. The History list is just all Games sorted by `updatedAt`.

---

## 3. Screens

### 3.1 Home
- **Top bar** with three buttons: **Last Game** · **History** · **Records**
  - *Last Game* opens the most recently updated game. It's disabled or hidden if there are no games yet.
- **First card: "Build a Card"** opens the builder (3.2)
- **Below it:** a grid of template cards (built-ins plus user-made). Each card shows its name, its win rule (↑ high / ↓ low), and a preview of its paper style.
  - Tap: start a new game (3.3, choose players first)
  - Long-press: Edit / Duplicate / Delete (built-ins can be duplicated, not deleted)
- Layout: 1 column on a phone in portrait, 2 on a phone in landscape, 3–4 on a tablet

**Built-in templates (starter set)**
| Game | Wins | Target | Increments |
|---|---|---|---|
| Generic (high) | high | none | 1, 5, 10 |
| Generic (low) | low | none | 1, 5, 10 |
| Phase 10 | low | none | 5, 10, 25 |
| Hearts | low | 100 (ends game) | 1, 13 |
| Golf (cards) | low | none | 1, 5 |
| Five Crowns | low | none | 1, 5, 10 |
| Farkle | high | 10,000 | 50, 100, 500 |
| Rummy | high | 500 | 5, 10 |
| Cribbage | high | 121 | 1, 2, 5 |

### 3.2 Build a Card (template builder)
Fields:
- Name
- **High or low score wins** (big toggle)
- **Target score** (optional): end the game when someone reaches it
- **Score increments**: editable chips (add/remove values) used for the +/- quick buttons
- Allow negative scores (toggle)
- **Style picker**: paper, ink, and font, each shown as a visual swatch
- **Live preview**: a mini score card on the chosen paper with sample players and numbers, updating as options change
- Save / Cancel. Saving returns to Home with the new card in the grid.

### 3.3 Game Card (spreadsheet view)
**Before the first round:** a player picker. Choose from the saved roster or add new names; drag to reorder; 2–12 players.

**Layout**
- **Top left:** ← Home
- **Top right:** Display Mode (leaderboard icon)
- Title: game name plus date, handwritten
- **Grid:** player names across the top (sticky header), round numbers down the left (sticky column)
- **Totals row pinned to the bottom**, always visible however many rounds there are. Highlight the current leader's total (hand-drawn circle).
- **+ Add Round** below the last round, sketched like a "write here" line
- When the template has a target score, show a "first to 500" note and end the game when someone hits it

**Entering scores**
- Tap a cell to open a bottom sheet with a number pad, the template's increment buttons (+1 / +5 / -5…), and a ± toggle
- "Next" in the sheet moves to the next player in the same round, so a whole round can be entered without closing it
- Tap a filled cell to edit it. Long-press a round number to delete the round (with confirmation).
- **Undo** for the last change (toast with an undo action)

**Ending**
- **Finish Game** in an overflow menu. It sets the winner(s) by the win rule, marks the game finished, and shows a small hand-drawn "winner" stamp. Finished games can be reopened.

**Orientation**
- Phone portrait: grid scrolls horizontally when there are many players; round column and header stay sticky
- Phone/tablet landscape: more columns visible, larger cells
- Tablet landscape (nice-to-have): **split view** with the grid on the left and the live leaderboard on the right

### 3.4 Display Mode (leaderboard)
- **Top left:** ← Back to Game Card (keeps all scores)
- **Top right:** **+ Add Round Scores** opens a sheet listing every player with an input, to enter a whole round at once
- **Leaderboard:** ranked from winning (top) to losing (bottom), following the high/low rule
  - Each row: rank, name, total
  - **Movement indicator** next to the name: ▲ green with the number of places gained, ▼ red with places lost, or a dash for no change, compared to the standings after the previous round
  - Ties share a rank (1, 2, 2, 4)
  - Rows animate into their new positions when standings change
  - Show the points behind the leader in small text (e.g. "−12")
- **Bottom:** **Add Record** button. Pick a player, type the record as free text, and save. It's attached to that player, this game, and this template.
- Built to be readable from across a table: big text, high contrast. Keep the screen awake with the Wake Lock API while a game is open.

### 3.5 History
- All games, newest first. Each row shows template name, date, players, the winner (or "in progress"), and number of rounds.
- Filter by template; search by player name
- Tap a game to open its Game Card. Swipe or long-press to delete (with confirmation).

### 3.6 Records
- Grouped by template (game type), and within each, by player
- **Auto records** (computed, not stored):
  - Most wins
  - Best single-game total (highest or lowest, depending on the win rule)
  - Best single round
  - Biggest margin of victory
  - Longest win streak
- **Misc records:** the free-text records added from Display Mode, showing player, text, date, and a link to the game they came from
- Edit/delete misc records

### 3.7 Settings (small)
- Manage players (rename, merge duplicates, delete)
- Default style for new templates
- **Export backup** (JSON file download) / **Import backup**. This matters: browser storage can be wiped if site data is cleared, so offer a gentle reminder to export now and then.

---

## 4. Look & feel: "sketched in a notebook"

- **App background:** a notebook page with a faint red margin line, blue ruled lines, and three-hole-punch marks on the left edge (hide the holes on narrow phones). Add a subtle paper-grain texture via SVG noise.
- **Cards:** slightly rotated (±0.5–1.5°, random but stable per card), Rough.js borders, and a light drop shadow so they look like paper laid on the page. Optional "tape" strips on corners.
- **Buttons:** hand-drawn boxes or circles drawn with Rough.js. On press, redraw with a new random seed for a wobble effect.
- **Text:** handwriting fonts throughout. Numbers must stay legible, so use Patrick Hand or Kalam for score digits.
- **Ink colors:** pencil `#4a4a4a`, blue pen `#1f3a93`, black pen `#1a1a1a`, red pen `#c0392b`, marker `#2d2d2d` (thicker strokes)
- **Accents:** scribbled underline on titles, hand-drawn circle around the leader, arrows drawn with Rough.js, a crossed-out effect on deleted items before they disappear
- **Paper styles** (CSS backgrounds, no image files needed):
  - lined: horizontal rules plus a margin line
  - graph: square grid
  - dot: dot grid
  - legal-yellow: yellow with blue rules
  - kraft: brown paper tone
  - index-card: white with one red top line and blue rules
  - blank
- **Motion:** quick and subtle (150–250 ms). Respect `prefers-reduced-motion`.
- **Dark mode (optional, later):** "chalkboard" variant with white chalk text on dark slate

**Usability rules that override the aesthetic:**
- Tap targets at least 48 px
- Score numbers high-contrast and large enough to read at arm's length
- Never sacrifice legibility for texture

---

## 5. Build phases (do one at a time and test on device between each)

1. **Skeleton:** Vite + React + TS + Dexie, routing between all screens with placeholder content, data model and DB set up, notebook background and fonts in place
2. **Game Card:** player picker, grid with sticky header/column/totals, score entry sheet, add/edit/delete rounds, auto-save, undo
3. **Display Mode:** leaderboard, ranking for high/low wins, movement arrows, add-round sheet, add-record, wake lock
4. **Home + Builder:** template grid with built-ins, template builder with style picker and live preview, Last Game button
5. **History + Records:** history list with filters, auto records, misc records
6. **Polish:** Rough.js details everywhere, animations, orientation layouts (including the tablet split view), finish-game flow
7. **PWA + deploy:** manifest, icons, offline service worker, GitHub Pages deploy, export/import backup, install test on both devices

---

## 6. Acceptance checks
- Installs from Chrome to the home screen on both devices and opens full-screen
- Works with airplane mode on after the first load
- Rotating mid-game loses nothing and lays out correctly
- Closing the app mid-entry and reopening shows every score that was entered
- Low-score-wins games rank lowest first, both in Display Mode and in the "winner" result
- Movement arrows are correct after edits to earlier rounds (recompute from scratch, don't patch incrementally)
- A 10-player, 30-round game stays smooth on the phone
