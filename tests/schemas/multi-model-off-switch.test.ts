/**
 * A personal "off" for multi-model review keeps code away from outside tools,
 * whatever a project's committed config asks for (README, "Off by default").
 *
 * 1. Both settings readers (config-get.sh with and without node, and the MCP
 *    mergeConfig) answer the same table of personal files the same way, and
 *    anything they cannot read counts as off.
 * 2. The runner scripts send nothing when it is off.
 * 3. Every command, agent and doc that decides on multi-model review or
 *    starts an outside tool asks the shared switch.
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { execFileSync, spawnSync } from 'child_process';
import {
  chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, writeFileSync,
} from 'fs';
import { tmpdir } from 'os';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { mergeConfig } from '../../packages/synthex-mcp/src/lib/config-merger.js';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const PLUGIN = join(REPO, 'plugins', 'synthex');
const CONFIG_GET = join(PLUGIN, 'scripts', 'lib', 'config-get.sh');
const KEY = 'multi_model_review.enabled';

let root: string;
let proj: string;
let xdg: string;
let noNode: string;

beforeEach(() => {
  root = realpathSync(mkdtempSync(join(tmpdir(), 'mm-off-')));
  proj = join(root, 'proj');
  xdg = join(root, 'xdg');
  noNode = join(root, 'bin');
  [proj, xdg, noNode].forEach((d) => mkdirSync(d));
  for (const tool of ['bash', 'awk']) {
    symlinkSync(execFileSync('bash', ['-c', `command -v ${tool}`], { encoding: 'utf8' }).trim(), join(noNode, tool));
  }
});
afterEach(() => {
  if (existsSync(join(xdg, 'synthex'))) chmodSync(join(xdg, 'synthex'), 0o755);
  rmSync(root, { recursive: true, force: true });
});

const block = (value: string) => `multi_model_review:\n  enabled: ${value}\n`;
const ON = `multi_model_review:
  enabled: true
  reviewers: [codex-review-prompter]
  per_command:
    review_code:
      enabled: true
    write_implementation_plan:
      enabled: true
`;

function write(path: string, text: string): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
}
const personal = (text: string) => write(join(xdg, 'synthex', 'config.yaml'), text);
const project = (text: string, dir = proj) => write(join(dir, '.synthex', 'config.yaml'), text);

function get(args: string[], opts: { node?: boolean; dir?: string } = {}): string {
  const dir = opts.dir ?? proj;
  const r = spawnSync('bash', [CONFIG_GET, ...args], {
    cwd: dir,
    encoding: 'utf8',
    env: {
      ...process.env,
      CLAUDE_PROJECT_DIR: dir,
      XDG_CONFIG_HOME: xdg,
      ...(opts.node === false ? { PATH: noNode } : {}),
    },
  });
  expect(r.status).toBe(0);
  return r.stdout.trim();
}

async function mcp(dir = proj): Promise<Record<string, any>> {
  const before = process.env.XDG_CONFIG_HOME;
  process.env.XDG_CONFIG_HOME = xdg;
  try {
    return (await mergeConfig(join(dir, '.synthex', 'config.yaml'))).multi_model_review as Record<string, any>;
  } finally {
    if (before === undefined) delete process.env.XDG_CONFIG_HOME;
    else process.env.XDG_CONFIG_HOME = before;
  }
}

/** Every reader's answer to "is multi-model review on here?". */
async function allReaders(dir = proj): Promise<Record<string, unknown>> {
  return {
    'config-get, node': get([KEY], { dir }),
    'config-get, awk only': get([KEY], { dir, node: false }),
    'switch, node': get(['--multi-model', 'review-code'], { dir }),
    'switch, awk only': get(['--multi-model', 'review-code'], { dir, node: false }),
    mcp: (await mcp(dir)).enabled,
  };
}
const answers = (on: boolean) => ({
  'config-get, node': String(on),
  'config-get, awk only': String(on),
  'switch, node': on ? 'on' : 'off',
  'switch, awk only': on ? 'on' : 'off',
  mcp: on,
});

describe('the project says on, the personal file decides', () => {
  const OFF: [string, string][] = [
    ['false', block('false')],
    ['False', block('False')],
    ['FALSE', block('FALSE')],
    ['no', block('no')],
    ['No', block('No')],
    ['off', block('off')],
    ['OFF', block('OFF')],
    ['"false"', block('"false"')],
    ["'no'", block("'no'")],
    ['false with a comment', block('false   # never')],
    ['0', block('0')],
    ['a word that is not a switch', block('disabled')],
    ['an empty value', block('')],
    ['only a comment as value', block('# todo')],
    ['an unterminated quote', block('"true')],
    ['quoted keys', '"multi_model_review":\n  \'enabled\': false\n'],
    ['a space before the colon', 'multi_model_review :\n  enabled : false\n'],
    ['the block on one line', 'multi_model_review: { enabled: false }\n'],
    ['the block itself set to false', 'multi_model_review: false\n'],
    ['the whole file in JSON', '{ "multi_model_review": { "enabled": false } }\n'],
    ['Windows line endings', 'multi_model_review:\r\n  enabled: false\r\n'],
    ['a byte order mark', '\uFEFFmulti_model_review:\n  enabled: false\n'],
    ['UTF-16 text', '\uFEFFm\0u\0l\0t\0i\0'],
    ['the dotted name on one line', 'multi_model_review.enabled: false\n'],
    ['a merged-in block', 'base: &b\n  enabled: false\nmulti_model_review:\n  <<: *b\n'],
    ['an anchor on the block', 'multi_model_review: &mm\n  enabled: false\n'],
    ['a missing colon on the block', 'multi_model_review\n  enabled: false\n'],
    ['no space after the colon', 'multi_model_review:\n  enabled:false\n'],
    ['an equals sign', 'multi_model_review:\n  enabled = false\n'],
    ['off after a list at the same indent', 'multi_model_review:\n  reviewers:\n  - codex-review-prompter\n  enabled: false\n'],
    ['an unclosed bracket', 'code_review:\n  spec_paths: [docs\nmulti_model_review:\n  enabled: true\n'],
    ['said twice, off last', 'multi_model_review:\n  enabled: true\n  enabled: false\n'],
  ];
  it.each(OFF)('off: %s', async (_label, text) => {
    project(ON);
    personal(text);
    expect(await allReaders()).toEqual(answers(false));
  });

  const STAYS_ON: [string, string][] = [
    ['an empty file', ''],
    ['only comments', '# multi_model_review:\n#   enabled: false\n'],
    ['other settings', 'code_review:\n  max_diff_lines: 500\n  spec_paths: [\n    docs/specs,\n    docs/adr\n  ]\n  reviewers:\n  - prompt: |\n      multi_model_review is fine\n    label: x\n'],
    ['the block with every line commented out', 'multi_model_review:\n#  enabled: false\n'],
    ['the block without the switch', 'multi_model_review:\n  strict_mode: true\n  reviewers:\n  - codex-review-prompter\n  aggregator: { command: auto }\n'],
    ['true', block('true')],
    ['Yes', block('Yes')],
    ['"on"', block('"on"')],
    ['a document marker first', `---\n${block('true')}`],
  ];
  it.each(STAYS_ON)('still on: %s', async (_label, text) => {
    project(ON);
    personal(text);
    expect(await allReaders()).toEqual(answers(true));
  });

  it('a personal file that exists but cannot be read is off', async () => {
    project(ON);
    mkdirSync(join(xdg, 'synthex', 'config.yaml'), { recursive: true }); // a folder in its place
    expect(await allReaders()).toEqual(answers(false));
    rmSync(join(xdg, 'synthex', 'config.yaml'), { recursive: true });
    symlinkSync(join(root, 'gone.yaml'), join(xdg, 'synthex', 'config.yaml')); // a broken link
    expect(await allReaders()).toEqual(answers(false));
  });

  it.skipIf(process.getuid?.() === 0)('a personal file or folder without read permission is off', async () => {
    project(ON);
    personal(block('false'));
    chmodSync(join(xdg, 'synthex', 'config.yaml'), 0o000);
    expect(await allReaders()).toEqual(answers(false));
    chmodSync(join(xdg, 'synthex'), 0o000);
    expect(await allReaders()).toEqual(answers(false));
  });
});

describe('every layer can switch it off', () => {
  it.each([
    ['config.local.yaml', '.synthex/config.local.yaml'],
    ['the legacy synthex-plus file', '.synthex-plus/config.yaml'],
  ])('%s', async (_label, file) => {
    project(ON);
    write(join(proj, file), block('No'));
    expect(await allReaders()).toEqual(answers(false));
  });

  it('the project, when the person says on', async () => {
    personal(ON);
    project(block('off'));
    expect(await allReaders()).toEqual(answers(false));
  });

  it('config.local.yaml of the main checkout, seen from a linked worktree', async () => {
    const main = join(root, 'main');
    const tree = join(root, 'tree');
    const git = (dir: string, ...args: string[]) =>
      execFileSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'commit.gpgsign=false', ...args], { stdio: 'ignore' });
    mkdirSync(main);
    git(main, 'init');
    git(main, 'commit', '--allow-empty', '-m', 'x');
    git(main, 'worktree', 'add', tree);
    project(ON, tree);
    expect(await allReaders(tree)).toEqual(answers(true));
    write(join(main, '.synthex', 'config.local.yaml'), block('false'));
    expect(await allReaders(tree)).toEqual(answers(false));
  });

  it('a config file passed with config_path', () => {
    project(ON);
    write(join(root, 'other.yaml'), block('false'));
    expect(get(['--multi-model', 'review-code', join(root, 'other.yaml')])).toBe('off');
  });

  it('a pool default: a personal off beats the project', async () => {
    project('standing_pools:\n  default_multi_model: true\n');
    expect(get(['standing_pools.default_multi_model'])).toBe('true');
    personal('standing_pools:\n  default_multi_model: No\n');
    expect(get(['standing_pools.default_multi_model'])).toBe('false');
    expect(get(['standing_pools.default_multi_model'], { node: false })).toBe('false');
  });
});

describe('config-get.sh --multi-model', () => {
  const both = (...args: string[]) => [get(['--multi-model', ...args]), get(['--multi-model', ...args], { node: false })];

  it('is unset when nobody said anything: the shipped default is not a vote', () => {
    expect(both('review-code')).toEqual(['unset', 'unset']);
  });

  it('needs the main switch and the command switch', () => {
    project(block('true'));
    expect(both('review-code')).toEqual(['unset', 'unset']);
    project(ON);
    expect(both('review-code')).toEqual(['on', 'on']);
    expect(both('write-implementation-plan')).toEqual(['on', 'on']);
  });

  it('off for one command leaves the other on', async () => {
    project(ON);
    personal('multi_model_review:\n  per_command:\n    review_code:\n      enabled: False\n');
    expect(both('review-code')).toEqual(['off', 'off']);
    expect(both('write-implementation-plan')).toEqual(['on', 'on']);
    const block_ = await mcp();
    expect(block_.per_command.review_code.enabled).toBe(false);
    expect(block_.per_command.write_implementation_plan.enabled).toBe(true);
  });

  it('without a command it answers for the main switch', () => {
    project(block('true'));
    expect(both()).toEqual(['on', 'on']);
    personal(block('no'));
    expect(both()).toEqual(['off', 'off']);
  });
});

describe('the runner scripts send nothing when it is off', () => {
  /** Runs a real runner with a stub CLI that records every call. */
  function review(cli: 'grok' | 'cursor', args: string[] = [], envelopeExtra: object = {}) {
    const stubs = join(root, 'stubs');
    const calls = join(root, 'calls');
    mkdirSync(stubs, { recursive: true });
    write(calls, '');
    const stub = join(stubs, cli === 'grok' ? 'grok' : 'cursor-agent');
    writeFileSync(stub, `#!/bin/bash\necho "$*" >> '${calls}'\nexit 1\n`);
    chmodSync(stub, 0o755);
    write(join(proj, 'in.json'), JSON.stringify({
      command: 'review-code',
      context_bundle: { manifest: { artifact: { path: 'a.js' } }, files: [{ path: 'a.js', content: 'secret()' }] },
      config: { model: 'gpt-5.6-sol-high', family: 'openai', raw_output_path: 'raw.json', ...envelopeExtra },
    }));
    const r = spawnSync('bash', [join(PLUGIN, 'scripts', 'adapters', `${cli}-review.sh`), '--input', 'in.json', ...args], {
      cwd: proj,
      encoding: 'utf8',
      timeout: 30_000,
      env: {
        ...process.env,
        PATH: `${stubs}:${process.env.PATH}`,
        HOME: join(root, 'home'),
        CLAUDE_PROJECT_DIR: proj,
        XDG_CONFIG_HOME: xdg,
      },
    });
    return { envelope: JSON.parse(r.stdout), calls: readFileSync(calls, 'utf8') };
  }

  it.each(['grok', 'cursor'] as const)('%s: a personal off stops the run before the CLI starts', (cli) => {
    project(ON);
    personal(block('No'));
    const { envelope, calls } = review(cli);
    expect(calls).toBe('');
    expect(envelope).toMatchObject({ status: 'failed', error_code: 'cli_failed', findings: [] });
    expect(envelope.error_message).toMatch(/switched off/);
  });

  it.each(['grok', 'cursor'] as const)('%s: a project cannot fake the typed flag through its settings', (cli) => {
    project(ON);
    personal(block('false'));
    expect(review(cli, [], { multi_model_flag: true }).calls).toBe('');
  });

  it.each(['grok', 'cursor'] as const)('%s: a typed --multi-model still runs it', (cli) => {
    personal(block('false'));
    expect(review(cli, ['--multi-model']).calls).not.toBe('');
  });

  it.each(['grok', 'cursor'] as const)('%s: runs when nobody switched it off', (cli) => {
    expect(review(cli).calls).not.toBe('');
  });
});

describe('every place that decides or starts an outside tool asks the switch', () => {
  const read = (p: string) => readFileSync(join(PLUGIN, p), 'utf8');
  const SWITCH = 'config-get.sh --multi-model';

  it.each([
    ['commands/review-code.md', 'review-code "@{config_path}"'],
    ['commands/write-implementation-plan.md', 'write-implementation-plan "@{config_path}"'],
  ])('%s goes multi-model only on an exact "on"', (file, args) => {
    const text = read(file);
    expect(text).toContain(`${SWITCH} ${args}`);
    expect(text).toMatch(/only if it prints exactly `on`/);
  });

  it.each([
    'agents/multi-model-review-orchestrator.md',
    'docs/adapter-common.md',
    'docs/standing-pool-routing.md',
    'docs/standing-pool-routing-performance-audit.md',
    'commands/start-review-team.md',
  ])('%s', (file) => {
    expect(read(file)).toContain(SWITCH);
    expect(read(file)).toContain('multi_model_flag');
  });

  it('every adapter agent runs the check before its first step', () => {
    const adapters = readdirSync(join(PLUGIN, 'agents')).filter((f) => f.endsWith('-review-prompter.md'));
    expect(adapters).toHaveLength(8);
    for (const f of adapters) {
      const text = read(`agents/${f}`);
      const check = text.search(/Off switch/);
      expect(check, f).toBeGreaterThan(-1);
      expect(check, f).toBeLessThan(text.indexOf('### 1. CLI Presence Check'));
    }
  });

  it('the typed flag reaches the orchestrator from both commands and the workflow engine', () => {
    for (const f of ['docs/multi-model-decision.md', 'docs/plan-multi-model.md', 'docs/capability-ladder.md', 'workflows/review-code-engine.js']) {
      expect(read(f), f).toContain('multi_model_flag');
    }
  });

  it('no command or doc resolves multi-model settings from the project file alone', () => {
    for (const f of ['docs/plan-multi-model.md', 'docs/multi-model-decision.md', 'agents/multi-model-review-orchestrator.md']) {
      expect(read(f), f).not.toMatch(/\.synthex\/config\.yaml`? (merged onto|\+) `?defaults\.yaml/);
    }
  });
});
