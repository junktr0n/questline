# Questline

A quiz that scores your game preferences on 12 axes (Solo vs Social, Story vs Gameplay, Cozy vs Intense and more), gives you a result title, and matches you to games, a favorite genre and a favorite series.

Game data comes from [IGDB](https://www.igdb.com/).

## Development

```bash
npm install
npm run dev          # local site
npm test             # unit tests
npm run typecheck
```

## Game data

`public/games.json` is generated, not hand-edited:

```bash
IGDB_CLIENT_ID=... IGDB_CLIENT_SECRET=... npm run fetch-games
```

This pulls the ~5,000 most-rated non-mobile games and scores each on the 12 axes from its genres and its IGDB themes, modes and keywords (`scripts/tag-map.ts`). Hand corrections go in `scripts/overrides.json`, keyed by IGDB slug.

IGDB's genres are crowd-sourced and very wide, so games get our own narrower genres instead (`src/data/genres.ts`, grouped in families). `scripts/genres.ts` works them out from the IGDB tags, and `scripts/narrow-genres.json` holds the hand-checked ones by IGDB slug, which win. What each genre adds to the 12 axes is in `scripts/genre-axes.ts`. After editing any of these, run `npm run fix-genres` and then `npm run build-galaxy`.

`public/galaxy.json` holds each game's fixed spot in the game galaxy (`#/galaxy`). It is made from `games.json`, so run `npm run build-galaxy` after anything that changes the games, their genres or their scores. A test fails if a game has no star.

## Tuning the matching

`scripts/personas.ts` holds test player types and the games each should get. `npm run eval-personas` takes the quiz as each one and prints where those games rank. After editing `scripts/overrides.json`, run `npm run apply-overrides` to update `public/games.json` without a new IGDB pull.

## Sharing and stats

- **Link previews:** `index.html` has the Open Graph and X card tags, with `public/preview.png` as the picture. Full addresses come from `SITE_URL` in `vite.config.ts`, so change it there when the site moves to its own domain. `scripts/make-preview.ts` redraws the picture (instructions at the top of the file).
- **Saved progress:** quiz answers and a friend's pending invite are kept in localStorage for 30 days (`src/progress.ts`), so closing the tab doesn't lose them.
- **Visitor stats:** `src/stats.ts` counts pages and a few events with GoatCounter, at https://questline.goatcounter.com. Add `?ref=<where>` to links you post to see which ones bring people in.

## Deploying

Every push to `main` runs the tests and deploys to GitHub Pages (`.github/workflows/deploy.yml`).

## Layout

- `src/data/` axes, quiz statements and result title words
- `src/scoring.ts` answers to axis scores, result title, game matching, favorite genre and series
- `src/galaxy.ts` the star map page (loaded on its own when opened), with its math in `src/galaxyMath.ts`
- `scripts/` IGDB pull and tag-to-axis mapping
