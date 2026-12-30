/**
 * next-priority tests the merged result: tasks that pass alone can still break
 * each other, so the full suite runs once after a batch is merged.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';

const PLUGIN = join(import.meta.dirname, '..', '..', 'plugins', 'synthex');
const read = (path: string) => readFileSync(join(PLUGIN, path), 'utf8');

describe('next-priority: test the merged result', () => {
  const command = read('commands/next-priority.md');
  const heading = '#### Test the merged result';
  const step = command.slice(command.indexOf(heading), command.indexOf('### 9. Update the Plan'));

  it('sits after the merges and before the plan update', () => {
    const order = ['git merge --ff-only', 'Never use `git worktree remove --force`', heading, '### 9. Update the Plan'];
    const at = order.map((text) => command.indexOf(text));
    expect(Math.min(...at)).toBeGreaterThan(-1);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
  });

  it('runs the full suite once, on the merged branch', () => {
    expect(step).toMatch(/full test suite once/);
    expect(step).toMatch(/branch you merged into/);
  });

  it('on a failure reports it and marks nothing in the batch done', () => {
    expect(step).toMatch(/fails[\s\S]*report[\s\S]*mark no task of this batch "done"/);
    expect(command.slice(command.indexOf('### 9. Update the Plan'))).toMatch(/^.*\n+Once the merged result passes, mark completed tasks as "done"/);
  });

  it('keeps the per-task test run', () => {
    const step7 = command.slice(command.indexOf('### 7. '), command.indexOf('### 8. '));
    expect(step7).toContain('Run the test suite and confirm all tests pass');
  });

  it.each(['loop', 'workspace', 'cloud'])('the %s doc points at it too', (name) => {
    expect(read(`docs/next-priority-${name}.md`)).toMatch(/test the merged result/i);
  });
});
