/**
 * Layer 1: Structural validation tests for the multi-model integration
 * in plugins/synthex/commands/write-implementation-plan.md.
 *
 * Validates all [T] acceptance criteria from Tasks 42, 43, 44, 45:
 *   Task 42 — multi-model orchestrator invocation in plan-review step
 *   Task 43 — --multi-model and --no-multi-model flags (FR-MR6)
 *   Task 44 [H] — structural lint runs BEFORE orchestrator (doc text present)
 *   Task 44 [T] — plan-scribe retired (FR-HM26): no plan-scribe reference,
 *     the Step 5 `<!-- DRAFT -->` marker and the one-sentence renumbering
 *     rule are present, and the agent inventory drops by one.
 *   Task 45 [T] — plan-linter retired (FR-HM26): no plan-linter reference;
 *     Step 5.5 runs `scripts/lint-plan.mjs` guarded by `command -v node`,
 *     with a `docs/plan-lint-rubric.md` prose fallback.
 *
 * Source authority: FR-MR6, FR-MR22, FR-MR23, FR-HM26
 *
 * Task 14 (FR-HM5, D17) repoint: the FR-MR6 "### Invocation Flags" block and
 * the Step 6a "Multi-model active → invoke orchestrator" contract moved
 * byte-identical to plugins/synthex/docs/plan-multi-model.md, replaced in
 * write-implementation-plan.md by a 3-line D17 gate. Assertions that pin
 * strings unique to those two moved blocks now read the doc file instead;
 * assertions pinning strings that stay in the command (the native-only
 * path, Step 6c consolidation, Step 6d PM flow, structural-lint positioning)
 * are unchanged.
 */

import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'fs';
import { join } from 'path';
import { AGENT_COUNT } from '../compat/lib/inventory.mjs';

const WIP_MD_PATH = join(
  import.meta.dirname,
  '..', '..', 'plugins', 'synthex', 'commands', 'write-implementation-plan.md'
);

const PLAN_MULTI_MODEL_DOC_PATH = join(
  import.meta.dirname,
  '..', '..', 'plugins', 'synthex', 'docs', 'plan-multi-model.md'
);

const PRODUCT_MANAGER_MD_PATH = join(
  import.meta.dirname,
  '..', '..', 'plugins', 'synthex', 'agents', 'product-manager.md'
);

const PLUGIN_JSON_PATH = join(
  import.meta.dirname,
  '..', '..', 'plugins', 'synthex', '.claude-plugin', 'plugin.json'
);

const PLAN_SCRIBE_AGENT_PATH = join(
  import.meta.dirname,
  '..', '..', 'plugins', 'synthex', 'agents', 'plan-scribe.md'
);

const content = readFileSync(WIP_MD_PATH, 'utf-8');
const docContent = readFileSync(PLAN_MULTI_MODEL_DOC_PATH, 'utf-8');
const productManagerContent = readFileSync(PRODUCT_MANAGER_MD_PATH, 'utf-8');
const pluginJson = JSON.parse(readFileSync(PLUGIN_JSON_PATH, 'utf-8'));

// ── Task 42: Multi-model orchestrator invocation ─────────────────────────────

describe('write-implementation-plan.md — Task 42: multi-model orchestrator invocation', () => {

  it('[T] multi-model-review-orchestrator agent referenced by name', () => {
    expect(content).toContain('multi-model-review-orchestrator');
  });

  it('[T] command: "write-implementation-plan" present in orchestrator input contract', () => {
    // Moved to docs/plan-multi-model.md with the rest of the orchestrator contract.
    expect(docContent).toContain('command: "write-implementation-plan"');
  });

  it('[T] architect listed as native reviewer in orchestrator invocation', () => {
    // "architect" also appears in the command's reviewer-config table/prose, unmoved.
    expect(content).toContain('architect');
  });

  it('[T] design-system-agent listed as native reviewer in orchestrator invocation', () => {
    // Only appeared in the moved native_reviewers list.
    expect(docContent).toContain('design-system-agent');
  });

  it('[T] tech-lead listed as native reviewer in orchestrator invocation', () => {
    // "tech-lead" also appears in the command's reviewer-config table/prose, unmoved.
    expect(content).toContain('tech-lead');
  });

  it('[T] all three native reviewers appear together in the native_reviewers list', () => {
    // The orchestrator invocation block (now in the doc) lists all three.
    expect(docContent).toContain('native_reviewers: ["architect", "design-system-agent", "tech-lead"]');
  });

  it('[T] artifact_path field documented in orchestrator invocation', () => {
    expect(docContent).toContain('artifact_path');
  });

  it('[T] per_reviewer_timeout_seconds field documented in orchestrator invocation', () => {
    expect(docContent).toContain('per_reviewer_timeout_seconds');
  });

  it('[T] PM receives consolidated findings list with attribution', () => {
    // "consolidated findings"/"consolidated envelope" also appear in the
    // command's (unmoved) Step 6c Consolidate Findings prose.
    const hasConsolidatedFindings =
      content.includes('consolidated findings list with attribution') ||
      content.includes('consolidated findings') ||
      content.includes('consolidated envelope');
    expect(hasConsolidatedFindings).toBe(true);
  });

  it('[T] PM receives single consolidated findings — not raw per-reviewer outputs', () => {
    // Only appeared in the moved orchestrator contract paragraph.
    expect(docContent).toContain('does NOT process raw per-reviewer outputs');
  });

});

// ── The plan stays on the command's own model ───────────────────────────────

describe('every Product Manager call is a new, foreground sub-agent', () => {
  const section = (from: string, to: string) => {
    const start = content.indexOf(from);
    expect(start, from).toBeGreaterThan(-1);
    return content.slice(start, content.indexOf(to, start));
  };

  it('Step 4 states the rule and why', () => {
    const step = section('### 4. User Interview', '### 5. Draft');
    expect(step).toMatch(/\*\*PM launch rule\*\*/);
    expect(step).toMatch(/NEW sub-agent in the foreground \(`run_in_background: false`\), never by resuming/);
    expect(step).toMatch(/session's own model/);
    expect(step).toContain('all questions and answers so far');
  });

  it.each([
    ['the lint findings', '### 5.5. Structural Lint Pass', '### 6. Peer Review Loop'],
    ['the review loop overview', '### 6. Peer Review Loop', '**Step 6a'],
    ['the revision', '**Step 6d', '**Step 6e'],
    ['the compactness pass', '### 7. Compactness Review', '### 8. '],
  ])('%s: a new PM, by the launch rule', (_name, from, to) => {
    expect(section(from, to)).toMatch(/new (PM|Product Manager) \(launch rule, Step 4\)/);
  });

  it('nothing says to resume the PM, and the unmeasured token claim is gone', () => {
    expect(content).not.toMatch(/resume the (PM|Product Manager)/i);
    expect(content).not.toMatch(/fewer tokens/);
  });
});

// ── The main session merges findings and passes paths (docs/testing.md, "Lighter plan writing") ──

describe('the main session merges findings itself and does not read the inputs in full', () => {
  const section = (from: string, to: string) => {
    const start = content.indexOf(from);
    expect(start, from).toBeGreaterThan(-1);
    const end = content.indexOf(to, start);
    expect(end, to).toBeGreaterThan(start);
    return content.slice(start, end);
  };
  const native = section('**Native-only path:** merge', '**Step 6d');

  it('never invokes findings-consolidator', () => {
    expect(content).not.toMatch(/findings[- ]consolidator/i);
    expect(native).toContain('Launch no consolidator');
  });

  it.each([
    ['keeps every serious finding, whole and attributed', /Keep every CRITICAL and HIGH finding, with its severity, plan section, issue, full suggestion and who raised it/],
    ['merges only the same problem in the same place', /only when they describe the same problem in the same place/],
    ['keeps each different fix', /keep each different fix/],
    ['keeps both when unsure', /If unsure, keep both and mark them "possible duplicate"/],
    ['never lowers a severity', /use the higher one and say so\. Never lower a severity/],
    ['keeps MEDIUM and LOW findings too', /Give each MEDIUM and LOW finding one line/],
  ])('the brief %s', (_name, rule) => {
    expect(native).toMatch(rule);
  });

  it('the multi-model path still leaves merging to the orchestrator', () => {
    expect(section('**Multi-model path:**', '**Native-only path:** merge')).toMatch(/orchestrator.*do NOT merge them again/s);
  });

  it('does not read the PRD or the first draft in full', () => {
    expect(section('### 2. Read', '### 3. ')).toMatch(/Do NOT read it in full: the Product Manager and every reviewer read it from its path/);
    expect(section('### 5.5. ', '### 6. ')).toContain('Do NOT read the draft in full');
  });

  it('an inline role still reads its files in full', () => {
    expect(section('### 2. Read', '### 3. ')).toContain('A role you must perform inline still reads its files in full');
  });

  it('reviewers get paths, told to read the plan in full', () => {
    const step = section('**Native-only active', '**Step 6b');
    expect(step).toContain("- The plan's path (current version, to read in full)");
    expect(step).toContain("- The PRD's path, for reference");
    expect(step).toContain("1. The updated plan's path");
  });

  it('reads the finished plan once, in full, before removing the DRAFT marker', () => {
    expect(section('### 8. Finalize', '### 9. ')).toMatch(/Read the finished plan in full, once.*Remove the `<!-- DRAFT -->` marker/s);
  });
});

// ── Task 42: PM decision-and-revision flow unchanged ────────────────────────

describe('write-implementation-plan.md — Task 42: PM flow unchanged', () => {

  it('[T] PM decision-and-revision flow stated as UNCHANGED', () => {
    const hasUnchanged =
      content.includes('decision-and-revision flow is UNCHANGED') ||
      content.includes('flow is UNCHANGED') ||
      content.includes('flow unchanged');
    expect(hasUnchanged).toBe(true);
  });

  it('[T] PM applies edits directly to the plan document (no scribe hand-off)', () => {
    const hasDirectEdit =
      content.includes('applies accepted findings directly to') ||
      content.includes('applies edits directly to the plan');
    expect(hasDirectEdit).toBe(true);
  });

});

// ── Task 44: plan-scribe retired (FR-HM26) ──────────────────────────────────

describe('write-implementation-plan.md — Task 44: plan-scribe retired (FR-HM26)', () => {

  it('[T] no plan-scribe agent reference remains in the command (except the retirement note)', () => {
    // The command names "plan-scribe" exactly once, to note its retirement.
    const scribeMentions = content.match(/plan-scribe/g) ?? [];
    expect(scribeMentions.length).toBe(1);
    expect(content).toContain('`plan-scribe` is retired (FR-HM26)');
  });

  it('[T] no plan-scribe agent reference remains in product-manager.md', () => {
    expect(productManagerContent).not.toContain('plan-scribe');
  });

  it('[T] Step 5 writes the draft with a <!-- DRAFT --> marker', () => {
    expect(content).toContain('<!-- DRAFT: pending peer review (write-implementation-plan Step 6) -->');
  });

  it('[T] Step 8 removes the <!-- DRAFT --> marker to finalize', () => {
    const hasMarkerRemoval =
      content.includes('Remove the `<!-- DRAFT -->` marker');
    expect(hasMarkerRemoval).toBe(true);
  });

  it('[T] the renumbering rule is stated once, in one sentence', () => {
    const renumberingSentences = content
      .split(/\n+/)
      .filter((line) => /renumber/i.test(line));
    expect(renumberingSentences.length).toBe(1);
    expect(renumberingSentences[0]).toContain('adds or removes a task or milestone');
  });

  it('[T] product-manager.md states the renumbering rule as a single sentence', () => {
    expect(productManagerContent).toContain('**Renumbering rule:**');
  });

  it('[T] product-manager.md no longer has a "Delegating Mechanical Edits to Plan Scribe" section', () => {
    expect(productManagerContent).not.toContain('Delegating Mechanical Edits to Plan Scribe');
  });

  it('[T] agents/plan-scribe.md is deleted', () => {
    expect(existsSync(PLAN_SCRIBE_AGENT_PATH)).toBe(false);
  });

  it('[T] plugin.json no longer registers plan-scribe', () => {
    expect(pluginJson.agents).not.toContain('./agents/plan-scribe.md');
  });

  it('[T] agent inventory drops by one (26 -> 25)', () => {
    // Upper bound, not equality: later Phase 5 retirements (Tasks 45, 46)
    // lowered it further, and Task 47 (FR-HM24, D11, Phase 6) then folded
    // 3 pool agents in from synthex-plus, raising the ceiling again, and
    // multi-model-review Task 68 added grok-review-prompter (27) and Task 69
    // cursor-review-prompter (28);
    // inventory.mjs pins the exact current count.
    expect(AGENT_COUNT).toBeLessThanOrEqual(28);
  });

});

// ── Task 42: No complexity gate (FR-MR22) ───────────────────────────────────

describe('write-implementation-plan.md — Task 42: No complexity gate (FR-MR22)', () => {

  it('[T] FR-MR22 cross-reference present', () => {
    expect(content).toContain('FR-MR22');
  });

  it('[T] no complexity gate documented — "no complexity gate" or "ALWAYS runs" language present', () => {
    const hasNoGate =
      content.includes('No complexity gate') ||
      content.includes('no complexity gate') ||
      content.includes('ALWAYS runs') ||
      content.includes('always runs');
    expect(hasNoGate).toBe(true);
  });

  it('[T] distinction from review-code complexity gate explicit', () => {
    // Must note that review-code has a gate but write-implementation-plan does not
    const hasContrastNote =
      content.includes('Unlike `review-code`') ||
      content.includes('unlike review-code') ||
      content.includes('Contrast with') ||
      content.includes('no "trivial plan"');
    expect(hasContrastNote).toBe(true);
  });

});

// ── Task 42: Native-only path byte-identical (FR-MR23) ──────────────────────

describe('write-implementation-plan.md — Task 42: native-only path byte-identical (FR-MR23)', () => {

  it('[T] FR-MR23 cross-reference present', () => {
    expect(content).toContain('FR-MR23');
  });

  it('[T] native-only path byte-identical comment/prose present', () => {
    // Either the HTML comment or inline prose asserting byte-identical to baseline
    const hasByteIdentical =
      content.includes('byte-identical to baseline (FR-MR23)') ||
      content.includes('byte-identical');
    expect(hasByteIdentical).toBe(true);
  });

  it('[T] native-only path fires when multi-model disabled — explicit condition documented', () => {
    const hasNativeOnlyCondition =
      content.includes('multi_model_review.enabled: false') ||
      content.includes('--no-multi-model flag is set');
    expect(hasNativeOnlyCondition).toBe(true);
  });

});

// ── Task 43: Invocation Flags (FR-MR6) ──────────────────────────────────────

describe('write-implementation-plan.md — Task 43: Invocation Flags (FR-MR6)', () => {

  it('[T] Invocation Flags sub-section header with FR-MR6 reference present', () => {
    // The "### Invocation Flags (FR-MR6)" section moved to docs/plan-multi-model.md.
    expect(docContent).toContain('Invocation Flags (FR-MR6)');
  });

  it('[T] --multi-model flag documented', () => {
    // Summarized in the command's Step 6a gate paragraph too.
    expect(content).toContain('--multi-model');
  });

  it('[T] --no-multi-model flag documented', () => {
    expect(content).toContain('--no-multi-model');
  });

  it('[T] flags are described as mutually exclusive', () => {
    // Only stated in the moved Invocation Flags block.
    const hasMutuallyExclusive =
      docContent.includes('mutually exclusive') ||
      docContent.includes('two mutually exclusive');
    expect(hasMutuallyExclusive).toBe(true);
  });

  it('[T] flag overrides master multi_model_review.enabled config', () => {
    expect(content).toContain('multi_model_review.enabled');
  });

  it('[T] flag overrides per-command write_implementation_plan config key', () => {
    expect(content).toContain('multi_model_review.per_command.write_implementation_plan.enabled');
  });

  it('[T] override semantics stated — "overrides" or "override" language present near flag docs', () => {
    expect(content).toContain('overrides');
  });

  it('[T] FR-MR6 referenced in flags section', () => {
    expect(content).toContain('FR-MR6');
  });

});

// ── Task 44/45 [H]: structural lint runs BEFORE orchestrator ────────────────
// Task 45 (FR-HM26) retired the plan-linter sub-agent in favor of the
// zero-token scripts/lint-plan.mjs; this block's assertions were repointed
// from "plan-linter" wording to the Step 5.5 "structural lint" wording that
// replaced it, keeping the underlying Task 44 [H] positioning guarantees.

describe('write-implementation-plan.md — Task 44/45 [H]: structural lint runs before orchestrator', () => {

  it('[H] the Step 5.5 structural lint is UNAFFECTED by multi-model — text states this explicitly', () => {
    const hasUnaffected =
      content.includes('UNAFFECTED by multi-model') ||
      content.includes('unaffected by multi-model');
    expect(hasUnaffected).toBe(true);
  });

  it('[T] plan-linter is no longer invoked as a sub-agent — only mentioned as retired', () => {
    // The command no longer invokes plan-linter as a running sub-agent
    // ("Invoke the **plan-linter** sub-agent", "Plan Linter sub-agent
    // (Haiku)"); the one remaining mention documents that it was retired
    // in favor of the script.
    expect(content).not.toContain('Invoke the **plan-linter**');
    expect(content).not.toContain('Plan Linter sub-agent (Haiku)');
    expect(content).not.toContain('**Plan Linter** (pre-review, Haiku-backed)');
    const mentions = content.match(/plan-linter/g) ?? [];
    expect(mentions.length).toBeLessThanOrEqual(1);
    if (mentions.length === 1) {
      expect(content).toContain('retired `plan-linter`');
    }
  });

  it('[H] structural lint runs BEFORE the orchestrator — "before" + "orchestrator" present', () => {
    expect(content).toContain('lint-plan.mjs');
    expect(content).toContain('before');
    expect(content).toContain('orchestrator');
  });

  it('[H] "runs BEFORE the orchestrator" phrase present (verbatim or close match)', () => {
    const hasBeforeOrchestrator =
      content.includes('runs BEFORE the orchestrator') ||
      content.includes('runs before the orchestrator');
    expect(hasBeforeOrchestrator).toBe(true);
  });

  it('[H] structural-check-only scope documented (not consuming reviewer findings)', () => {
    const hasScopeDoc =
      content.includes('does not consume reviewer findings') ||
      content.includes('structural validation') ||
      content.includes('its sole job is structural');
    expect(hasScopeDoc).toBe(true);
  });

  it('[H] not in orchestrator reviewer set — documented', () => {
    const hasNotInReviewerSet =
      content.includes('not part of the orchestrator\'s reviewer set') ||
      content.includes('not part of the orchestrator');
    expect(hasNotInReviewerSet).toBe(true);
  });

  it('[T] Step 5.5 guards the script call with `command -v node` and documents a prose fallback (FR-HM26)', () => {
    expect(content).toContain('command -v node');
    expect(content).toContain('docs/plan-lint-rubric.md');
  });

});

// ── Cross-reference completeness ────────────────────────────────────────────

describe('write-implementation-plan.md — source authority cross-references', () => {

  it('[T] FR-MR6 referenced (invocation flags)', () => {
    expect(content).toContain('FR-MR6');
  });

  it('[T] FR-MR22 referenced (no complexity gate)', () => {
    expect(content).toContain('FR-MR22');
  });

  it('[T] FR-MR23 referenced (native-only path byte-identical)', () => {
    expect(content).toContain('FR-MR23');
  });

});
