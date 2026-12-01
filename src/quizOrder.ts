import type { AxisId, Question } from './types';

/** Round-robin across axes so related statements are never back to back. */
export function interleave(questions: Question[]): Question[] {
  const byAxis = new Map<AxisId, Question[]>();
  for (const q of questions) {
    const axis = q.effects[0].axis;
    byAxis.set(axis, [...(byAxis.get(axis) ?? []), q]);
  }
  const lists = [...byAxis.values()];
  const out: Question[] = [];
  for (let i = 0; out.length < questions.length; i++) {
    for (const list of lists) if (list[i]) out.push(list[i]);
  }
  return out;
}
