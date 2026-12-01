/**
 * Takes the quiz as each test persona and reports where their expected games rank.
 *   npx tsx scripts/eval-personas.ts
 */
import { readFileSync } from 'node:fs';
import { SHORT_QUIZ } from '../src/data/questions';
import { favorites, matchGames, resultTitle, scoreAnswers, type Answers, type MatchOptions } from '../src/scoring';
import type { AnswerValue, Game } from '../src/types';
import { PERSONAS } from './personas';

const games = JSON.parse(readFileSync(new URL('../public/games.json', import.meta.url), 'utf8')) as Game[];

const opts: MatchOptions = process.env.OPTS ? JSON.parse(process.env.OPTS) : {};
const quiet = !!process.env.QUIET;
let top20 = 0, total = 0;
const ranks: number[] = [];
for (const p of PERSONAS) {
  const answers: Answers = {};
  for (const q of SHORT_QUIZ) {
    const main = q.effects[0];
    const lean = p.lean[main.axis] ?? 0;
    answers[q.id] = Math.max(-2, Math.min(2, lean * main.direction)) as AnswerValue;
  }
  const profile = scoreAnswers(SHORT_QUIZ, answers);
  const matches = matchGames(profile, games, opts);
  const fav = favorites(matches);
  if (!quiet) console.log(`\n${p.name}: ${resultTitle(profile.scores)} | genre ${fav.genre} | series ${fav.series}`);
  if (!quiet) console.log('  top 8:', matches.slice(0, 8).map((m) => `${m.game.name} ${m.match.toFixed(0)}`).join(' | '));
  for (const name of p.expect) {
    const r = matches.findIndex((m) => m.game.name === name) + 1;
    if (r === 0) { console.log(`  (missing) ${name}`); continue; }
    total++; ranks.push(r); if (r <= 20) top20++;
    if (!quiet) console.log(`  #${r} ${name}`);
  }
}
ranks.sort((a, b) => a - b);
console.log(`${JSON.stringify(opts)} Expected games in top 20: ${top20}/${total}; median rank ${ranks[Math.floor(ranks.length / 2)]}`);
