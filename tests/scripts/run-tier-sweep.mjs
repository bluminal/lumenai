#!/usr/bin/env node

/**
 * Model/effort sweep over the planted-issue cases in eval-cases.json
 * (ADR-001 amendment 2026-12; D28 decision rule).
 *
 * `claude plugin eval` (run-evals.mjs) runs each agent at its frontmatter
 * tier only, behind a relaying top-level session. To compare tiers this
 * script calls the agent (or command) body directly, the way
 * tests/helpers/invoke-agent.ts does, once per (case, model, effort, run):
 *
 *   claude -p <input> --system-prompt <body> --model <id> --effort <level>
 *
 * with tools, MCP servers, settings and skills switched off, so nothing
 * from the operator's own setup reaches the model. Every run records the
 * model id and effort that actually ran (from the CLI result and the
 * session transcript), tokens and cost.
 *
 * Usage:
 *   node tests/scripts/run-tier-sweep.mjs --arm claude-opus-5-6:high \
 *        --arm claude-sonnet-5-6:high --suite architect --max-cost-usd 40
 *   node tests/scripts/run-tier-sweep.mjs --judge --max-cost-usd 40
 *   node tests/scripts/run-tier-sweep.mjs --report
 *
 * Options:
 *   --arm <model>:<effort>  Tier to run (repeatable)
 *   --suite <name>          architect | product-manager | security-reviewer |
 *                           ... (an agent name) | driver (repeatable)
 *   --case <id>             Only this case (repeatable)
 *   --runs <n>              Runs per case and arm (default 3, per D28)
 *   --concurrency <n>       Parallel runs (default 2)
 *   --max-cost-usd <usd>    Hard ceiling on CUMULATIVE spend recorded in the
 *                           state dir (runs + judge + ledger.json extraUsd);
 *                           checked before every launch. Required to spend.
 *   --judge                 Blind-grade architect/product-manager outputs
 *                           (the judge never sees which tier wrote them)
 *   --report                Print the markdown comparison and exit
 *   --state-dir <dir>       Default tests/.eval-cache/tier-sweep (gitignored)
 *
 * Results are resumable: a finished run is never paid for twice.
 */

import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const manifest = JSON.parse(readFileSync(join(repoRoot, 'tests', 'scripts', 'eval-cases.json'), 'utf-8'));
const JUDGE_MODEL = 'claude-sonnet-5-6';
const JUDGED_AGENTS = new Set(['architect', 'product-manager']);

function parseArgs(argv) {
  const o = { arms: [], suites: [], cases: [], runs: 3, concurrency: 2, maxCostUsd: undefined, judge: false, report: false,
    stateDir: join(repoRoot, 'tests', '.eval-cache', 'tier-sweep') };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--arm') o.arms.push(argv[++i]);
    else if (a === '--suite') o.suites.push(argv[++i]);
    else if (a === '--case') o.cases.push(argv[++i]);
    else if (a === '--runs') o.runs = Number(argv[++i]);
    else if (a === '--concurrency') o.concurrency = Number(argv[++i]);
    else if (a === '--max-cost-usd') o.maxCostUsd = Number(argv[++i]);
    else if (a === '--judge') o.judge = true;
    else if (a === '--report') o.report = true;
    else if (a === '--state-dir') o.stateDir = resolve(argv[++i]);
    else throw new Error(`Unknown argument: ${a}`);
  }
  return o;
}

const stripFrontmatter = (s) => s.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '');
const FENCE = { diff: 'diff', json: 'json', text: 'text' };

/** All cases in one shape: { id, suite, body (system prompt), input (user turn), plantedIssues }. */
function loadCases() {
  const read = (rel) => readFileSync(join(repoRoot, rel), 'utf-8');
  const agents = manifest.cases.map((c) => ({
    ...c,
    suite: c.agent,
    body: stripFrontmatter(read(`plugins/synthex/agents/${c.agent}.md`)),
    input: [c.extraContext || 'Review the following.', '', `\`\`\`${FENCE[c.fixtureType] || 'text'}`, read(c.fixture).trimEnd(), '```'].join('\n'),
  }));
  const drivers = (manifest.driverCases || []).map((c) => ({
    ...c,
    suite: 'driver',
    body: stripFrontmatter(read(`plugins/synthex/commands/${c.command}.md`)),
    input: read(c.fixture),
  }));
  return [...agents, ...drivers];
}

function claude(args, timeoutMs = 20 * 60 * 1000) {
  // Empty scratch cwd: no CLAUDE.md, no project settings, no repo to read.
  const cwd = mkdtempSync(join(tmpdir(), 'tier-sweep-'));
  return new Promise((res) => {
    execFile('claude', [...args, '--tools', '', '--strict-mcp-config', '--setting-sources', '', '--disable-slash-commands', '--output-format', 'json'],
      { cwd, timeout: timeoutMs, maxBuffer: 64 * 1024 * 1024 }, (error, stdout) => {
        try { res(JSON.parse(stdout)); } catch { res({ is_error: true, result: String(error || 'unparseable CLI output') }); }
      });
  });
}

/** Effort as recorded on the session's assistant turns (docs/specs/harness-modernization/spikes.md, OQ-4). */
function recordedEffort(sessionId) {
  const root = join(homedir(), '.claude', 'projects');
  if (!sessionId || !existsSync(root)) return null;
  for (const d of readdirSync(root)) {
    const f = join(root, d, `${sessionId}.jsonl`);
    if (!existsSync(f)) continue;
    const efforts = new Set();
    for (const line of readFileSync(f, 'utf-8').split('\n')) {
      if (!line.includes('"type":"assistant"')) continue;
      try { const r = JSON.parse(line); if (r.type === 'assistant') efforts.add(String(r.effort ?? 'unrecorded')); } catch { /* partial line */ }
    }
    return [...efforts].join(',') || null;
  }
  return null;
}

function grade(c, output) {
  const regex = c.plantedIssues.map((i) => new RegExp(i.pattern, i.flags || '').test(output));
  const falseAlarms = c.falseAlarmPattern ? (output.match(new RegExp(c.falseAlarmPattern, 'g')) || []).length : null;
  return { regex, falseAlarms };
}

const runPath = (o, c, arm, n) => join(o.stateDir, 'runs', c.id, arm.replace(':', '_'), `${n}.json`);
const readJson = (f) => JSON.parse(readFileSync(f, 'utf-8'));

function allRuns(o) {
  const out = [];
  const root = join(o.stateDir, 'runs');
  if (!existsSync(root)) return out;
  for (const id of readdirSync(root)) for (const arm of readdirSync(join(root, id))) for (const f of readdirSync(join(root, id, arm))) {
    out.push({ file: join(root, id, arm, f), ...readJson(join(root, id, arm, f)) });
  }
  return out;
}

function spent(o) {
  const ledger = join(o.stateDir, 'ledger.json');
  const extra = existsSync(ledger) ? readJson(ledger).extraUsd || 0 : 0;
  return extra + allRuns(o).reduce((s, r) => s + (r.costUsd || 0) + (r.judge?.costUsd || 0), 0);
}

async function pool(jobs, n) {
  const queue = [...jobs];
  await Promise.all(Array.from({ length: n }, async () => { while (queue.length) await queue.shift()(); }));
}

async function sweep(o, cases) {
  if (o.maxCostUsd === undefined) throw new Error('--max-cost-usd is required to run paid calls');
  let stopped = false;
  const jobs = [];
  for (const c of cases) for (const arm of o.arms) for (let n = 1; n <= o.runs; n++) {
    const file = runPath(o, c, arm, n);
    if (existsSync(file)) continue;
    jobs.push(async () => {
      // Ceiling check before each launch; overrun is bounded to runs in flight.
      if (stopped || spent(o) >= o.maxCostUsd) { stopped = true; return; }
      const [model, effort] = arm.split(':');
      const r = await claude(['-p', c.input, '--system-prompt', c.body, '--model', model, '--effort', effort]);
      if (r.is_error || typeof r.result !== 'string') { console.error(`[fail] ${c.id} ${arm} #${n}: ${String(r.result).slice(0, 200)}`); return; }
      const usage = r.modelUsage || {};
      const primary = Object.entries(usage).sort((a, b) => (b[1].outputTokens || 0) - (a[1].outputTokens || 0))[0] || [null, {}];
      const rec = {
        case: c.id, suite: c.suite, arm, run: n,
        requested: { model, effort },
        actual: { model: primary[0], allModels: Object.keys(usage), effort: recordedEffort(r.session_id) },
        costUsd: r.total_cost_usd, outputTokens: primary[1].outputTokens, thinkingTokens: primary[1].thinkingTokens,
        durationMs: r.duration_ms, sessionId: r.session_id,
        ...grade(c, r.result), output: r.result,
      };
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, JSON.stringify(rec, null, 2));
      console.log(`[run] ${c.id} ${arm} #${n} -> ${rec.actual.model}@${rec.actual.effort} $${(rec.costUsd || 0).toFixed(3)} regex=${rec.regex.filter(Boolean).length}/${rec.regex.length} total=$${spent(o).toFixed(2)}`);
    });
  }
  console.log(`${jobs.length} run(s) to launch; spent so far $${spent(o).toFixed(2)} of $${o.maxCostUsd}`);
  await pool(jobs, o.concurrency);
  if (stopped) { console.error(`Stopped at the cost ceiling: $${spent(o).toFixed(2)} >= $${o.maxCostUsd}`); process.exitCode = 2; }
}

const JUDGE_SYSTEM = `You grade one review against a checklist of known issues. For each numbered issue decide whether the review raises it: the review must identify that specific problem (in a finding of any severity, or plainly in its summary). Mentioning the topic without identifying the problem does not count. Reply with only a JSON object: {"found":[true|false, ...]} with one entry per issue, in order.`;

async function judge(o, cases) {
  if (o.maxCostUsd === undefined) throw new Error('--max-cost-usd is required to run paid calls');
  const byId = new Map(cases.map((c) => [c.id, c]));
  const jobs = allRuns(o).filter((r) => !r.judge && JUDGED_AGENTS.has(r.suite) && byId.get(r.case)?.plantedIssues.length).map((r) => async () => {
    if (spent(o) >= o.maxCostUsd) return;
    const c = byId.get(r.case);
    // Blind by construction: the judge gets the checklist and the review text, never the arm.
    const prompt = `Known issues:\n${c.plantedIssues.map((i, k) => `${k + 1}. ${i.description}`).join('\n')}\n\nReview to grade:\n\n<review>\n${r.output}\n</review>`;
    const j = await claude(['-p', prompt, '--system-prompt', JUDGE_SYSTEM, '--model', JUDGE_MODEL, '--effort', 'medium']);
    const m = typeof j.result === 'string' && j.result.match(/\{[\s\S]*\}/);
    let found;
    try { found = JSON.parse(m[0]).found; } catch { found = null; }
    if (!Array.isArray(found) || found.length !== c.plantedIssues.length) { console.error(`[judge fail] ${r.case} ${r.arm} #${r.run}`); return; }
    const { file, ...rec } = r;
    rec.judge = { model: Object.keys(j.modelUsage || {}).join(','), found: found.map(Boolean), costUsd: j.total_cost_usd };
    writeFileSync(file, JSON.stringify(rec, null, 2));
    console.log(`[judge] ${r.case} ${r.arm} #${r.run} judge=${rec.judge.found.filter(Boolean).length} regex=${r.regex.filter(Boolean).length} of ${found.length}`);
  });
  console.log(`${jobs.length} output(s) to judge; spent so far $${spent(o).toFixed(2)}`);
  await pool(jobs, o.concurrency);
}

/** D28: a planted issue counts as found for a case+arm when at least half the runs found it. */
function report(o, cases) {
  const runs = allRuns(o);
  const lines = [`Cumulative spend: $${spent(o).toFixed(2)}`, ''];
  for (const suite of [...new Set(cases.map((c) => c.suite))]) {
    const sCases = cases.filter((c) => c.suite === suite);
    const arms = [...new Set(runs.filter((r) => r.suite === suite).map((r) => r.arm))].sort();
    if (!arms.length) continue;
    const judged = JUDGED_AGENTS.has(suite);
    lines.push(`### ${suite} (${judged ? 'blind judge; regex in brackets' : 'deterministic graders'})`, '',
      `| Case | Planted | ${arms.join(' | ')} |`, `|---|---:|${arms.map(() => '---').join('|')}|`);
    const tot = Object.fromEntries(arms.map((a) => [a, { maj: 0, raw: 0, rawN: 0, cost: 0, n: 0, out: 0, think: 0, fa: 0, faN: 0, models: new Set(), efforts: new Set() }]));
    for (const c of sCases) {
      const cells = arms.map((a) => {
        const rs = runs.filter((r) => r.case === c.id && r.arm === a).sort((x, y) => x.run - y.run);
        const t = tot[a];
        for (const r of rs) { t.cost += r.costUsd || 0; t.n++; t.out += r.outputTokens || 0; t.think += r.thinkingTokens || 0; t.models.add(r.actual.model); t.efforts.add(r.actual.effort); }
        if (!rs.length) return '-';
        if (!c.plantedIssues.length) { const fa = rs.map((r) => r.falseAlarms ?? 0); t.fa += fa.reduce((s, x) => s + x, 0); t.faN += rs.length; return `CRIT/HIGH per run: ${fa.join(', ')}`; }
        const pick = (r) => (judged && r.judge ? r.judge.found : r.regex);
        const maj = (get) => c.plantedIssues.filter((_, k) => rs.filter((r) => get(r)[k]).length * 2 >= rs.length).length;
        const perRun = rs.map((r) => pick(r).filter(Boolean).length);
        t.maj += maj(pick); t.raw += perRun.reduce((s, x) => s + x, 0); t.rawN += rs.length * c.plantedIssues.length;
        return `${maj(pick)}${judged ? ` [${maj((r) => r.regex)}]` : ''} (runs: ${perRun.join(', ')})`;
      });
      lines.push(`| ${c.id} | ${c.plantedIssues.length} | ${cells.join(' | ')} |`);
    }
    const row = (label, f) => lines.push(`| **${label}** | | ${arms.map((a) => f(tot[a])).join(' | ')} |`);
    const planted = sCases.reduce((s, c) => s + c.plantedIssues.length, 0);
    row('Found (majority of runs)', (t) => `${t.maj}/${planted}`);
    row('Found (every run counted)', (t) => `${t.raw}/${t.rawN}`);
    if (sCases.some((c) => c.falseAlarmPattern)) row('Clean plan: CRITICAL/HIGH per run', (t) => (t.faN ? (t.fa / t.faN).toFixed(1) : '-'));
    row('Mean cost per task', (t) => (t.n ? `$${(t.cost / t.n).toFixed(3)}` : '-'));
    row('Mean output tokens (of which thinking)', (t) => (t.n ? `${Math.round(t.out / t.n)} (${Math.round(t.think / t.n)})` : '-'));
    row('Runs', (t) => String(t.n));
    row('Model that ran', (t) => [...t.models].join(', '));
    row('Effort recorded', (t) => [...t.efforts].join(', '));
    lines.push('');
  }
  const text = lines.join('\n');
  mkdirSync(o.stateDir, { recursive: true });
  writeFileSync(join(o.stateDir, 'report.md'), text);
  console.log(text);
}

const o = parseArgs(process.argv.slice(2));
const cases = loadCases().filter((c) => (!o.cases.length || o.cases.includes(c.id)) && (!o.suites.length || o.suites.includes(c.suite)));
if (o.report) report(o, loadCases());
else if (o.judge) await judge(o, loadCases());
else if (!cases.length || !o.arms.length) { console.error('Nothing to run: need at least one matching case and one --arm.'); process.exit(1); } else await sweep(o, cases);
