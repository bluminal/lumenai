/**
 * Layer 2: Stage 3 (embedding-based semantic dedup) fixture tests.
 *
 * Without an embedding tool the stage is skipped and the report says so. The
 * orchestrator must never make up similarity scores itself.
 */

import { describe, it, expect, beforeAll } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { validateCanonicalFinding } from './canonical-finding.js';

// ── Paths ─────────────────────────────────────────────────────────────────────

const FIXTURE_PATH = path.join(
  __dirname,
  '../fixtures/multi-model-review/consolidation/stage3-semantic-dedup/fixture.json'
);

const ORCHESTRATOR_MD = path.join(
  __dirname,
  '../../plugins/synthex/agents/multi-model-review-orchestrator.md'
);

// ── Types ─────────────────────────────────────────────────────────────────────

interface Fixture {
  input_findings: unknown[];
  embedding_source_used: string;
  expected_stage3_outcome: {
    merged_pairs: unknown[];
    forwarded_to_stage4: unknown[];
    final_findings_count: number;
    stage3_calls_dispatched: number;
  };
}

// ── Load fixtures ─────────────────────────────────────────────────────────────

let fixture: Fixture;
let orchestratorMd: string;

beforeAll(() => {
  fixture = JSON.parse(fs.readFileSync(FIXTURE_PATH, 'utf8')) as Fixture;
  orchestratorMd = fs.readFileSync(ORCHESTRATOR_MD, 'utf8');
});

// ── Fixture file existence ────────────────────────────────────────────────────

describe('Stage 3 fixture — file existence', () => {
  it('fixture.json exists', () => {
    expect(fs.existsSync(FIXTURE_PATH)).toBe(true);
  });

  it('scenario.md exists', () => {
    const scenarioPath = path.join(
      __dirname,
      '../fixtures/multi-model-review/consolidation/stage3-semantic-dedup/scenario.md'
    );
    expect(fs.existsSync(scenarioPath)).toBe(true);
  });
});

// ── Input findings: canonical-finding schema compliance ───────────────────────

describe('Stage 3 fixture — input_findings canonical schema compliance', () => {
  it('input_findings array has exactly 3 entries', () => {
    expect(fixture.input_findings).toHaveLength(3);
  });

  it('each input finding passes validateCanonicalFinding', () => {
    for (const finding of fixture.input_findings) {
      const result = validateCanonicalFinding(finding);
      expect(result.valid, `Finding failed validation: ${result.errors.join('; ')}`).toBe(true);
    }
  });
});

// ── Outcome without an embedding tool ─────────────────────────────────────────

describe('Stage 3 fixture — skipped without an embedding tool', () => {
  it('records the skip, makes no call and keeps every finding', () => {
    expect(fixture.embedding_source_used).toBe('skipped');
    expect(fixture.expected_stage3_outcome).toEqual({
      merged_pairs: [],
      forwarded_to_stage4: [],
      final_findings_count: fixture.input_findings.length,
      stage3_calls_dispatched: 0,
    });
  });

  it('no similarity score appears anywhere in the fixture', () => {
    expect(JSON.stringify(fixture)).not.toMatch(/cosine/i);
  });
});

// ── Cross-file: the orchestrator's Stage 3 text ───────────────────────────────

describe('Stage 3 cross-file checks — orchestrator.md', () => {
  const step = () =>
    orchestratorMd.slice(orchestratorMd.indexOf('### Step 8b-2'), orchestratorMd.indexOf('### Step 8c'));

  it('sits between Stage 2 and Stage 4', () => {
    const at = ['### Step 8b —', '### Step 8b-2', '### Step 8c'].map((h) => orchestratorMd.indexOf(h));
    expect(Math.min(...at)).toBeGreaterThan(-1);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
  });

  it('skips the stage without `llm embed`, forbids made-up scores and records the skip', () => {
    expect(step()).toMatch(/fails[^\n]*skip this stage/);
    expect(step()).toMatch(/Never estimate embeddings or similarity scores yourself/);
    expect(step()).toContain('stage3_embedding_source: "skipped"');
  });

  it('the old fallback is gone from the whole file', () => {
    expect(orchestratorMd).not.toMatch(/host-session embedding|native embedding|"host-session"/);
  });

  it('with `llm embed` it keeps the configured thresholds and the Stage 4 cap', () => {
    for (const text of ['llm embed', 'stage3_embedding_threshold', 'stage3_stage4_floor', '0.85', '0.7', 'max_calls_per_consolidation']) {
      expect(step()).toContain(text);
    }
  });

  it('says which pairs Stage 4 gets in each case', () => {
    const stage4 = orchestratorMd.slice(orchestratorMd.indexOf('### Step 8c'), orchestratorMd.indexOf('### Step 8d'));
    expect(stage4).toMatch(/When Stage 3 was skipped/);
    expect(stage4).toMatch(/When Stage 3 ran/);
  });
});
