# Progress

The memory between sessions. Each session starts fresh, reads this file and [roadmap.md](roadmap.md), and adds what it did.

## Where things stand

The site is live at https://junktr0n.github.io/questline/ with the quick and full quiz, results, a 3D island per result, gaming compass, compare with a friend, result card, gamer types, genres, game library and galaxy. No roadmap task has been done yet.

## Good to know

Things that would trip up the next session. Keep this short, and fix or remove lines that stop being true.

- Every push to `main` goes live, so roadmap work stays on its own branch until it is merged.
- `public/games.json` and `public/galaxy.json` are generated. Don't edit them by hand (see README.md).
- The class `.hero` is the home page's top section. Using it for anything else breaks that layout.
- Visitor data lives in localStorage, which can be blocked or full. `src/progress.ts` shows how that is handled.

## Log

Newest first.
