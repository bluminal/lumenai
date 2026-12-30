/**
 * Behavioral tests for scripts/clean-config.mjs, which `/synthex:init` Step 1a
 * uses to remove the defaults that older versions copied into a project.
 *
 * The fixture is the config that `init` 2.8.0 wrote, byte for byte. The two
 * promises that matter: nothing changes without --apply, and nothing a person
 * wrote is ever removed.
 *
 * Cost: $0 (no LLM calls).
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { spawnSync } from 'child_process';
import {
  chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, symlinkSync, writeFileSync,
} from 'fs';
import { tmpdir } from 'os';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { parse as parseYaml } from 'yaml';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const PLUGIN = join(ROOT, 'plugins', 'synthex');
const SCRIPT = join(PLUGIN, 'scripts', 'clean-config.mjs');
const STARTER = readFileSync(join(PLUGIN, 'config', 'project-template.yaml'), 'utf8');
const FULL_COPY = readFileSync(join(ROOT, 'tests', 'fixtures', 'init', 'full-copy-2.8.0.yaml'), 'utf8');

let project: string;
let config: string;

beforeEach(() => {
  project = mkdtempSync(join(tmpdir(), 'clean-config-'));
  mkdirSync(join(project, '.synthex'));
  config = join(project, '.synthex', 'config.yaml');
});
afterEach(() => rmSync(project, { recursive: true, force: true }));

function run(...args: string[]) {
  const r = spawnSync(process.execPath, [SCRIPT, ...args], {
    cwd: project,
    env: { ...process.env, CLAUDE_PROJECT_DIR: project },
    encoding: 'utf8',
  });
  return { code: r.status, out: r.stdout, err: r.stderr };
}
const now = () => readFileSync(config, 'utf8');
const swap = (text: string, from: string, to: string) => {
  expect(text.split(from).length, `fixture must contain ${from}`).toBeGreaterThan(1);
  return text.replace(from, to);
};

describe('listing', () => {
  it('names what would go, what is an old default, and the multi-model "off" lines, and changes nothing', () => {
    writeFileSync(config, swap(FULL_COPY, 'max_diff_lines: 300', 'max_diff_lines: 900'));
    const before = now();
    const r = run();
    expect(r.code, r.err).toBe(0);
    expect(r.out).toMatch(/SAME AS TODAY'S DEFAULT \(\d+\)/);
    expect(r.out).toContain('models.profiles.economy.architect.model: opus -> sonnet');
    expect(r.out).toMatch(/MULTI-MODEL REVIEW OFF \(4\)[\s\S]*multi_model_review\.enabled: false/);
    expect(r.out).toMatch(/STAYS \(1\)[\s\S]*code_review\.max_diff_lines: 900/);
    expect(r.out).toContain('Nothing was changed.');
    expect(now()).toBe(before);
    expect(readdirSync(join(project, '.synthex'))).toEqual(['config.yaml']);
  });

  it.each([
    ['the starter', STARTER],
    ['a short hand-written file whose values equal defaults', 'review_loops:\n  max_cycles: 2\ncode_review:\n  max_diff_lines: 300\n'],
    ['an empty file', ''],
  ])('has nothing to say about %s', (_name, text) => {
    writeFileSync(config, text);
    expect(run().out).toBe('Nothing to clean up in .synthex/config.yaml.\n');
    expect(run('--apply', '--drop-multi-model-off').out).toContain('Nothing to clean up');
    expect(now()).toBe(text);
  });
});

describe('cleaning', () => {
  it('turns an untouched full copy into the starter, and saves the old file', () => {
    writeFileSync(config, FULL_COPY);
    const r = run('--apply', '--drop-multi-model-off');
    expect(r.code, r.err).toBe(0);
    expect(now()).toBe(STARTER);
    expect(readFileSync(`${config}.bak`, 'utf8')).toBe(FULL_COPY);
  });

  it('keeps the multi-model "off" lines unless told to drop them', () => {
    writeFileSync(config, FULL_COPY);
    run('--apply');
    expect(parseYaml(now())).toEqual({
      multi_model_review: {
        enabled: false,
        per_command: { review_code: { enabled: false }, write_implementation_plan: { enabled: false } },
      },
      standing_pools: { default_multi_model: false },
    });
  });

  it('keeps changed values, new settings, changed lists and hand-written comments', () => {
    let text = swap(FULL_COPY, 'max_diff_lines: 300', 'max_diff_lines: 900');
    text = swap(text, 'commit_convention: auto', 'commit_convention: conventional');
    text = swap(text, '    - code-reviewer\n', '    - code-reviewer\n    - terraform-plan-reviewer\n');
    text = swap(text, '  min_severity_to_address: high\n', '  min_severity_to_address: high # agreed in March\n');
    text = swap(text, '  max_cycles: 2\n', '  # two rounds is enough for us\n  max_cycles: 2\n');
    text += '\n# ask Kim before changing this\nteam_notes:\n  owner: platform\n';
    writeFileSync(config, text);
    const all = parseYaml(text);
    run('--apply', '--drop-multi-model-off');
    expect(parseYaml(now())).toEqual({
      review_loops: { max_cycles: 2, min_severity_to_address: 'high' },
      code_review: { reviewers: all.code_review.reviewers, max_diff_lines: 900 },
      git: { commit_convention: 'conventional' },
      team_notes: { owner: 'platform' },
    });
    for (const comment of ['agreed in March', 'two rounds is enough for us', 'ask Kim before changing this']) {
      expect(now()).toContain(comment);
    }
  });

  it('keeps everything in a section someone commented on, on the line itself or directly above it', () => {
    let text = swap(FULL_COPY, '\ncode_review:\n', '\ncode_review: # OURS: agreed with Kim\n');
    text = swap(text, '\nworktrees:\n', '\n# OURS: CI depends on these\nworktrees:\n');
    writeFileSync(config, text);
    const all = parseYaml(text);
    run('--apply', '--drop-multi-model-off');
    expect(parseYaml(now())).toEqual({ code_review: all.code_review, worktrees: all.worktrees });
    expect(now()).toContain('code_review: # OURS: agreed with Kim\n');
    expect(now()).toContain('# OURS: CI depends on these\nworktrees:\n');
  });

  it('copies a kept setting as it is, "#" lines inside its text included', () => {
    const shippedComment = FULL_COPY.split('\n').find((l) => l.startsWith('# ') && !l.includes('---'))!;
    const own = `notes: |\n  first\n  ${shippedComment}\n  last\n`;
    writeFileSync(config, FULL_COPY + own);
    const r = run('--apply', '--drop-multi-model-off');
    expect(r.code, r.err).toBe(0);
    expect(now()).toBe(`${STARTER}\n${own}`);
  });

  it('keeps the file mode', () => {
    writeFileSync(config, FULL_COPY);
    chmodSync(config, 0o664);
    run('--apply');
    expect(statSync(config).mode & 0o777).toBe(0o664);
  });

  it('leaves alone what --keep names, by setting or by section', () => {
    writeFileSync(config, FULL_COPY);
    run('--apply', '--drop-multi-model-off', '--keep', 'worktrees, quality.test_runner');
    expect(parseYaml(now())).toEqual({
      quality: { test_runner: 'vitest' },
      worktrees: { base_path: '.claude/worktrees', branch_prefix: 'feature/' },
    });
  });

  it('is quiet on the second run and never overwrites an earlier backup', () => {
    writeFileSync(config, FULL_COPY);
    run('--apply');
    const cleaned = now();
    expect(run('--apply').out).toContain('Nothing to clean up');
    expect(now()).toBe(cleaned);

    writeFileSync(config, FULL_COPY + '\n# second copy\n');
    run('--apply');
    expect(readFileSync(`${config}.bak`, 'utf8')).toBe(FULL_COPY);
    expect(readFileSync(`${config}.bak.1`, 'utf8')).toContain('# second copy');
  });

  it('reads Windows line endings and a missing last newline', () => {
    writeFileSync(config, FULL_COPY.trimEnd().replace(/\n/g, '\r\n'));
    expect(run('--apply', '--drop-multi-model-off').code).toBe(0);
    expect(parseYaml(now())).toBeNull();
  });

  it('writes through a symlink instead of replacing it', () => {
    const real = join(project, 'shared.yaml');
    writeFileSync(real, FULL_COPY);
    symlinkSync(real, config);
    run('--apply', '--drop-multi-model-off');
    expect(lstatSync(config).isSymbolicLink()).toBe(true);
    expect(readFileSync(real, 'utf8')).toBe(STARTER);
  });
});

describe('refusing', () => {
  it.each([
    ['a setting that appears twice', '\nmulti_model_review:\n  enabled: true\n', /"multi_model_review" appears twice/],
    ['tab indentation', '\nextra:\n\tkey: 1\n', /tab/],
    ['a line it cannot read', '\n? odd\n', /cannot read/],
  ])('changes nothing for %s', (_name, extra, message) => {
    writeFileSync(config, FULL_COPY + extra);
    const before = now();
    const r = run('--apply');
    expect(r.code).toBe(3);
    expect(r.err).toMatch(message);
    expect(now()).toBe(before);
    expect(existsSync(`${config}.bak`)).toBe(false);
  });

  it('changes nothing in a file that is not UTF-8', () => {
    const latin1 = Buffer.concat([Buffer.from(FULL_COPY), Buffer.from('# caf\xe9\n', 'latin1')]);
    writeFileSync(config, latin1);
    expect(run('--apply').code).toBe(3);
    expect(readFileSync(config).equals(latin1)).toBe(true);
  });

  it('changes nothing for a missing file, an unknown --keep key, an unknown option, or a file inside the plugin', () => {
    expect(run().code).toBe(2);
    writeFileSync(config, FULL_COPY);
    expect(run('--apply', '--keep', 'worktree').code).toBe(1);
    expect(run('--force').code).toBe(1);
    expect(now()).toBe(FULL_COPY);
    const inPlugin = run(join(PLUGIN, 'config', 'defaults.yaml'), '--apply');
    expect(inPlugin.code).toBe(3);
  });

  it.skipIf(process.getuid?.() === 0)('changes nothing when the backup cannot be written', () => {
    writeFileSync(config, FULL_COPY);
    chmodSync(join(project, '.synthex'), 0o555);
    const r = run('--apply');
    chmodSync(join(project, '.synthex'), 0o755);
    expect(r.code).toBe(5);
    expect(now()).toBe(FULL_COPY);
  });
});
