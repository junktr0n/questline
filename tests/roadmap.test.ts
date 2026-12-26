import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { addLogEntry, nextTask, offLimits, parseTasks, taskOutcome } from '../scripts/roadmap';

const road = `# Roadmap

- [x] **R1: First**
  Details.
- [!] **R2: Second**
- [ ] **R3: Third**
  Done when: it works.
- [ ] **R4: Fourth**
`;

describe('roadmap', () => {
  it('reads the tasks in roadmap.md', () => {
    expect(() => parseTasks(readFileSync('roadmap.md', 'utf8'))).not.toThrow();
  });

  it('picks the first open task, past done and blocked ones, with either line ending', () => {
    expect(nextTask(parseTasks(road))).toEqual({ id: 'R3', title: 'Third', state: 'open' });
    expect(nextTask(parseTasks(road.replaceAll('\n', '\r\n')))?.id).toBe('R3');
    expect(nextTask(parseTasks(road.replaceAll('[ ]', '[x]')))).toBeUndefined();
  });

  it('refuses task lines it cannot read and repeated numbers', () => {
    expect(() => parseTasks('- [ ] R5 no bold')).toThrow(/Can't read/);
    expect(() => parseTasks('- [X] **R5: Capital**')).toThrow(/Can't read/);
    expect(() => parseTasks('- [ ] **R5: A**\n- [ ] **R5: B**')).toThrow(/two tasks/);
  });

  it('accepts a task marked done or blocked, and nothing else changed', () => {
    const done = road.replace('[ ] **R3', '[x] **R3');
    expect(taskOutcome(road, done, 'R3')).toEqual({ state: 'done' });
    expect(taskOutcome(road, done.replaceAll('\n', '\r\n'), 'R3')).toEqual({ state: 'done' });
    expect(taskOutcome(road, road.replace('[ ] **R3', '[!] **R3'), 'R3')).toEqual({ state: 'blocked' });
    expect(taskOutcome(road, road, 'R3')).toHaveProperty('problem');
    expect(taskOutcome(road, done.replace('[ ] **R4', '[x] **R4'), 'R3')).toHaveProperty('problem');
    expect(taskOutcome(road, done.replace('it works', 'anything'), 'R3')).toHaveProperty('problem');
    expect(taskOutcome(road, '', 'R3')).toHaveProperty('problem');
  });

  it('flags changes to the checks and deleted tests', () => {
    const status = [' M src/main.ts', ' M package.json', '?? tests/new.test.ts', ' D tests/ui-logic.test.ts', ' M tests/compass.test.ts', '?? .github/workflows/x.yml', ' M scripts/roadmap-loop.ts', ''].join('\0');
    expect(offLimits(status)).toEqual(['package.json', 'tests/ui-logic.test.ts (deleted)', '.github/workflows/x.yml', 'scripts/roadmap-loop.ts']);
    expect(offLimits('')).toEqual([]);
  });

  it('adds log entries at the top of the log', () => {
    const once = addLogEntry('# Progress\n\n## Log\n\nNewest first.\n', '### One');
    const twice = addLogEntry(once, '### Two');
    expect(twice.indexOf('### Two')).toBeLessThan(twice.indexOf('### One'));
    expect(twice.indexOf('Newest first.')).toBeLessThan(twice.indexOf('### Two'));
    expect(addLogEntry('# Progress\n', '### One')).toContain('## Log\n\n### One');
  });
});
