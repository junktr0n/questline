/**
 * Works through roadmap.md, one fresh Claude Code session per task:
 *
 *   npm run roadmap                  every open task
 *   npm run roadmap -- --max 1       just the next one
 *
 * Each session reads roadmap.md and progress.md, does the first open task, tests it and updates
 * both files. This script then runs the checks itself and commits the work only if they pass.
 * Work that fails is set aside with `git stash`, noted in progress.md, and tried again by a new
 * session. See "Working through the roadmap" in README.md.
 */
import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { createWriteStream, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { delimiter, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { addLogEntry, nextTask, offLimits, parseTasks, taskOutcome, type Task } from './roadmap';

const HELP = `npm run roadmap -- [options]

  --max <n>        stop after n sessions (default: go on until no task is open)
  --minutes <n>    longest a session may take (default: 60)
  --model <name>   model for the sessions (default: your Claude Code default)
  --push           push the branch to GitHub at the end
  --dry-run        show the next task and what the session would be told, then stop`;

const CHECKS = ['typecheck', 'test', 'build'];
const MAX_TRIES = 2; // sessions on the same task before the loop gives up

process.chdir(fileURLToPath(new URL('..', import.meta.url)));

class Stop extends Error {}

const read = (file: string) => readFileSync(file, 'utf8');
const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
const status = () => git('status', '--porcelain', '-z', '--no-renames', '--untracked-files=all');
const say = (text = '') => console.log(text);

function options() {
  const { values } = parseArgs({
    options: {
      max: { type: 'string' },
      minutes: { type: 'string', default: '60' },
      model: { type: 'string' },
      push: { type: 'boolean', default: false },
      'dry-run': { type: 'boolean', default: false },
      help: { type: 'boolean', short: 'h', default: false },
    },
  });
  const count = (name: string, text: string) => {
    if (!/^[1-9]\d*$/.test(text)) throw new Stop(`--${name} needs a whole number above 0.`);
    return Number(text);
  };
  return {
    ...values,
    max: values.max === undefined ? Infinity : count('max', values.max),
    minutes: count('minutes', values.minutes),
  };
}

function prompt(task: Task): string {
  return `You are one of a series of sessions working through this repository's roadmap. You start fresh: what earlier sessions left you is in the files. Nobody is watching, so don't ask questions; make the sensible choice and write it down.

1. Read roadmap.md and progress.md in full, then README.md.
2. Do this one task, the first open one in roadmap.md, and no other: ${task.id}: ${task.title}. If the log in progress.md has a failed try at it, avoid what went wrong there.
3. Follow the style of the code and pages around it. Pages have to work on phones, in light and dark mode, and by keyboard.
4. Add or update tests for the logic you changed, then run: ${CHECKS.map((c) => `npm run ${c}`).join(', ')}. Fix what fails. Never weaken, skip or delete a test to get it to pass.
5. In roadmap.md, change only this task's checkbox, from [ ] to [x].
6. In progress.md, update "Where things stand", add to "Good to know" only what would trip up the next session, and add an entry at the top of the log:
   ### ${task.id}: ${task.title} (${new Date().toLocaleDateString('en-CA')})
   with a few lines on what you did, how you tested it, choices you made, and anything a person should look at.

If the task can't be done without a person (a decision, a password, a new package), undo your code changes, mark it [!] instead of [x], and say in the log what is needed.

Don't commit, push or switch branches; the script that started you runs the checks again and commits. Don't change package.json, package-lock.json, tsconfig.json, .github/ or the roadmap scripts and their tests: work that touches them is rejected.`;
}

// ---------- Running things ----------

let child: ChildProcess | null = null;
let interrupted = false;

function kill(proc: ChildProcess) {
  // On Windows, kill() leaves the session's own child processes running.
  if (process.platform === 'win32' && proc.pid) spawn('taskkill', ['/pid', String(proc.pid), '/T', '/F'], { stdio: 'ignore' });
  else proc.kill('SIGTERM');
}

process.on('SIGINT', () => {
  if (interrupted) return;
  interrupted = true;
  say('\nStopping…');
  if (child) kill(child);
});

/** The Claude Code program. Windows needs its full path, because an npm install puts a .cmd file on the PATH. */
function findClaude(): string {
  if (process.platform !== 'win32') return 'claude';
  for (const dir of (process.env.PATH ?? '').split(delimiter).filter(Boolean)) {
    for (const exe of [join(dir, 'claude.exe'), join(dir, 'node_modules', '@anthropic-ai', 'claude-code', 'bin', 'claude.exe')]) {
      if (existsSync(exe)) return exe;
    }
  }
  return 'claude';
}

interface SessionEnd { ok: boolean; timedOut: boolean; text: string }

/** One fresh session. Shows what it's doing as it goes; the full record goes to the log file. */
function runSession(task: Task, opts: { minutes: number; model?: string }, logFile: string): Promise<SessionEnd> {
  const args = [
    '-p', '--output-format', 'stream-json', '--verbose',
    // It may edit files here and run this project's npm scripts. Anything else that would ask is refused.
    '--permission-mode', 'acceptEdits', '--permission-prompts', 'none',
    '--allowedTools', 'Bash(npm run *)', 'Bash(npm test *)', 'PowerShell(npm run *)', 'PowerShell(npm test *)',
    '--disallowedTools', 'Bash(npm run roadmap *)', 'PowerShell(npm run roadmap *)',
    // Leave out personal plugins, hooks and connectors: a session here needs only the repository.
    '--setting-sources', 'project,local', '--strict-mcp-config',
    '--name', `Questline ${task.id}`,
    ...(opts.model ? ['--model', opts.model] : []),
  ];
  return new Promise((resolve, reject) => {
    const log = createWriteStream(logFile);
    const proc = spawn(findClaude(), args, { stdio: ['pipe', 'pipe', 'pipe'] });
    child = proc;
    let result: { is_error?: boolean; result?: string } | null = null;
    let errors = '';
    let rest = '';
    let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; kill(proc); }, opts.minutes * 60_000);

    const onLine = (line: string) => {
      let event;
      try { event = JSON.parse(line); } catch { return; }
      if (event.type === 'result') result = event;
      if (event.type !== 'assistant' || event.parent_tool_use_id) return;
      for (const part of event.message?.content ?? []) {
        if (part.type === 'text' && part.text.trim()) say(`  ${part.text.trim().split('\n')[0].slice(0, 160)}`);
        if (part.type === 'tool_use') {
          const what = part.input?.file_path ?? part.input?.command ?? part.input?.pattern ?? '';
          say(`    · ${part.name} ${String(what).split('\n')[0].replace(process.cwd(), '.').slice(0, 120)}`);
        }
      }
    };
    proc.stdout.setEncoding('utf8').on('data', (chunk: string) => {
      log.write(chunk);
      const parts = (rest + chunk).split('\n');
      rest = parts.pop()!;
      parts.forEach(onLine);
    });
    proc.stderr.setEncoding('utf8').on('data', (chunk: string) => { log.write(chunk); errors += chunk; });
    proc.on('error', (err: NodeJS.ErrnoException) => {
      clearTimeout(timer);
      reject(err.code === 'ENOENT' ? new Stop("Claude Code isn't installed, or this terminal can't find it. See https://code.claude.com/docs/en/setup") : err);
    });
    proc.on('close', (code) => {
      clearTimeout(timer);
      child = null;
      if (rest) onLine(rest);
      log.end();
      resolve({ ok: code === 0 && !!result && !result.is_error, timedOut, text: result?.result || errors.trim() || `Claude Code ended with code ${code}` });
    });
    proc.stdin.on('error', () => { /* it ended before reading; 'close' reports why */ });
    proc.stdin.end(prompt(task));
  });
}

/** Runs the project's checks and returns the first one that fails, with the end of its output. */
async function failedCheck(): Promise<{ name: string; output: string } | null> {
  for (const name of CHECKS) {
    if (interrupted) return null;
    const { code, output } = await new Promise<{ code: number | null; output: string }>((resolve, reject) => {
      const proc = spawn(`npm run ${name}`, { shell: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, NO_COLOR: '1', FORCE_COLOR: '0' } });
      child = proc;
      let output = '';
      proc.stdout.on('data', (d) => { output += d; });
      proc.stderr.on('data', (d) => { output += d; });
      proc.on('error', reject);
      proc.on('close', (code) => { child = null; resolve({ code, output }); });
    });
    say(`  ${code === 0 ? '✓' : '✗'} ${name}`);
    if (code !== 0) return { name, output: output.trim().split('\n').slice(-15).join('\n') };
  }
  return null;
}

// ---------- The loop ----------

/** Roadmap work never lands on main directly, because every push to main goes live. */
function useWorkBranch(): string {
  const current = git('branch', '--show-current').trim();
  if (!current) throw new Stop('Switch to a branch first (git switch main).');
  if (current !== 'main') return current;
  git('fetch', 'origin', 'main');
  const branch = `roadmap/${new Date().toISOString().slice(0, 16).replace(/[T:]/g, '-')}`;
  git('switch', '--no-track', '-c', branch, 'origin/main');
  return branch;
}

function commit(message: string) {
  git('add', '-A');
  git('commit', '-m', message);
}

/** Clears unfinished work out of the way without losing it. Returns whether there was any. */
function setAside(task: Task, why: string): boolean {
  if (!status()) return false;
  git('stash', 'push', '--include-untracked', '-m', `roadmap ${task.id}: ${why}`);
  return true;
}

/** What is wrong with the session's work, or how the task ended. */
async function judge(task: Task, before: { roadmap: string; progress: string }): Promise<{ state: 'done' | 'blocked' } | { problem: string }> {
  const outcome = taskOutcome(before.roadmap, read('roadmap.md'), task.id);
  if ('problem' in outcome) return outcome;
  if (read('progress.md') === before.progress) return { problem: 'progress.md was not updated' };
  const touched = offLimits(status());
  if (touched.length) return { problem: `it changed files that are off limits: ${touched.join(', ')}` };
  say('Checking the work…');
  const failed = await failedCheck();
  return failed ? { problem: `npm run ${failed.name} failed:\n\n\`\`\`\n${failed.output}\n\`\`\`` } : outcome;
}

async function main() {
  const opts = options();
  if (opts.help) return say(HELP);
  if (opts['dry-run']) {
    const task = nextTask(parseTasks(read('roadmap.md')));
    return say(task ? `Next task: ${task.id}: ${task.title}\n\n${prompt(task)}` : 'No open tasks in roadmap.md.');
  }

  if (status()) throw new Stop('There are uncommitted changes here. Commit or stash them first, so they stay apart from the sessions\' work.');
  const branch = useWorkBranch();
  say(`Working on branch ${branch}.`);
  if (!nextTask(parseTasks(read('roadmap.md')))) return say('No open tasks in roadmap.md.');
  if (!existsSync('node_modules')) throw new Stop('Run npm install first.');
  say('Checking that the project is healthy before starting…');
  const broken = await failedCheck();
  if (broken) throw new Stop(`npm run ${broken.name} already fails, so fix that first:\n${broken.output}`);

  mkdirSync('.roadmap', { recursive: true });
  const finished: string[] = [];
  let tries = 0;
  let problem = '';
  try {
    for (let session = 1; session <= opts.max && !interrupted; session++) {
      const before = { roadmap: read('roadmap.md'), progress: read('progress.md') };
      const task = nextTask(parseTasks(before.roadmap));
      if (!task) break;
      const logFile = join('.roadmap', `${new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-')}-${task.id}.jsonl`);
      say(`\nSession ${session}: ${task.id}: ${task.title}\n(full record: ${logFile})`);

      const end = await runSession(task, opts, logFile);
      if (interrupted) { if (setAside(task, 'stopped by hand')) say('The unfinished work is in git stash.'); break; }
      if (!end.ok && !end.timedOut) {
        // Not signed in, usage limit, no network: another session would hit the same wall.
        const kept = setAside(task, 'session ended early');
        throw new Stop(`The session couldn't finish: ${end.text}${kept ? '\nIts unfinished work is in git stash.' : ''}`);
      }

      const verdict = end.timedOut ? { problem: `it ran longer than ${opts.minutes} minutes` } : await judge(task, before);
      if (interrupted) { if (setAside(task, 'stopped by hand')) say('The unchecked work is in git stash.'); break; }
      if ('state' in verdict) {
        commit(verdict.state === 'done' ? `${task.title} (${task.id})` : `Mark ${task.id} as blocked`);
        finished.push(`${verdict.state === 'done' ? '✓' : '!'} ${task.id}: ${task.title}${verdict.state === 'blocked' ? ' (blocked, see progress.md)' : ''}`);
        say(finished.at(-1));
        tries = 0;
        continue;
      }

      tries++;
      say(`✗ ${task.id} was not accepted: ${verdict.problem}`);
      setAside(task, 'not accepted');
      const date = new Date().toLocaleDateString('en-CA');
      writeFileSync('progress.md', addLogEntry(read('progress.md'), `### Failed try at ${task.id}: ${task.title} (${date})\n\nThe work was set aside because ${verdict.problem}`));
      commit(`Note a failed try at ${task.id}`);
      if (tries >= MAX_TRIES) throw new Stop(`${task.id} failed ${MAX_TRIES} times in a row, so it needs a person. Both tries are in git stash.`);
    }
  } catch (err) {
    if (!(err instanceof Stop)) throw err;
    problem = err.message;
  }

  const left = parseTasks(read('roadmap.md')).filter((t) => t.state === 'open').length;
  say(`\n${finished.length ? finished.join('\n') : 'No task was finished.'}\n${left} open ${left === 1 ? 'task' : 'tasks'} left. The work is on branch ${branch}.`);
  if (opts.push) {
    git('push', '-u', 'origin', branch);
    say('Pushed. Open a pull request at https://github.com/junktr0n/questline/pulls');
  }
  if (problem) throw new Stop(problem);
}

main().catch((err) => {
  console.error(`\n${err instanceof Stop ? err.message : err?.stderr || err?.stack || err}`);
  process.exitCode = 1;
});
