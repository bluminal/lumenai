/**
 * Layer 2: Behavioral fixtures for scripts/init-scaffold.sh — the FR-HM26
 * mechanical scaffold for `/synthex:init` Steps 2 and 8 (Task 39).
 *
 * `init-scaffold.sh [config_path] [--force]` writes the plugin's short
 * starter (config/project-template.yaml) to the project config path (default
 * .synthex/config.yaml) and creates the standard document directories
 * (docs/reqs, docs/plans, docs/specs, docs/specs/decisions,
 * docs/specs/rfcs, docs/runbooks, docs/retros) if they don't already
 * exist. It never overwrites an existing config file unless --force is
 * given, and it never touches the plugin's own config/ files.
 *
 * Task 39 [T] acceptance criteria (docs/plans/harness-modernization.md):
 *   - the written .synthex/config.yaml sets nothing, so personal settings
 *     keep working (it used to be a full copy of defaults.yaml, which
 *     switched them off)
 *   - the document directories exist
 *   - a second run is idempotent
 *   - it works on jq-less and node-less PATHs
 *
 * Every scenario runs against a restricted PATH built the same way as
 * config-get-behavioral.test.ts / loop-idle-wait-behavioral.test.ts:148-165
 * (a symlink dir populated via `bash -c "command -v <tool>"`, which never
 * includes jq, so every case here already proves the jq-less path). A
 * separate node-less PATH (also excluding jq) proves the node-less path.
 * The script itself never shells out to node/jq/python at all, so both
 * PATHs exercise identical code — the point of these tests is to prove
 * that absence, not a fallback branch.
 *
 * Spec: docs/reqs/harness-modernization.md § FR-HM26.
 * Plan: docs/plans/harness-modernization.md Task 39.
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { execFileSync, spawnSync } from 'child_process';
import {
  mkdtempSync,
  rmSync,
  mkdirSync,
  writeFileSync,
  readFileSync,
  symlinkSync,
  existsSync,
  lstatSync,
  statSync,
} from 'fs';
import { tmpdir } from 'os';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { parse as parseYaml } from 'yaml';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = join(__dirname, '..', '..');
const SCRIPT = join(REPO_ROOT, 'plugins', 'synthex', 'scripts', 'init-scaffold.sh');
const DEFAULTS_PATH = join(REPO_ROOT, 'plugins', 'synthex', 'config', 'defaults.yaml');
const DEFAULTS_CONTENT = readFileSync(DEFAULTS_PATH);
const TEMPLATE_PATH = join(REPO_ROOT, 'plugins', 'synthex', 'config', 'project-template.yaml');
const TEMPLATE_CONTENT = readFileSync(TEMPLATE_PATH);
const CONFIG_GET = join(REPO_ROOT, 'plugins', 'synthex', 'scripts', 'lib', 'config-get.sh');

const DOC_DIRS = [
  'docs/reqs',
  'docs/plans',
  'docs/specs',
  'docs/specs/decisions',
  'docs/specs/rfcs',
  'docs/runbooks',
  'docs/retros',
];

let projectDir: string;
let restrictedBin: string | null;

beforeEach(() => {
  projectDir = mkdtempSync(join(tmpdir(), 'init-scaffold-'));
  restrictedBin = null;
});

afterEach(() => {
  rmSync(projectDir, { recursive: true, force: true });
  if (restrictedBin) rmSync(restrictedBin, { recursive: true, force: true });
});

/**
 * A restricted PATH containing only the POSIX tools init-scaffold.sh could
 * plausibly need (bash, cat, mv, mkdir, rm) — built via `bash -c "command -v
 * <tool>"` so it resolves real binaries rather than the calling shell's own
 * aliases. jq is never included. `includeNode` optionally symlinks node in
 * too; every scenario below runs with includeNode both true and false, so
 * node's absence is exercised even though the script never invokes it.
 */
function buildRestrictedPath(includeNode: boolean): string {
  const bin = mkdtempSync(join(tmpdir(), `init-scaffold-bin-${includeNode ? 'node' : 'nonode'}-`));
  const tools = ['bash', 'sh', 'cat', 'mv', 'mkdir', 'rm'];
  for (const tool of tools) {
    const result = spawnSync('bash', ['-c', `command -v ${tool}`], { encoding: 'utf-8' });
    const src = result.stdout.trim();
    if (src) symlinkSync(src, join(bin, tool));
  }
  if (includeNode) {
    const result = spawnSync('bash', ['-c', 'command -v node']);
    const src = result.stdout?.toString().trim();
    if (src) symlinkSync(src, join(bin, 'node'));
  }
  return bin;
}

function restrictedPath(includeNode: boolean): string {
  restrictedBin = buildRestrictedPath(includeNode);
  return restrictedBin;
}

type RunResult = { stdout: string; stderr: string; status: number };

function run(args: string[], pathDir: string): RunResult {
  const bashBin = join(pathDir, 'bash');
  const result = spawnSync(bashBin, [SCRIPT, ...args], {
    cwd: projectDir,
    env: { PATH: pathDir, CLAUDE_PROJECT_DIR: projectDir },
    encoding: 'utf-8',
  });
  return { stdout: result.stdout ?? '', stderr: result.stderr ?? '', status: result.status ?? 1 };
}

function allDocDirsExist(): boolean {
  return DOC_DIRS.every((d) => existsSync(join(projectDir, d)) && statSync(join(projectDir, d)).isDirectory());
}

describe('init-scaffold.sh never writes inside the plugin root (5505e48 rule)', () => {
  // Runs against a throwaway copy of the plugin so a regression can never
  // touch the repo's real defaults.yaml.
  let pluginCopy: string;
  let copyScript: string;
  let copyDefaults: string;

  beforeEach(() => {
    pluginCopy = mkdtempSync(join(tmpdir(), 'init-scaffold-plugin-'));
    execFileSync('cp', ['-R', join(REPO_ROOT, 'plugins', 'synthex', 'scripts'), join(pluginCopy, 'scripts')]);
    mkdirSync(join(pluginCopy, 'config'));
    copyDefaults = join(pluginCopy, 'config', 'defaults.yaml');
    writeFileSync(copyDefaults, DEFAULTS_CONTENT);
    writeFileSync(join(pluginCopy, 'config', 'project-template.yaml'), TEMPLATE_CONTENT);
    copyScript = join(pluginCopy, 'scripts', 'init-scaffold.sh');
  });

  afterEach(() => {
    rmSync(pluginCopy, { recursive: true, force: true });
  });

  function runCopy(args: string[]) {
    return spawnSync('bash', [copyScript, ...args], {
      cwd: projectDir,
      env: { PATH: process.env.PATH ?? '/usr/bin:/bin', CLAUDE_PROJECT_DIR: projectDir },
      encoding: 'utf-8',
    });
  }

  it('refuses (exit 3) when the config path is the plugin defaults.yaml, even with --force', () => {
    const before = statSync(copyDefaults).mtimeMs;
    const r = runCopy([copyDefaults, '--force']);
    expect(r.status).toBe(3);
    expect(r.stderr).toMatch(/inside the plugin root/);
    expect(readFileSync(copyDefaults).equals(DEFAULTS_CONTENT)).toBe(true);
    expect(statSync(copyDefaults).mtimeMs).toBe(before);
  });

  it('refuses a path that reaches the plugin root through ..', () => {
    const sneaky = join(pluginCopy, 'scripts', '..', 'config', 'new.yaml');
    const r = runCopy([sneaky]);
    expect(r.status).toBe(3);
    expect(existsSync(join(pluginCopy, 'config', 'new.yaml'))).toBe(false);
  });

  it('leaves defaults.yaml byte-identical and unmodified after a normal --force run', () => {
    const before = statSync(copyDefaults).mtimeMs;
    expect(runCopy([]).status).toBe(0);
    expect(runCopy(['--force']).status).toBe(0);
    expect(readFileSync(copyDefaults).equals(DEFAULTS_CONTENT)).toBe(true);
    expect(statSync(copyDefaults).mtimeMs).toBe(before);
  });
});

describe('init-scaffold.sh (FR-HM26, Task 39)', () => {
  for (const includeNode of [true, false]) {
    const label = includeNode ? 'node present' : 'node-less (and jq-less) PATH';

    describe(label, () => {
      it('writes the starter, which sets nothing', () => {
        const pathDir = restrictedPath(includeNode);
        const result = run([], pathDir);
        expect(result.status, `stderr: ${result.stderr}`).toBe(0);

        const written = readFileSync(join(projectDir, '.synthex', 'config.yaml'));
        expect(written.equals(TEMPLATE_CONTENT)).toBe(true);
        expect(parseYaml(written.toString())).toBeNull();
      });

      it('creates all seven document directories', () => {
        const pathDir = restrictedPath(includeNode);
        const result = run([], pathDir);
        expect(result.status, `stderr: ${result.stderr}`).toBe(0);
        expect(allDocDirsExist()).toBe(true);
      });

      it('prints a "Created" line for the config file and each directory it created', () => {
        const pathDir = restrictedPath(includeNode);
        const result = run([], pathDir);
        expect(result.stdout).toContain('Created .synthex/config.yaml');
        for (const d of DOC_DIRS) {
          expect(result.stdout).toContain(`Created ${d}/`);
        }
      });

      it('is idempotent for the config file and doc dirs: a second run makes no changes to them and prints no "Created" line', () => {
        // FR-HM27 (Task 46): the commit-convention detection line (below)
        // is NOT gated by this idempotency -- it re-samples and prints on
        // every run, by design, since history can grow between runs. The
        // config file and document directories are still fully idempotent.
        const pathDir = restrictedPath(includeNode);
        const first = run([], pathDir);
        expect(first.status).toBe(0);

        const beforeConfig = readFileSync(join(projectDir, '.synthex', 'config.yaml'));

        const second = run([], pathDir);
        expect(second.status, `stderr: ${second.stderr}`).toBe(0);
        expect(second.stdout).not.toContain('Created');
        expect(second.stdout).toContain('Detected commit convention:');

        const afterConfig = readFileSync(join(projectDir, '.synthex', 'config.yaml'));
        expect(afterConfig.equals(beforeConfig)).toBe(true);
        expect(allDocDirsExist()).toBe(true);
      });

      it('never overwrites a user-modified config without --force', () => {
        const pathDir = restrictedPath(includeNode);
        run([], pathDir);

        const configPath = join(projectDir, '.synthex', 'config.yaml');
        writeFileSync(configPath, 'user_override: true\n');

        const result = run([], pathDir);
        expect(result.status).toBe(0);
        expect(readFileSync(configPath, 'utf-8')).toBe('user_override: true\n');
      });

      it('overwrites an existing config with the starter when --force is given, and saves the old one', () => {
        const pathDir = restrictedPath(includeNode);
        run([], pathDir);

        const configPath = join(projectDir, '.synthex', 'config.yaml');
        writeFileSync(configPath, 'user_override: true\n');

        const result = run(['--force'], pathDir);
        expect(result.status, `stderr: ${result.stderr}`).toBe(0);
        expect(result.stdout).toContain('Created .synthex/config.yaml');

        const written = readFileSync(configPath);
        expect(written.equals(TEMPLATE_CONTENT)).toBe(true);
        expect(readFileSync(`${configPath}.bak`, 'utf-8')).toBe('user_override: true\n');

        writeFileSync(configPath, 'second: true\n');
        run(['--force'], pathDir);
        expect(readFileSync(`${configPath}.bak`, 'utf-8')).toBe('user_override: true\n');
        expect(readFileSync(`${configPath}.bak.1`, 'utf-8')).toBe('second: true\n');
      });

      it('keeps a symlinked config a symlink', () => {
        const pathDir = restrictedPath(includeNode);
        const real = join(projectDir, 'shared.yaml');
        const configPath = join(projectDir, '.synthex', 'config.yaml');
        writeFileSync(real, 'user_override: true\n');
        mkdirSync(join(projectDir, '.synthex'));
        symlinkSync(real, configPath);
        run(['--force'], pathDir);
        expect(lstatSync(configPath).isSymbolicLink()).toBe(true);
        expect(readFileSync(real).equals(TEMPLATE_CONTENT)).toBe(true);
        expect(readFileSync(`${configPath}.bak`, 'utf-8')).toBe('user_override: true\n');
      });

      it('leaves pre-existing document directories untouched (does not re-report them)', () => {
        const pathDir = restrictedPath(includeNode);
        mkdirSync(join(projectDir, 'docs', 'reqs'), { recursive: true });
        writeFileSync(join(projectDir, 'docs', 'reqs', 'main.md'), 'existing PRD\n');

        const result = run([], pathDir);
        expect(result.status).toBe(0);
        expect(result.stdout).not.toContain('Created docs/reqs/');
        expect(readFileSync(join(projectDir, 'docs', 'reqs', 'main.md'), 'utf-8')).toBe('existing PRD\n');
      });

      it('honors a custom config_path argument, relative to the project root', () => {
        const pathDir = restrictedPath(includeNode);
        const result = run(['.synthex/custom.yaml'], pathDir);
        expect(result.status, `stderr: ${result.stderr}`).toBe(0);
        const written = readFileSync(join(projectDir, '.synthex', 'custom.yaml'));
        expect(written.equals(TEMPLATE_CONTENT)).toBe(true);
      });
    });
  }

  it('refuses an unrecognized option with exit 1', () => {
    const pathDir = restrictedPath(true);
    const result = run(['--bogus'], pathDir);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('unknown option');
  });

  it('refuses more than one positional argument with exit 1', () => {
    const pathDir = restrictedPath(true);
    const result = run(['a.yaml', 'b.yaml'], pathDir);
    expect(result.status).toBe(1);
  });

  it('documents its exit codes in a header comment (Task 32 contract)', () => {
    const content = readFileSync(SCRIPT, 'utf-8');
    expect(content).toMatch(/^#\s*Exit codes:\s*$/m);
  });
});

// ---------------------------------------------------------------------------
// FR-HM27 (Task 46, D24): commit-convention detection. init-scaffold.sh
// samples up to 50 commits from `git log` and majority-votes (>=60%) the
// subject pattern into git.commit_convention, printing
// `Detected commit convention: <value> (from <N> commits)` on every run
// (not gated by the config-file idempotency above).
// ---------------------------------------------------------------------------

function buildGitRestrictedPath(): string {
  const bin = mkdtempSync(join(tmpdir(), 'init-scaffold-bin-git-'));
  const tools = ['bash', 'sh', 'cat', 'mv', 'mkdir', 'rm', 'sed', 'grep', 'git'];
  for (const tool of tools) {
    const result = spawnSync('bash', ['-c', `command -v ${tool}`], { encoding: 'utf-8' });
    const src = result.stdout.trim();
    if (src) symlinkSync(src, join(bin, tool));
  }
  return bin;
}

// CI runners have no global git identity; every test commit must carry one.
const GIT_ENV = {
  ...process.env,
  GIT_AUTHOR_NAME: 'Test',
  GIT_AUTHOR_EMAIL: 'test@example.com',
  GIT_COMMITTER_NAME: 'Test',
  GIT_COMMITTER_EMAIL: 'test@example.com',
};

function commitAll(dir: string, subjects: string[]) {
  const env = GIT_ENV;
  execFileSync('git', ['init', '-q'], { cwd: dir, env });
  for (const subject of subjects) {
    execFileSync('git', ['commit', '-q', '--allow-empty', '-m', subject], { cwd: dir, env });
  }
}

describe('init-scaffold.sh commit-convention detection (FR-HM27, D24, Task 46)', () => {
  let gitBin: string;

  beforeEach(() => {
    gitBin = buildGitRestrictedPath();
  });

  afterEach(() => {
    rmSync(gitBin, { recursive: true, force: true });
  });

  function runWithGit(): RunResult {
    const bashBin = join(gitBin, 'bash');
    const result = spawnSync(bashBin, [SCRIPT], {
      cwd: projectDir,
      env: { PATH: gitBin, CLAUDE_PROJECT_DIR: projectDir },
      encoding: 'utf-8',
    });
    return { stdout: result.stdout ?? '', stderr: result.stderr ?? '', status: result.status ?? 1 };
  }

  it('detects a >=60% Conventional Commits majority and writes "conventional"', () => {
    commitAll(projectDir, [
      'feat: add x',
      'fix: correct y',
      'feat(scope): add z',
      'docs: update readme',
      'random subject with no prefix',
    ]);
    const result = runWithGit();
    expect(result.status, `stderr: ${result.stderr}`).toBe(0);
    expect(result.stdout).toContain('Detected commit convention: conventional (from 5 commits)');
    const config = readFileSync(join(projectDir, '.synthex', 'config.yaml'), 'utf-8');
    expect(config).toMatch(/^\s*commit_convention:\s*conventional\s*$/m);
  });

  it('detects a >=60% plain (no-prefix) majority and writes "plain"', () => {
    commitAll(projectDir, ['add feature x', 'fix the bug', 'update docs', 'feat: one conventional one']);
    const result = runWithGit();
    expect(result.status, `stderr: ${result.stderr}`).toBe(0);
    expect(result.stdout).toContain('Detected commit convention: plain (from 4 commits)');
    const config = readFileSync(join(projectDir, '.synthex', 'config.yaml'), 'utf-8');
    expect(config).toMatch(/^\s*commit_convention:\s*plain\s*$/m);
  });

  it('prints "auto" but does not write it when no single pattern reaches a 60% majority', () => {
    commitAll(projectDir, ['feat: a', 'fix: b', 'plain subject c', 'PROJ-1: d', ':sparkles: e']);
    const result = runWithGit();
    expect(result.status, `stderr: ${result.stderr}`).toBe(0);
    expect(result.stdout).toContain('Detected commit convention: auto (from 5 commits)');
    const config = readFileSync(join(projectDir, '.synthex', 'config.yaml'), 'utf-8');
    // Writing "auto" would hide a commit_convention from the user's personal settings.
    expect(parseYaml(config)).toBeNull();
  });

  it('prints "auto (from 0 commits)" and leaves the starter as is when there is no git history', () => {
    // No `git init` in this project dir at all.
    const result = runWithGit();
    expect(result.status, `stderr: ${result.stderr}`).toBe(0);
    expect(result.stdout).toContain('Detected commit convention: auto (from 0 commits)');
    const config = readFileSync(join(projectDir, '.synthex', 'config.yaml'));
    expect(config.equals(TEMPLATE_CONTENT)).toBe(true);
  });

  it('re-detects on every run, but never replaces a value that is already set, "auto" included', () => {
    commitAll(projectDir, ['random one', 'random two', 'random three']);
    const first = runWithGit();
    expect(first.stdout).toContain('Detected commit convention: plain (from 3 commits)');

    // 3 pre-existing plain commits + 5 new conventional ones = 5/8 = 62.5%,
    // clearing the 60% majority threshold.
    for (const subject of ['feat: a', 'fix: b', 'chore: c', 'docs: d', 'refactor: e']) {
      execFileSync('git', ['commit', '-q', '--allow-empty', '-m', subject], { cwd: projectDir, env: GIT_ENV });
    }

    const configPath = join(projectDir, '.synthex', 'config.yaml');
    const second = runWithGit();
    expect(second.stdout).toContain('Detected commit convention: conventional (from 8 commits)');
    expect(second.stdout).toContain('Kept git.commit_convention: plain, already set in .synthex/config.yaml');
    expect(readFileSync(configPath, 'utf-8')).toMatch(/^\s*commit_convention:\s*plain\s*$/m);

    const auto = readFileSync(configPath, 'utf-8').replace('plain', 'auto # ask Kim');
    writeFileSync(configPath, auto);
    expect(runWithGit().stdout).toContain('Kept git.commit_convention: auto, already set');
    expect(readFileSync(configPath, 'utf-8')).toBe(auto);
  });

  it('adds the convention later to a starter that was created before there were commits, once', () => {
    runWithGit();
    commitAll(projectDir, ['feat: a', 'fix: b']);
    runWithGit();
    runWithGit();
    const config = readFileSync(join(projectDir, '.synthex', 'config.yaml'), 'utf-8');
    expect(parseYaml(config)).toEqual({ git: { commit_convention: 'conventional' } });
    expect(config.startsWith(TEMPLATE_CONTENT.toString())).toBe(true);
  });

  it('never replaces a chosen convention with "auto"', () => {
    mkdirSync(join(projectDir, '.synthex'));
    const chosen = 'git:\n  commit_convention: conventional # agreed\n';
    writeFileSync(join(projectDir, '.synthex', 'config.yaml'), chosen);
    expect(runWithGit().stdout).toContain('Detected commit convention: auto (from 0 commits)');
    expect(readFileSync(join(projectDir, '.synthex', 'config.yaml'), 'utf-8')).toBe(chosen);
  });

  it('never adds a git block to a config init did not create', () => {
    commitAll(projectDir, ['feat: a', 'fix: b']);
    mkdirSync(join(projectDir, '.synthex'));
    const byHand = '# our settings\ncode_review:\n  max_diff_lines: 900\n';
    writeFileSync(join(projectDir, '.synthex', 'config.yaml'), byHand);
    expect(runWithGit().stdout).toContain('Detected commit convention: conventional');
    expect(readFileSync(join(projectDir, '.synthex', 'config.yaml'), 'utf-8')).toBe(byHand);
  });
});

// ---------------------------------------------------------------------------
// The bug behind the starter: init used to copy every default into the
// project, and project values outrank personal ones.
// ---------------------------------------------------------------------------

describe('personal settings survive init', () => {
  let xdg: string;

  beforeEach(() => {
    xdg = mkdtempSync(join(tmpdir(), 'init-scaffold-xdg-'));
  });

  afterEach(() => {
    rmSync(xdg, { recursive: true, force: true });
  });

  const env = () => ({ ...process.env, CLAUDE_PROJECT_DIR: projectDir, XDG_CONFIG_HOME: xdg });
  const resolveKey = (key: string) =>
    spawnSync('bash', [CONFIG_GET, key], { cwd: projectDir, env: env(), encoding: 'utf-8' }).stdout.trim();

  it('keeps multi-model review, the model profile and the commit convention from the personal file', () => {
    mkdirSync(join(xdg, 'synthex'));
    writeFileSync(
      join(xdg, 'synthex', 'config.yaml'),
      'multi_model_review:\n  enabled: true\nmodels:\n  profile: economy\ngit:\n  commit_convention: conventional\n'
    );
    const init = spawnSync('bash', [SCRIPT], { cwd: projectDir, env: env(), encoding: 'utf-8' });
    expect(init.status, init.stderr).toBe(0);

    expect(resolveKey('multi_model_review.enabled')).toBe('true');
    expect(resolveKey('models.profile')).toBe('economy');
    expect(resolveKey('git.commit_convention')).toBe('conventional');
  });

  it('without personal settings, settings still resolve to the shipped defaults', () => {
    spawnSync('bash', [SCRIPT], { cwd: projectDir, env: env(), encoding: 'utf-8' });
    const defaults = parseYaml(DEFAULTS_CONTENT.toString());
    expect(resolveKey('multi_model_review.enabled')).toBe(String(defaults.multi_model_review.enabled));
    expect(resolveKey('models.profile')).toBe(defaults.models.profile);
    expect(resolveKey('code_review.max_diff_lines')).toBe(String(defaults.code_review.max_diff_lines));
    expect(resolveKey('implementation_plan.review_loops.max_cycles')).toBe(
      String(defaults.implementation_plan.review_loops.max_cycles)
    );
  });
});
