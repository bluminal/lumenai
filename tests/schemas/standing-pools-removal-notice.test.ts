/**
 * Standing review pools go away in the next major version. Every pool command
 * says so before it does anything, and so does each doc that explains pools.
 */

import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '..', '..');
const read = (path: string) => readFileSync(join(ROOT, path), 'utf-8');

const NOTICE =
  'Standing review pools will be removed in the next major version of Synthex. ' +
  'Reviews keep working without them: /synthex:review-code and /synthex:performance-audit start fresh reviewers each time. ' +
  'If you rely on pools, please say so at https://github.com/bluminal/lumenai/issues.';

describe('removal notice for standing review pools', () => {
  it.each(['start-review-team', 'stop-review-team', 'list-teams', 'configure-teams'])(
    '/synthex:%s prints it before its first step',
    (command) => {
      const text = read(`plugins/synthex/commands/${command}.md`);
      const at = text.indexOf(`print this notice once, then continue: "${NOTICE}"`);
      expect(at).toBeGreaterThan(text.indexOf('\n## Workflow\n'));
      expect(at).toBeLessThan(text.indexOf('\n### '));
    },
  );

  it.each([
    'plugins/synthex/docs/standing-pools.md',
    'plugins/synthex/README.md',
    'docs/migrations/synthex-plus.md',
    'AGENTS.md',
  ])('%s announces it', (doc) => {
    expect(read(doc)).toContain('will be removed in the next major version');
  });
});
