import { AXIS_IDS, neutralScores } from './data/axes';
import type { AxisScores } from './types';

/**
 * Results links carry only the 12 axis scores, so a shared link reproduces the same results page.
 * Format: 12 two-character base-36 values (0-100), with "zz" for an unanswered axis.
 */
export function encodeScores(scores: AxisScores, unanswered: string[] = []): string {
  return AXIS_IDS.map((id) =>
    unanswered.includes(id) ? 'zz' : Math.round(Math.min(100, Math.max(0, scores[id]))).toString(36).padStart(2, '0'),
  ).join('');
}

export function decodeScores(code: string): { scores: AxisScores; unanswered: string[] } | null {
  if (!/^[0-9a-z]{24}$/.test(code)) return null;
  const scores = neutralScores();
  const unanswered: string[] = [];
  for (const [i, id] of AXIS_IDS.entries()) {
    const chunk = code.slice(i * 2, i * 2 + 2);
    if (chunk === 'zz') { unanswered.push(id); continue; }
    const value = parseInt(chunk, 36);
    if (Number.isNaN(value) || value > 100) return null;
    scores[id] = value;
  }
  return { scores, unanswered };
}
