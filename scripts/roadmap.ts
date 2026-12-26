/** Reads roadmap.md and checks what a session did to it. Used by scripts/roadmap-loop.ts. */

export type TaskState = 'open' | 'done' | 'blocked';

export interface Task { id: string; title: string; state: TaskState }

const TASK_LINE = /^- \[([ x!])\] \*\*(R\d+): (.+?)\*\*\s*$/;
const STATES: Record<string, TaskState> = { ' ': 'open', x: 'done', '!': 'blocked' };

const lines = (text: string) => text.split(/\r?\n/);

/** The tasks in order. Throws on a task line it can't read, so a typo never hides a task. */
export function parseTasks(roadmap: string): Task[] {
  const tasks: Task[] = [];
  for (const line of lines(roadmap)) {
    const m = TASK_LINE.exec(line);
    if (m) {
      if (tasks.some((t) => t.id === m[2])) throw new Error(`roadmap.md has two tasks numbered ${m[2]}.`);
      tasks.push({ id: m[2], title: m[3], state: STATES[m[1]] });
    } else if (/^\s*- \[.?\]/.test(line)) {
      throw new Error(`Can't read this task in roadmap.md: "${line.trim()}". Write it as: - [ ] **R1: Title**`);
    }
  }
  return tasks;
}

export const nextTask = (tasks: Task[]): Task | undefined => tasks.find((t) => t.state === 'open');

/**
 * What the session made of its task: done or blocked, or a problem if it left the task open
 * or changed anything else in the roadmap.
 */
export function taskOutcome(before: string, after: string, id: string): { state: 'done' | 'blocked' } | { problem: string } {
  let state: TaskState | undefined;
  try { state = parseTasks(after).find((t) => t.id === id)?.state; } catch (err) { return { problem: (err as Error).message }; }
  if (!state) return { problem: `${id} is gone from roadmap.md` };
  if (state === 'open') return { problem: `${id} was not marked done or blocked in roadmap.md` };
  const reopened = (text: string) => lines(text).map((l) => (TASK_LINE.exec(l)?.[2] === id ? l.replace(/\[[ x!]\]/, '[ ]') : l)).join('\n').trimEnd();
  if (reopened(before) !== reopened(after)) return { problem: `roadmap.md was changed beyond the checkbox of ${id}` };
  return { state };
}

/**
 * Files a session may not touch: the checks that judge its work, and the loop itself.
 * Takes `git status --porcelain -z --no-renames` output and returns what it finds.
 */
export function offLimits(status: string): string[] {
  return status.split('\0').filter(Boolean).flatMap((entry) => {
    const path = entry.slice(3);
    if (/^(package(-lock)?\.json|tsconfig\.json|\.github\/.*|scripts\/roadmap.*|tests\/roadmap.*)$/.test(path)) return [path];
    if (path.startsWith('tests/') && entry.slice(0, 2).includes('D')) return [`${path} (deleted)`];
    return [];
  });
}

/** Adds an entry at the top of the log in progress.md. */
export function addLogEntry(progress: string, entry: string): string {
  const log = /^## Log[^\n]*\n(\s*Newest first\.[^\n]*\n)?/m.exec(progress);
  if (!log) return `${progress.trimEnd()}\n\n## Log\n\n${entry}\n`;
  const at = log.index + log[0].length;
  return `${progress.slice(0, at)}\n${entry}\n${progress.slice(at)}`;
}
