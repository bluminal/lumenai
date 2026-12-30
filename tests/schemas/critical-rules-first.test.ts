/**
 * After compaction Claude Code keeps only the first 5,000 tokens of a command.
 * 13,000 characters is a cautious estimate of that, so the rules that hold for
 * the whole run (and, with `--loop`, for every iteration) must end before it.
 */

import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const COMMANDS = join(__dirname, '..', '..', 'plugins', 'synthex', 'commands');
const KEPT_CHARS = 13_000;

describe.each([
  'write-implementation-plan.md',
  'refine-requirements.md',
  'next-priority.md',
  'review-code.md',
])(
  '%s keeps its rules after compaction',
  (file) => {
    const text = readFileSync(join(COMMANDS, file), 'utf-8');

    it.each(['## Critical Requirements', '## Native Looping'])('%s ends in the kept part', (heading) => {
      const parts = text.split(`\n${heading}\n`);
      expect(parts, `${heading} appears once`).toHaveLength(2);
      const end = parts[1].search(/\n## /);
      expect(end, `${heading} is followed by another section`).toBeGreaterThan(0);
      expect(parts[0].length + heading.length + 2 + end).toBeLessThanOrEqual(KEPT_CHARS);
    });
  },
);
