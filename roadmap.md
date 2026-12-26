# Roadmap

What is left to build on Questline, in order. `npm run roadmap` starts one fresh Claude Code session per task and works down this list. What each session did is in [progress.md](progress.md).

- `[ ]` open, `[x]` done, `[!]` blocked (the reason is in progress.md)
- To change the plan, edit this file between runs: reorder, reword, delete or add tasks. Keep the form of the task lines and never reuse a number. To retry a blocked task, change `[!]` back to `[ ]`.
- Keep tasks small enough for one sitting, and say what "done" means.

## Tasks

- [ ] **R1: Link to your last result on the home page**
  A returning visitor has no way back to their result from the home page, although the browser already remembers it (`src/lastResult.ts`). Show their title and a link to the results page near the top of the home page.
  Done when: the link shows only if there is a saved result, opens that result, and first-time visitors see the page as it is today.

- [ ] **R2: Filter your top 20 games**
  On the results page, add a platform filter and a "one game per series" switch above the top 20. The library page already has platform families in `src/library.ts`; reuse them. Filters pick from the full ranking, so the list still holds 20 games when enough fit.
  Done when: both filters work together, an empty list explains itself, the favorite genre, favorite series and fun facts don't change with the filters, and the picking logic has tests.

- [ ] **R3: Match the browser tab icon to the logo**
  The top bar logo is an island map, but the tab icon in `index.html` is still the old blue orb with a plus. Draw a simple island version that is readable at 16 pixels, as inline SVG like today.
  Done when: the tab icon is an island in the logo's colors.

- [ ] **R4: Keep a history of quiz results**
  Only the latest result is kept now. Save each finished quiz with its date and whether it was the quick or full quiz, in this browser only. Opening someone else's link must not add to it. Keep the newest 20, and carry over the result people already have saved.
  Done when: the storage code has tests, including broken or blocked storage, and `lastResult()` still works everywhere it is used. No new page yet.

- [ ] **R5: Mark games as played or wanted**
  Add "Played" and "Want to play" buttons on each game page and on the top 20 list, saved in this browser. On the results page, add a "Hide games I've played" switch that fills the list back up from the next best matches.
  Done when: marks survive a reload, a game can't be both, the buttons work by keyboard and say their state to screen readers, and the logic has tests. Build on R2's filters.

- [ ] **R6: Your memory card page**
  A new page at `#/card`, styled as a console memory card. It shows past results from R4 as save slots that link to each result, a small compass with a line showing how the player has moved between quizzes, and a shelf of the games marked in R5.
  Done when: the page works with nothing saved yet, is linked from the home page and results page, can clear its data after asking, and counts as `/card` in the visitor stats. No levels, streaks or badges.

- [ ] **R7: What should I play tonight?**
  A new page at `#/tonight` for people with a saved result. They choose a mood (winding down, a rush, a story), solo or with friends, a platform, and a safe bet or a hidden gem. It answers with one main pick and two backups from their matches, each with short reasons taken from the game's axes, plus a "Swap" button.
  Done when: games marked as played are skipped, the three picks are from different series, people without a result are sent to the quiz, choices with no matches explain themselves, and the picking logic has tests.

## Not scheduled

These need a decision first, so no session picks them up.

- **Your island:** a 3D island built from your 12 axes that rises as the results reveal. Needs a new 3D package and someone looking at it while it is built.
- **Daily guess-the-game**
- **Controller support and menu sounds**
- **Party mode**
- **Own domain:** needs a domain to be bought, then `SITE_URL` in `vite.config.ts` changed.
- **Steam library import, map of all players:** need a server, and the site has none.
