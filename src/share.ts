import { AXIS_IDS, neutralScores } from './data/axes';
import { TRAIT_IDS } from './data/traits';
import type { AxisScores, TraitScores } from './types';

const pair = (n: number) => Math.round(Math.min(100, Math.max(0, n))).toString(36).padStart(2, '0');

/**
 * Results links carry only the 12 axis scores, so a shared link reproduces the same results page.
 * Format: 12 two-character base-36 values (0-100), with "zz" for an unanswered axis.
 * Long-quiz results append "-" and one pair per trait (TRAIT_IDS order), again "zz" when unanswered.
 */
export function encodeScores(scores: AxisScores, unanswered: string[] = [], traits?: TraitScores): string {
  const base = AXIS_IDS.map((id) => (unanswered.includes(id) ? 'zz' : pair(scores[id]))).join('');
  if (!traits || TRAIT_IDS.every((id) => traits[id] === undefined)) return base;
  return `${base}-${TRAIT_IDS.map((id) => (traits[id] === undefined ? 'zz' : pair(traits[id]!))).join('')}`;
}

export function decodeScores(full: string): { scores: AxisScores; unanswered: string[]; traits?: TraitScores } | null {
  const [code, traitCode, ...rest] = full.split('-');
  if (rest.length || !/^[0-9a-z]{24}$/.test(code)) return null;
  const scores = neutralScores();
  const unanswered: string[] = [];
  for (const [i, id] of AXIS_IDS.entries()) {
    const chunk = code.slice(i * 2, i * 2 + 2);
    if (chunk === 'zz') { unanswered.push(id); continue; }
    const value = parseInt(chunk, 36);
    if (Number.isNaN(value) || value > 100) return null;
    scores[id] = value;
  }
  if (traitCode === undefined) return { scores, unanswered };
  if (!new RegExp(`^[0-9a-z]{${TRAIT_IDS.length * 2}}$`).test(traitCode)) return null;
  const traits: TraitScores = {};
  for (const [i, id] of TRAIT_IDS.entries()) {
    const chunk = traitCode.slice(i * 2, i * 2 + 2);
    if (chunk === 'zz') continue;
    const value = parseInt(chunk, 36);
    if (value > 100) return null;
    traits[id] = value;
  }
  return { scores, unanswered, traits };
}
