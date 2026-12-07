/**
 * Layer 1: `--allow-skip` on next-priority — doc wiring plus the loop engine's
 * selection contract (arg parsing, prompt, normalization, result shape).
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  buildResult,
  buildSelectPrompt,
  normalizeSelection,
  validateArgs,
} from '../../plugins/synthex/workflows/lib/loop-engine.mjs';

const root = join(__dirname, '..', '..', 'plugins', 'synthex');
const read = (p: string) => readFileSync(join(root, p), 'utf8');
const base = { runId: 'np-1-i1', loopId: 'np-1', command: 'next-priority', planPath: 'p.md', concurrentTasks: 2 };
const task = (id: string, milestone: string) => ({ id, title: id, milestone, line: 1, description: '', criteria: [] });
const raw = (over = {}) => ({
  done: false, idle: false, blocked_on_human: [], summary: 's',
  tasks: [task('T2', 'M1'), task('T9', 'M2')],
  remaining: ['T1', 'T2', 'T9'], milestone: 'M1', milestone_remaining: ['T1', 'T2'],
  skipped: [{ id: 'T1', blocked_by: 'T0 awaiting [H]' }, { id: 'GHOST', blocked_by: 'x' }],
  ...over,
});

describe('next-priority --allow-skip', () => {
  it('is documented as an opt-in parameter defaulting to off, and in the loop/README docs', () => {
    const row = read('commands/next-priority.md').split('\n').find((l) => l.includes('`--allow-skip`'));
    expect(row).toMatch(/\|\s*off\s*\|\s*No\s*\|/);
    expect(read('commands/next-priority.md')).toContain('docs/next-priority-allow-skip.md');
    expect(read('docs/next-priority-allow-skip.md')).toMatch(/Skipped tasks/);
    expect(read('docs/engines/loop-workflow.md')).toContain('allowSkip');
    expect(read('README.md')).toContain('--allow-skip');
  });

  it('parses allowSkip strictly (default false)', () => {
    expect(validateArgs(base).args.allowSkip).toBe(false);
    expect(validateArgs({ ...base, allowSkip: 'yes' }).args.allowSkip).toBe(false);
    expect(validateArgs({ ...base, allowSkip: true }).args.allowSkip).toBe(true);
  });

  it('adds skip rules to the select prompt only when on', () => {
    expect(buildSelectPrompt(validateArgs(base).args)).not.toContain('--allow-skip is ON');
    expect(buildSelectPrompt(validateArgs({ ...base, allowSkip: true }).args)).toContain('--allow-skip is ON');
  });

  it('without the flag drops out-of-milestone tasks and reports no skips', () => {
    const sel = normalizeSelection(raw(), validateArgs(base).args);
    expect(sel.tasks.map((t: { id: string }) => t.id)).toEqual(['T2']);
    expect(sel.skipped).toEqual([]);
  });

  it('with the flag keeps later-milestone tasks, reports real skips, and is not idle', () => {
    const a = validateArgs({ ...base, allowSkip: true }).args;
    const sel = normalizeSelection(raw(), a);
    expect(sel.tasks.map((t: { id: string }) => t.id)).toEqual(['T2', 'T9']);
    expect(sel.skipped).toEqual([{ id: 'T1', blocked_by: 'T0 awaiting [H]' }]);
    expect(sel.idle).toBe(false);
    const res = buildResult(a, { action: 'work', reason: 'tasks-selected' }, sel);
    expect(res.skipped).toHaveLength(1);
  });
});
