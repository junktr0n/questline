import type { Question } from './types';

/** The axis or trait a statement mainly measures. */
export const mainKey = (q: Question): string => q.effects.find((e) => e.weight === 1)?.axis ?? q.traits?.[0]?.trait ?? q.effects[0].axis;

/** Round-robin across axes (and traits) so related statements are never back to back. */
export function interleave(questions: Question[]): Question[] {
  const byAxis = new Map<string, Question[]>();
  for (const q of questions) {
    const key = mainKey(q);
    byAxis.set(key, [...(byAxis.get(key) ?? []), q]);
  }
  // Longest lists lead each round, so the last round never repeats the previous round's final axis.
  const lists = [...byAxis.values()].sort((a, b) => b.length - a.length);
  const out: Question[] = [];
  for (let i = 0; out.length < questions.length; i++) {
    for (const list of lists) if (list[i]) out.push(list[i]);
  }
  return out;
}
