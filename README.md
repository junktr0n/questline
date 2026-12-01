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

This pulls the ~5,000 most-rated non-mobile games and scores each on the 12 axes from its IGDB genres, themes, modes and keywords (`scripts/tag-map.ts`). Hand corrections go in `scripts/overrides.json`, keyed by IGDB slug.

## Layout

- `src/data/` axes, quiz statements and result title words
- `src/scoring.ts` answers to axis scores, result title, game matching, favorite genre and series
- `scripts/` IGDB pull and tag-to-axis mapping
