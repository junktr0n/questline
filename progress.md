# Progress

The memory between sessions. Each session starts fresh, reads this file and [roadmap.md](roadmap.md), and adds what it did.

## Where things stand

The site is live at https://junktr0n.github.io/questline/ with the quick and full quiz, results, gaming compass, compare with a friend, result card, gamer types, genres, game library and galaxy. R1 to R3 of the roadmap are done; R4 is next.

## Good to know

Things that would trip up the next session. Keep this short, and fix or remove lines that stop being true.

- Every push to `main` goes live, so roadmap work stays on its own branch until it is merged.
- `public/games.json` and `public/galaxy.json` are generated. Don't edit them by hand (see README.md).
- The class `.hero` is the home page's top section. Using it for anything else breaks that layout.
- Visitor data lives in localStorage, which can be blocked or full. `src/progress.ts` shows how that is handled.
- `wireCompassToggles` in `src/main.ts` picks up every `.cmp-toggle` on the results page. Other on/off buttons there need their own class (the top 20 switch uses `.top-toggle`).

## Log

Newest first.

- **2026-12-29, R1 to R3** (one project thread, not the script):
  - R1: `src/lastResultLink.ts` draws the link above the quiz picker on the home page.
  - R2: `src/topGames.ts` picks the top 20 from the full ranking. The chosen filters live in memory only, so they survive a visit to a game page but not a reload.
  - R3: the tab icon is inline SVG in `index.html`. The share card (`src/shareCard.ts`) still draws the old blue orb.
