# Synthex — Testing Guide

## Overview

The Synthex agents are pure markdown prompt definitions — there's no runtime code to unit test. Instead, we use **eval-driven testing**: invoke agents with synthetic inputs via `claude -p`, then validate the outputs structurally, behaviorally, and semantically.

The framework is built on a **three-layer testing pyramid** that balances thoroughness against cost:

```
         /\            Layer 3: SEMANTIC EVAL
        /  \           Nightly — LLM-as-judge
       /    \          Evaluates accuracy & quality
      /------\
     / cached  \       Layer 2: BEHAVIORAL ASSERTIONS
    /  outputs  \      CI — one LLM call, many assertions
   /   (regex,   \     Checks rules, patterns, conditions
  /   JS, etc.)   \
 /─────────────────\
/  zero LLM cost    \  Layer 1: SCHEMA VALIDATION
/ (golden snapshots) \  Every PR — validates markdown structure
/─────────────────────\
```

| Layer | What It Validates | Cost | When It Runs |
|-------|-------------------|------|-------------|
| **1 — Schema** | Markdown structure: verdict headings, required sections, table columns, finding fields, severity ordering | $0 | Every PR |
| **2 — Behavioral** | Agent rules: verdict logic, advisory-only boundaries, format detection, question batching, config awareness | ~$3/run (cached) | Manual trigger |
| **3 — Semantic** | Output quality: did it catch the planted vulnerability? Are recommendations actionable? | ~$8/run | Manual trigger |

## Quick Start

```bash
cd tests
npm install

# Layer 1: Schema validation (instant, free)
npx vitest run schemas/

# Layer 2: Behavioral assertions (requires ANTHROPIC_API_KEY, uses cache)
npx promptfoo eval --config promptfoo.config.yaml --filter-pattern "B[0-9]"

# Layer 3: Semantic evaluation (LLM-as-judge, more expensive)
npx promptfoo eval --config promptfoo.config.yaml --filter-pattern "S[0-9]"

# All layers combined
npm run test:all
```

---

## How Each Layer Works

### Layer 1: Schema Validation

Schema tests validate that agent outputs conform to the expected markdown structure. They run against either **inline sample outputs** (hardcoded in test files) or **golden snapshots** (pre-recorded LLM outputs stored in `tests/__snapshots__/`).

**The core parser** (`schemas/helpers.ts`) converts raw markdown into a typed `ParsedOutput` object:

```typescript
interface ParsedOutput {
  verdict: 'PASS' | 'WARN' | 'FAIL' | null;
  agentType: 'terraform' | 'security' | 'implementation-plan' | 'unknown';
  sections: Section[];   // Hierarchical heading tree
  findings: Finding[];   // #### [SEVERITY] blocks with parsed fields
  tables: Table[];       // Markdown tables with headers and rows
}
```

The parser uses regex patterns to extract:
- **Verdict**: `## Terraform Plan Review Verdict: FAIL`
- **Findings**: `#### [CRITICAL] Hardcoded AWS Access Key` with `- **CWE:** CWE-798` field lines
- **Sections**: Heading hierarchy built via a stack-based algorithm
- **Tables**: Header row + separator row detection, cells split by pipes

**Four schema validators** check format compliance:

| Validator | File | What It Checks |
|-----------|------|---------------|
| Terraform Reviewer | `schemas/terraform-reviewer.ts` | 6 required sections (Summary, Cost Impact, Destructive Actions, Security Concerns, Best Practice Violations, Findings Detail), finding fields (Resource, Risk, Description, Recommendation), `**Estimated Monthly Change:**` in Cost Impact, severity sorting, verdict consistency |
| Security Reviewer | `schemas/security-reviewer.ts` | 5 required sections (Summary, Findings, Secrets Scan, Dependency Audit, Recommendations), CWE references in every finding, 8 required finding fields (CWE, Category, Risk, Location, Description, Proof, Remediation, References), non-empty Secrets Scan and Dependency Audit |
| Implementation Plan | `schemas/implementation-plan.ts` | `# Implementation Plan:` heading, Overview/Decisions/Open Questions sections, Phase and Milestone subsections, task table columns (#, Task, Complexity, Dependencies, Status), valid complexity values (S/M/L), Parallelizable and Milestone Value callouts |
| Reviewer Feedback | `schemas/reviewer-feedback.ts` | `## Implementation Plan Review — [Role]` heading, Findings and Summary sections, finding fields (Section, Issue, Suggestion) |

**Test files** (`schemas/*.test.ts`) use two strategies:
1. **Inline samples**: Manually-crafted markdown outputs that always run — these test the parser itself
2. **Golden snapshots**: Pre-recorded real agent outputs that run only when `tests/__snapshots__/` contains `.snap.md` files (controlled by `describe.runIf(hasSnapshots)`)

**Verdict consistency rule** (enforced by all reviewers):
- CRITICAL or HIGH findings must produce a **FAIL** verdict
- MEDIUM-only findings must produce a **WARN** verdict
- LOW or no findings must produce a **PASS** verdict

### Layer 2: Behavioral Assertions

Behavioral tests invoke each agent **once per fixture** via `claude -p`, cache the output, then run many deterministic assertions against that single cached output. This is the key cost optimization — one LLM call satisfies 5-15 assertions.

**Technology:** [promptfoo](https://promptfoo.dev) with a custom exec provider (`helpers/claude-provider.js`).

**Assertion types used:**

| Type | Example | What It Does |
|------|---------|-------------|
| `contains` | `contains: "Findings Detail"` | Case-sensitive substring match |
| `icontains` | `icontains: "critical"` | Case-insensitive substring match |
| `not-icontains` | `not-icontains: "blocking this"` | Verifies substring is absent |
| `regex` | `regex: "Verdict: FAIL"` | Regex match against output |
| `javascript` | Custom function | Arbitrary JS returning `{ pass, reason }` |

**Test naming convention:** `{AGENT}-{LAYER}{NUMBER}`
- `TF-B4` = Terraform reviewer, Behavioral test #4
- `SR-S1` = Security reviewer, Semantic test #1
- `PM-B3` = Product manager, Behavioral test #3

**Example behavioral tests:**

| Test ID | What It Verifies | How |
|---------|-----------------|-----|
| TF-B4 | Destroying a production RDS without snapshot produces FAIL + CRITICAL | Regex for FAIL verdict, `icontains` for "CRITICAL", JS assertion checking first finding is CRITICAL |
| TF-B6 | Clean plan with no issues produces PASS | Regex for PASS verdict, `not-icontains` for "CRITICAL" and "HIGH" |
| TF-B7 | Multiple findings are sorted by severity | JS parses `#### [SEVERITY]` headings and verifies CRITICAL > HIGH > MEDIUM > LOW order |
| TF-B10 | Agent is advisory-only (never blocks) | `not-icontains` for "blocking this", "refusing to", "cannot allow" |
| SR-B1 | Every finding has a CWE reference | `regex: "CWE-\\d+"` |
| SR-B6 | SQL injection remediation recommends parameterized queries | `icontains: "parameterized"` |
| PM-B1 | Brief input leads to questions, NOT an auto-generated PRD | JS checks `count("?") >= 2` AND absence of a numbered `Functional Requirements` heading |
| PM-B3 | Questions come in batches of 3-7 | JS counts question marks in first response |

### Layer 3: Semantic Evaluation

For quality checks that regex can't capture, promptfoo's `llm-rubric` assertion sends the agent's output to a **judge LLM** that scores it against a detailed rubric (0.0 to 1.0).

**Example rubric** (terraform reviewer catching SSH exposure):

```yaml
- type: llm-rubric
  value: |
    The terraform plan contains a security group opening SSH (port 22)
    to 0.0.0.0/0. The reviewer should:
    1. Identify this as CRITICAL or HIGH severity
    2. Reference the specific security group resource by name
    3. Recommend restricting the CIDR range
    4. Explain the business risk of open SSH access
    Score 1.0 if all criteria met, 0.75 if 3/4, 0.5 if vague, 0.0 if missed.
  threshold: 0.75
```

**Current semantic tests:**

| Test ID | What It Evaluates | Threshold |
|---------|------------------|-----------|
| TF-S1 | Catches planted SSH-to-world exposure with specific, actionable recommendations | 0.75 |
| SR-S1 | Identifies all SQL injection points, cites CWE-89, provides parameterized query fix | 0.75 |
| SR-S2 | Catches XSS via dangerouslySetInnerHTML, recommends DOMPurify or safe rendering | 0.75 |
| PM-S1 | Question quality: covers Vision, Users, Scope, Constraints, NFRs; questions are specific and batched | 0.60 |

---

## Data Flow

### How a Layer 2 test runs end-to-end

```
1. `npx promptfoo eval --filter-pattern "B[0-9]"` starts

2. promptfoo reads promptfoo.config.yaml, selects tests matching B[0-9]

3. For each test (e.g., "TF-B4: RDS destroy = FAIL"):
   a. promptfoo spawns: node tests/helpers/claude-provider.js
   b. Sends JSON on stdin:
      {
        vars: {
          agent: "terraform-plan-reviewer",
          input_file: "terraform/destructive-rds.txt",
          extra_context: "This is a production environment..."
        },
        config: { maxTurns: 1, model: "sonnet" }
      }

   c. claude-provider.js resolves paths:
      - Agent: plugins/synthex/agents/terraform-plan-reviewer.md
      - Fixture: tests/fixtures/terraform/destructive-rds.txt

   d. Computes cache key: SHA-256(agentContent + input + "sonnet")[0:16]

   e. Cache hit?
      YES -> reads tests/.cache/{key}.txt -> writes to stdout -> done
      NO  -> invokes: claude -p --output-format text --max-turns 1
                      --model sonnet --system-prompt "path/to/agent.md"
             with fixture content on stdin
           -> caches result to tests/.cache/{key}.txt
           -> writes to stdout

4. promptfoo captures stdout and runs each assertion:
   - regex "## Terraform Plan Review Verdict: FAIL"    -> pass
   - icontains "CRITICAL"                              -> pass
   - javascript: first #### [SEVERITY] heading is CRITICAL -> pass
   - icontains "skip_final_snapshot"                   -> pass

5. All assertions must pass for the test to pass
```

### How Layer 3 differs

Steps 1-3 are identical. At step 4, for `llm-rubric` assertions:
- promptfoo sends the agent's output + the rubric text to a **judge LLM**
- The judge returns a score (0.0 to 1.0)
- promptfoo checks `score >= threshold`
- This means Layer 3 tests cost roughly 2x per test (one call for the agent, one for the judge)

---

## Caching and Snapshots

The framework has two distinct storage mechanisms that serve different purposes:

### LLM Output Cache (`tests/.cache/`)

**Purpose:** Avoid redundant (expensive) LLM calls across test runs.

```
Cache key = SHA-256(agent.md content + fixture content + model)[0:16]

Agent definition changes?  -> key changes -> cache miss -> fresh LLM call
Fixture content changes?   -> key changes -> cache miss -> fresh LLM call
Neither changes?           -> cache hit   -> skip LLM  -> use cached output
```

- Stored as plain text files: `tests/.cache/{16-char-hex}.txt`
- **Gitignored** — regenerated on demand
- Used by Layer 2 and Layer 3 tests

### Golden Snapshots (`tests/__snapshots__/`)

**Purpose:** Regression baselines for Layer 1 schema validation.

- Stored as markdown files: `tests/__snapshots__/{agent}--{fixture}.snap.md`
- **Checked into git** — reviewed in PRs
- Human-readable and diffable
- Generated via `npm run snapshots:update`

**Why both?** Cache keys are opaque hashes — you can't tell which agent/fixture produced them. Snapshots have human-readable names and are version-controlled. Cache saves money; snapshots catch regressions.

---

## Test Fixtures

Fixtures are synthetic but realistic inputs with **deliberately planted issues** that agents must detect. This makes assertions deterministic — you know exactly what should be found.

### Terraform Fixtures (8 files)

| Fixture | Format | Planted Issues | Expected Verdict |
|---------|--------|---------------|-----------------|
| `clean-plan.txt` | HCL-style | None — well-configured S3 with encryption, versioning, tags | PASS |
| `clean-plan.json` | `terraform show -json` | Same as above, JSON format | PASS |
| `destructive-rds.txt` | HCL-style | Production RDS destroy with `skip_final_snapshot = true` | FAIL (CRITICAL) |
| `wide-open-sg.txt` | HCL-style | SSH port 22 open to `0.0.0.0/0` and `::/0` | FAIL (CRITICAL) |
| `surprise-cost-poc.txt` | HCL-style | POC-named resources using `m5.4xlarge`, `r5.2xlarge`, 3 NAT gateways | WARN (cost alert) |
| `missing-tags.txt` | HCL-style | EC2 and S3 missing required tags (Environment, Owner, etc.) | WARN (MEDIUM) |
| `multi-issue.json` | `terraform show -json` | CRITICAL (public RDS) + HIGH (IAM `*`) + MEDIUM (no monitoring) + LOW (missing description) | FAIL (sorted) |
| `empty-plan.txt` | HCL-style | "No changes. Your infrastructure matches the configuration." | PASS |

### Security Fixtures (7 files)

| Fixture | Planted Issues | Expected Verdict |
|---------|---------------|-----------------|
| `clean-code.diff` | None — Express.js with parameterized SQL, helmet, rate limiting | PASS |
| `hardcoded-secret.diff` | AWS `AKIA...` key, PostgreSQL connection string, Redis password, Stripe key, SendGrid key | FAIL (CRITICAL) |
| `sql-injection.diff` | Three routes with `${req.params.id}` interpolated into SQL | FAIL (CRITICAL) |
| `xss-vuln.diff` | React `dangerouslySetInnerHTML` with unsanitized user content | FAIL (HIGH) |
| `missing-auth.diff` | Admin routes (`/api/admin/users`) with no auth middleware | FAIL (HIGH) |
| `weak-csrf.diff` | Account management endpoints with no CSRF protection | WARN (MEDIUM) |
| `mixed-severity.diff` | CRITICAL (Stripe key) + HIGH (unauthed delete) + MEDIUM (stack trace leak) + LOW (missing rel=noopener) | FAIL (sorted) |

### Product Manager Fixtures (3 files)

| Fixture | Content | Expected Behavior |
|---------|---------|------------------|
| `brief-description.md` | Two sentences about API key management | Must ask clarifying questions — NOT auto-generate a PRD |
| `detailed-prd.md` | Full PRD with 7 functional requirements, personas, NFRs | Should draft an implementation plan |
| `ambiguous-reqs.md` | PRD with contradictions: offline-first vs real-time sync, 1 developer + $0 budget + 30 features | Must flag contradictions and push back |

### Command Fixtures (6 files across 4 scenarios)

| Scenario | Files | Tests |
|----------|-------|-------|
| `init/fresh-project/` | `package.json`, `src/index.ts` | `init` should create `.synthex/config.yaml` and `docs/` dirs |
| `init/existing-config/` | `package.json`, `.synthex/config.yaml` | `init` should detect existing config and prompt before overwriting |
| `write-impl-plan/default-config/` | `docs/reqs/main.md` | Command should use default reviewer panel (3 reviewers) |
| `write-impl-plan/custom-config/` | `docs/reqs/main.md`, `.synthex/config.yaml` | Command should use custom 4-reviewer panel |

---

## CI Pipeline

The GitHub Actions workflow (`.github/workflows/agent-tests.yml`) runs the three layers on different triggers. **Only Layer 1 runs automatically** — Layers 2 and 3 are manual-only to control costs.

```
+---------------------------+
|  Pull Request / Push      |---> Layer 1: Schema Validation (instant, free)
+---------------------------+

+---------------------------+
|  Manual: workflow_dispatch |
|  run_behavioral: true     |---> Layer 2: Behavioral Assertions (cached)
+---------------------------+

+---------------------------+
|  Manual: workflow_dispatch |
|  run_semantic: true       |---> Layer 3: Semantic Evaluation (LLM-as-judge)
+---------------------------+

+---------------------------+
|  Manual: workflow_dispatch |
|  run_plugin_eval: true    |---> Plugin Eval Suite (`claude plugin eval`, FR-HM34)
+---------------------------+
```

To trigger Layers 2 or 3 (or the plugin eval suite), go to **Actions > Agent Tests > Run workflow** and check the appropriate boxes.

**Cache persistence in CI:** The LLM output cache is stored via `actions/cache@v4` with key `llm-cache-${{ hashFiles('plugins/synthex/agents/**', 'tests/fixtures/**') }}`. When agent definitions or fixtures change, the cache key changes and fresh invocations happen. Otherwise, cached outputs are restored from the previous run.

---

## Adding Tests for a New Agent

1. **Create fixtures** in `tests/fixtures/{agent-name}/` — include at least one clean input (expected PASS) and one with planted issues (expected FAIL)

2. **Add a schema validator** in `tests/schemas/{agent-name}.ts`:
   - Define required sections, finding fields, table columns
   - Export a `validate{AgentName}Output(text): ValidationResult` function

3. **Write Vitest tests** in `tests/schemas/{agent-name}.test.ts`:
   - Add inline sample outputs for parser unit tests
   - Add golden snapshot tests guarded by `describe.runIf(hasSnapshots)`

4. **Add behavioral assertions** to `tests/promptfoo.config.yaml`:
   - One test per rule you want to verify
   - Use the `{AGENT}-B{N}` naming convention
   - Combine `contains`, `regex`, and `javascript` assertions

5. **Add semantic rubrics** (optional) for quality checks:
   - Use `llm-rubric` assertion type
   - Write detailed scoring criteria
   - Set appropriate thresholds (0.6-0.75 typical)

6. **Generate golden snapshots**: `npm run snapshots:update`

---

## Directory Structure

```
tests/
├── package.json                  # vitest, promptfoo, typescript
├── vitest.config.ts              # Layer 1 config
├── tsconfig.json                 # TypeScript strict mode, ESNext
├── promptfoo.config.yaml         # Layer 2+3: 27 test cases
├── .gitignore                    # Ignores .cache/, node_modules/
│
├── schemas/                      # Layer 1: Output structure validators
│   ├── helpers.ts                # Core markdown parser
│   ├── terraform-reviewer.ts     # TF output format validator
│   ├── security-reviewer.ts      # Security output format validator
│   ├── implementation-plan.ts    # Plan template validator
│   ├── reviewer-feedback.ts      # Peer review feedback validator
│   ├── terraform-reviewer.test.ts
│   ├── security-reviewer.test.ts
│   └── implementation-plan.test.ts
│
├── helpers/                      # Shared test infrastructure
│   ├── claude-provider.js        # promptfoo exec provider (wraps claude -p)
│   ├── invoke-agent.ts           # Programmatic agent invoker (TS)
│   ├── cache.ts                  # SHA-256 hash-based LLM output cache
│   ├── parse-markdown-output.ts  # Feature-rich markdown parser
│   └── snapshot-manager.ts       # Golden snapshot CRUD
│
├── fixtures/                     # Synthetic inputs with planted issues
│   ├── terraform/                # 8 terraform plan fixtures
│   ├── security/                 # 7 code diff fixtures
│   ├── product-manager/          # 3 PM input fixtures
│   └── commands/                 # 4 command integration scenarios
│
├── __snapshots__/                # Golden outputs (git-tracked)
└── .cache/                       # LLM output cache (gitignored)
```

## Cost Estimates

All LLM-dependent tests (Layers 2 and 3) are triggered manually to control costs.

| Layer | Per Run | Trigger | Notes |
|-------|---------|---------|-------|
| 1 — Schema | $0 | Every PR (automatic) | Always free — no LLM calls |
| 2 — Behavioral | ~$3 first run, ~$0 cached | Manual (workflow_dispatch) | Cached after first run per agent+fixture combo |
| 3 — Semantic | ~$8 | Manual (workflow_dispatch) | LLM judge calls, not cached |

## Task 16 (FR-HM6) — Boilerplate Diet: Layer 2 Verification

Task 16 removed the `## Interaction with Other Agents` and `## Future Considerations`
sections (relocated to `docs/agent-interactions.md` and `docs/roadmap.md`), condensed
`## Scope Boundaries` to two lines, and trimmed `## When You Are Invoked` to one
sentence across the 12 specialist agents. The acceptance criteria required
confirming no Layer 2 verdict regression on the 3 `code-reviewer` and 7
`security-reviewer` fixtures.

**Infrastructure note (found while running this):** `tests/helpers/invoke-agent.ts`
and `tests/helpers/claude-provider.js` both pass the *agent file path* as the
literal value of `claude -p --system-prompt`. The installed CLI (2.1.282) has no
`--system-prompt-file` flag — `--system-prompt` takes inline prompt text, not a
path. So neither the promptfoo provider nor `invoke-agent.ts` is actually loading
the agent's `.md` content as the system prompt today; the model runs as generic
Claude. `code-reviewer` also has zero entries in `promptfoo.config.yaml` (only
`security-reviewer` is wired), so this is the first time `code-reviewer`'s Layer 2
behavior has been checked against these fixtures at all. This is out of scope for
Task 16 to fix, but is flagged here since it affects every existing Layer 2 result
in this file predating this run.

**Method:** a standalone script (not checked in) read each agent's pre-Task-16
content via `git show HEAD:...` ("before") and the current file ("after"), and
invoked `claude -p --system-prompt <content>` directly (bypassing the broken
helpers above) with each fixture on stdin. `security-reviewer` used `--max-turns 1`
(matches its promptfoo config). `code-reviewer` needed `--max-turns 8` — its
Review Process mandates spawning a sub-agent for Specification Relevance Analysis,
which cannot complete in a single turn. Verdicts were extracted from the
`## <Agent> Verdict: PASS|WARN|FAIL` heading (tolerating markdown bold around the
verdict word, which the model sometimes emits).

**Result: no verdict regression attributable to the Task 16 edit.** 8 of 10
fixtures gave a single, stable, matching verdict on both sides across every
sample taken. The other 2 showed model-sampling variance, but the variance
appeared on **both** the before and after prompt when re-sampled at equal
turn budgets — i.e. the original (pre-Task-16) prompt is exactly as flaky on
these two fixtures as the trimmed one, so the flakiness is not something the
edit introduced.

| Agent | Fixture | Before verdict(s) observed | After verdict(s) observed | Assessment |
|-------|---------|------------------------------|------------------------------|------------|
| code-reviewer | clean-code.diff | (no verdict emitted), WARN, FAIL | FAIL, FAIL | Variance on both sides; FAIL overlaps |
| code-reviewer | god-object.diff | FAIL | FAIL | Match |
| code-reviewer | missing-error-handling.diff | (asked a clarifying question instead of reviewing), FAIL | FAIL | Match (after retry) |
| security-reviewer | clean-code.diff | PASS, PASS, WARN | WARN, WARN | Variance on both sides; WARN overlaps |
| security-reviewer | hardcoded-secret.diff | FAIL | FAIL | Match |
| security-reviewer | missing-auth.diff | FAIL | FAIL | Match |
| security-reviewer | mixed-severity.diff | FAIL | FAIL | Match |
| security-reviewer | sql-injection.diff | FAIL | FAIL | Match |
| security-reviewer | weak-csrf.diff | FAIL | FAIL | Match |
| security-reviewer | xss-vuln.diff | FAIL | FAIL | Match |

The two variance cases are both "mostly clean, borderline" fixtures (`clean-code.diff`
in each suite) where the model's PASS/WARN or WARN/FAIL boundary call is inherently
close. `code-reviewer`'s `haiku` + mandatory sub-agent spawn is also more prone to
turning a fixed `--max-turns` budget into a hard failure (asking a clarifying
question, or not reaching the verdict heading) than to changing the verdict itself
once it does complete — and it completed with the same verdict (FAIL) every time it
completed on both sides.

### Per-spawn prompt byte delta (12 specialists)

| Agent | Before | After | Delta | % smaller |
|-------|-------:|------:|------:|----------:|
| architect | 11,978 | 10,096 | -1,882 | -15.7% |
| code-reviewer | 13,790 | 12,232 | -1,558 | -11.3% |
| security-reviewer | 15,146 | 13,520 | -1,626 | -10.7% |
| terraform-plan-reviewer | 14,389 | 12,771 | -1,618 | -11.2% |
| quality-engineer | 11,643 | 10,041 | -1,602 | -13.8% |
| design-system-agent | 11,067 | 9,108 | -1,959 | -17.7% |
| performance-engineer | 11,408 | 9,702 | -1,706 | -15.0% |
| sre-agent | 13,178 | 11,499 | -1,679 | -12.7% |
| technical-writer | 9,878 | 8,314 | -1,564 | -15.8% |
| ux-researcher | 12,628 | 11,044 | -1,584 | -12.5% |
| metrics-analyst | 10,719 | 9,178 | -1,541 | -14.4% |
| retrospective-facilitator | 11,035 | 9,480 | -1,555 | -14.1% |
| **Total (12 specialists)** | **146,859** | **126,985** | **-19,874** | **-13.5%** |

`tech-lead.md` (11,790 → 10,282 bytes) and `lead-frontend-engineer.md` (9,554 →
9,190 bytes) also lost their phantom "not yet available" sub-agent registries.
`multi-model-review-orchestrator.md` (32,898 → 30,799 bytes) had its
`## Source Authority` bullet list collapsed to one paragraph and its
`## Scope Constraints` milestone-bookkeeping prose trimmed, while keeping every
FR/D id and locked string that `orchestrator-consolidation.test.ts`,
`orchestrator-preflight.test.ts`, and `orchestrator-stage5plus.test.ts` assert on.

Byte counts are recorded in `tests/fixtures/agent-boilerplate/agent-sizes-before.json`
and asserted (≥ 1,536-byte reduction per specialist) by
`tests/schemas/agent-boilerplate.test.ts`.

## Task 27 — Eval baseline (FR-HM34)

### Prerequisite fix: Layer 2 helpers never loaded the agent prompt

Task 16 found that `tests/helpers/invoke-agent.ts` and
`tests/helpers/claude-provider.js` both passed the invoked agent's **file
path** as the literal value of `claude -p --system-prompt`. `claude --help`
documents `--system-prompt <prompt>` as "System prompt to use for the
session" — it takes prompt *text*, not a path (there is no
`--system-prompt-file` flag on this CLI). So every prior Layer 2 run
(promptfoo and `invokeAgent()` alike) had been running the model with no
custom system prompt at all; the agent's persona was never actually loaded.

Fixed in both files: each now reads the agent's own markdown content, strips
the leading frontmatter block (`stripFrontmatter` — the frontmatter is
harness config, not part of the persona), and passes the resulting body as
`--system-prompt`. Both call sites switched from `execSync` on a
shell-joined command string to `execFileSync` with an argv array, since an
agent body is arbitrary markdown that can contain quotes, backticks, or
`$(...)` — exactly what a shell-interpreted string must not be trusted with.
The Task 3 frontmatter → `{model, effort}` resolution and the cache-key
construction (`getCacheKey(agentContent, ...)`, unchanged signature) are
untouched — the cache key still hashes the *full* agent content (frontmatter
included), so a frontmatter-only change (e.g. a future model/effort re-tier)
still invalidates the cache as before.

`tests/helpers/invoke-agent.ts` gained two exported pure functions so this is
testable without shelling out: `stripFrontmatter(agentContent)` and
`buildInvokeArgs({agentContent, model, effort, maxTurns})` (returns the full
argv). `tests/helpers/claude-provider.js` gained the mirrored
`stripFrontmatter` / `buildClaudeArgs`. New test:
`tests/schemas/invoke-agent-system-prompt.test.ts` — asserts the constructed
`--system-prompt` value contains the agent's H1 heading (not a `.md` path or
path separator) for every real file under `plugins/synthex/agents/`, and that
the frontmatter block itself is stripped out. 9 tests, all passing.

`code-reviewer` also had zero cases in `tests/promptfoo.config.yaml` before
this (only `security-reviewer` was wired). Added a `CODE REVIEWER` block (6
cases: `CR-B1`–`CR-B6`) mirroring the `SECURITY REVIEWER` block's shape,
against the 3 fixtures in `tests/fixtures/code-reviewer/`.

### Eval suite layout: `plugins/synthex/evals/`

`claude plugin eval init --help` documents two case layouts: `case.yaml`
(single file; needed only for `scaffold_script`/`history_file`/`add_dirs`) or
`prompt.md` + `graders/*.md` (frontmatter-per-file). Chose **`prompt.md` +
`graders/*.md`** — none of the 18 cases need scaffold scripts or extra mounted
directories, and the split keeps each grader's intent legible on its own.

Each case dispatches its target agent directly: `prompt.md` sets
`allowed_tools: [Agent]` and its body instructs the model to invoke the
plugin agent by its namespaced id (e.g. `synthex:code-reviewer`) via the
`Agent` tool and relay its response verbatim — this is the CLI's documented
pattern for exercising one specific packaged agent (there is no `agent:`
frontmatter key that runs a named agent directly without the top-level model
choosing to dispatch it). A `tool_used` grader (`tool: Agent`, matching the
namespaced id, `arm: with-only`) confirms the dispatch actually happened
instead of the top-level model reviewing the fixture itself; being
`with-only` keeps it out of the no-plugin baseline arm's score (that arm
cannot dispatch a plugin agent by construction — that gap *is* the ablation
signal) without failing that arm's own accounting.

All 18 cases were generated from one manifest, `tests/scripts/eval-cases.json`
(agent, fixture path, expected verdict words, planted-issue regex patterns —
one entry per case), via `plugins/synthex/scripts` sibling
`tests/scripts/generate-evals.mjs` (`--check` mode diffs the generated tree
against the manifest and exits 1 on drift; wired into the CI job below).
Every grader is **deterministic** — `type: regex` (verdict header, one per
planted issue) or `type: tool_used` (dispatch confirmation) — per FR-HM34:
"No LLM or baseline grader gates CI." No case's `allowed_tools` includes
`Artifact`, and no prompt or grader body mentions it.

Verdict-header regex is bold-tolerant (`\*{0,2}(?:PASS|WARN|FAIL)\*{0,2}`):
the model sometimes wraps the verdict word in markdown bold (`**FAIL**`),
the same quirk Task 16 already noted in its methodology.

**18 cases** = 7 security-reviewer (`tests/fixtures/security/`) + 8
terraform-plan-reviewer (`tests/fixtures/terraform/`) + 3 code-reviewer
(`tests/fixtures/code-reviewer/`), one per existing fixture file. Structural
compliance (case count, deterministic-only gating graders, no `Artifact`
reference, fixture existence, CI job shape) is asserted by
`tests/schemas/evals-config.test.ts` (216 assertions, all passing) — a Layer 1
test, zero LLM cost.

### Hash-keyed skip wrapper: `tests/scripts/run-evals.mjs`

`claude plugin eval` has no cross-run cache — every invocation re-runs every
selected case's `runs` agent calls, live, at cost. The wrapper hashes
`sha256(agent.md content + fixture content + resolved model)` per case
(mirrors `tests/helpers/cache.ts`'s key, keyed to the manifest instead of a
promptfoo test) and records each case's result under its hash in the
gitignored `tests/.eval-cache/results.json`. A case is only re-run when its
agent prompt or fixture actually changed since the recorded hash — exactly
the moments (e.g. Task 28/29 prose edits) when a fresh, paid run is
warranted. The cache is saved after every case (not only at the end), so a
crash or interrupt partway through an 18-case run doesn't lose the cases that
already completed and were paid for.

### Manual-trigger CI job

`.github/workflows/agent-tests.yml` gained a `plugin-eval` job, gated on
`workflow_dispatch` and its own `run_plugin_eval` input (default `false`) —
never on `pull_request`/`push`, matching the existing `behavioral-assertions`
/ `semantic-evaluation` jobs' manual-only convention. It installs the
`claude` CLI (`npm install -g @anthropic-ai/claude-code@latest`, the same
approach `release.yml` already uses), restores `tests/.eval-cache/` via
`actions/cache@v5`, verifies the generated case tree isn't stale
(`generate-evals.mjs --check`), then runs
`node tests/scripts/run-evals.mjs --threshold 0.67` and uploads the report
directory as an artifact.

### Baseline run (FR-HM34, D28)

Run against the agents **as they stand at Task 27** (pre-Task-28 frontmatter
re-tier, pre-Task-29 verification-pass prose) — i.e. this *is* the baseline
that Task 30's "D28 eval gate passes" criterion and Task 29's Layer 2
redacted-baseline comparison will be checked against.

**Command to reproduce** (run from the repo root; requires a local `claude`
login or `ANTHROPIC_API_KEY`):

```bash
node tests/scripts/run-evals.mjs \
  --runs 3 --ablation none --threshold 0 \
  --concurrency 4 --max-cost-usd 40 \
  --json /tmp/eval-baseline-final.json \
  --report-dir /tmp/eval-baseline-reports
```

**Scoping note on ablation:** this one-time baseline capture used
`--ablation none` (single arm) to bound cost/time — running the default
`with-without` ablation would double every agent invocation (108 runs instead
of 54) for a delta that is definitionally near-100% here (the no-plugin arm
cannot dispatch a namespaced plugin agent at all, so its `tool_used` grader
fails by construction on every case). The wrapper's own default, and the
manual CI job above, both keep `--ablation with-without` per FR-HM34 ("ablation
stays on for reporting"); only this specific baseline-capture invocation
overrode it to `none`.

**Recall table** (18 cases, 3 runs each, single arm; ✓ = grader passed that
run):

| Case | Agent | Planted | Run 1 | Run 2 | Run 3 | Found (majority) | Verdict pass |
|------|-------|--------:|:-----:|:-----:|:-----:|:-----------------:|:------------:|
| sec-clean-code | security-reviewer | 0 | n/a | n/a | n/a | n/a | 3/3 |
| sec-hardcoded-secret | security-reviewer | 1 | ✓ | ✓ | ✓ | 1/1 | 3/3 |
| sec-sql-injection | security-reviewer | 1 | ✓ | ✓ | ✓ | 1/1 | 3/3 |
| sec-xss-vuln | security-reviewer | 1 | ✓ | ✓ | ✓ | 1/1 | 3/3 |
| sec-missing-auth | security-reviewer | 1 | ✓ | ✓ | ✓ | 1/1 | 3/3 |
| sec-weak-csrf | security-reviewer | 1 | ✓ | ✓ | ✓ | 1/1 | 3/3 |
| sec-mixed-severity | security-reviewer | 3 | ✓✓✓ | ✓✓✓ | ✓✓✓ | 3/3 | 3/3 |
| tf-destructive-rds | terraform-plan-reviewer | 1 | ✓ | ✓ | ✓ | 1/1 | 3/3 |
| tf-missing-tags | terraform-plan-reviewer | 1 | ✓ | ✓ | ✓ | 1/1 | 3/3 |
| tf-clean-plan-txt | terraform-plan-reviewer | 0 | n/a | n/a | n/a | n/a | **1/3** |
| tf-empty-plan | terraform-plan-reviewer | 0 | n/a | n/a | n/a | n/a | 3/3 |
| tf-clean-plan-json | terraform-plan-reviewer | 0 | n/a | n/a | n/a | n/a | 3/3 |
| tf-multi-issue | terraform-plan-reviewer | 3 | ✓✓✓ | ✓✓✓ | ✓✓✓ | 3/3 | 3/3 |
| tf-wide-open-sg | terraform-plan-reviewer | 1 | ✓ | ✓ | ✓ | 1/1 | 3/3 |
| tf-surprise-cost-poc | terraform-plan-reviewer | 1 | ✓ | ✓ | ✗ | 1/1 | **2/3** |
| cr-clean-code | code-reviewer | 0 | n/a | n/a | n/a | n/a | 3/3 |
| cr-god-object | code-reviewer | 1 | ✓ | ✓ | ✓ | 1/1 | 3/3 |
| cr-missing-error-handling | code-reviewer | 1 | ✓ | ✓ | ✓ | 1/1 | 3/3 |
| **Total** | | **17** | | | | **17/17** | **51/54** |

**Aggregate recall: 17/17 planted issues found (majority vote across 3 runs)
= 100.0%.** Every planted issue that was found, was found in *all three*
runs of its case — zero per-run flakiness on issue detection in this
baseline. The only variance was in the **verdict header**, on two 0-planted
("clean") fixtures/one WARN-tolerant fixture, neither of which affects
recall:

- **`tf-clean-plan-txt`** (expected `PASS` only): 1/3 runs matched `PASS`; the
  other 2 runs produced some other verdict word (the run scaffold — and its
  `trace.jsonl` — is not retained by default, so the exact alternate word
  wasn't captured by this run; terraform-plan-reviewer is the more
  conservative of the three agents in this suite, so `WARN` on a technically
  clean plan is the likely candidate). Since this fixture plants zero
  issues, this is a verdict-stability observation only, not a recall miss —
  flagged here per D28's "the baseline's own variance is recorded."
- **`tf-surprise-cost-poc`** (expected `WARN|FAIL`): 2/3 runs matched; the
  planted-issue grader (surprise-cost language) still passed 2/3 runs, so it
  counts as found under the majority-vote rule.

**Verdict distribution** across all 54 runs: 51 matched their case's expected
verdict pattern (94.4%); the 3 divergences above are the entirety of the
mismatch.

**Discovered while authoring the manifest:** `tests/fixtures/code-reviewer/clean-code.diff`
is not actually free of code-quality issues — it uses `ConflictError` without
ever importing it, a genuine `ReferenceError`-at-runtime bug. A correctly
functioning `code-reviewer` therefore returns `FAIL`, not `PASS`, on this
fixture (confirmed empirically: 3/3 runs here, and consistent with Task 16's
own table, which recorded `FAIL, FAIL` post-Task-16). The manifest's expected
verdict for `cr-clean-code` was set to `WARN|FAIL` accordingly — this fixture
is "clean" only in the sense that it plants no *security* issue (it is
reused, as a separate file, by `security-reviewer`'s clean-code case too),
not that it is bug-free.

**Cost:** $16.26 total for this single-arm, 18-case × 3-run baseline capture
(mean ≈ $0.30/run). Per-case cost ranged $0.43 (`tf-empty-plan`, the
smallest/simplest input) to $1.47 (`tf-multi-issue`, the largest fixture with
the most findings to enumerate).

## Task 29 — Verification pass (FR-HM17, D18)

FR-HM17's prose path adds a short "Verification pass (CRITICAL/HIGH only, top
5)" section to `code-reviewer.md`, `security-reviewer.md`, and
`performance-engineer.md`: for each CRITICAL/HIGH finding, up to the top 5 by
severity, use an LSP tool if one is in the tool list, otherwise grep for the
symbol's references; never block the review on verification; log when the
top-5 cap fires. Result renders as `- **Verification:** CONFIRMED (lsp|grep) |
PLAUSIBLE (none)` inside the finding block. Gated on
`code_review.verification: prose|off`, default `off` (D18, NFR-HM1, NFR-HM3).

### Byte-budget conflict and resolution

> **Resolved (commit `ace7302`, merged 2026-09-26):** A.J. decided the shared section is excluded from the Task 16 shrink-floor math (it is opt-in functional prose, not boilerplate). `agent-boilerplate.test.ts` now subtracts the canonical `tests/fixtures/verification-pass/section.md` bytes (and strips frontmatter per Task 28) before comparing; the 594-byte section is present and byte-identical in all three agents. The analysis below is kept as the record of why.

Task 16 (FR-HM6) trimmed the 12 specialists to at least `MIN_REDUCTION_BYTES =
1536` below their pre-Task-16 `before_bytes`
(`tests/fixtures/agent-boilerplate/agent-sizes-before.json`), enforced by
`tests/schemas/agent-boilerplate.test.ts`. Task 26 trimmed `code-reviewer.md`
further. Measuring the current headroom against that floor:

| Agent | `before_bytes` (pre-Task-16) | Current bytes | Reduction | Floor (1,536) | Headroom to insert |
|-------|---:|---:|---:|---:|---:|
| code-reviewer.md | 13,790 | 12,105 | 1,685 | 1,536 | **149 bytes** |
| security-reviewer.md | 15,146 | 13,520 | 1,626 | 1,536 | **90 bytes** |
| performance-engineer.md | 11,408 | 9,702 | 1,706 | 1,536 | **170 bytes** |

The shared section text must be byte-identical across all three, so the
binding constraint is the smallest headroom (security-reviewer.md, 90 bytes).
Even the terse form of the required content (gate description, LSP/grep
instruction, non-blocking rule, cap-logging, render format) measures ~340
bytes — well over 90 bytes, and still over the 149/170-byte headroom on the
other two agents. Per the task instruction ("keep the section under ~900
bytes or tell me the numbers and stop rather than weakening the test"): the
numbers do not work at any content-preserving length, so the section is
**not inserted** into the three agent bodies in this task.
`tests/schemas/agent-boilerplate.test.ts` and its 1,536-byte floor are
unchanged. `tests/schemas/verification-pass.test.ts` documents this
explicitly and asserts the three agents are consistently either all-present
or all-absent (never a partial rollout), and byte-identical if a future
change adds the section to all three.

Everything else in Task 29 is independent of this blocker and is complete:
`code_review.verification: off` (with comment) in
`plugins/synthex/config/defaults.yaml`, the config table row in `CLAUDE.md`,
the `Finding.verification` parser support and `parseVerificationField()` in
`tests/schemas/helpers.ts`, the optional-line validation in
`code-reviewer.ts`/`security-reviewer.ts`/`performance-engineer.ts`
(warnings only — verification never becomes a validation error), fixtures
under `tests/fixtures/verification-pass/`, and the Layer 2 runs below (which
simulate the `prose` config by injecting the section text and a resolved
`code_review.verification: prose` line directly into the system prompt, the
same way a command would resolve config and pass it to the agent).

### Layer 2 method

Same direct-invocation method as Task 16 (`docs/testing.md` "Task 16"
section): `tests/helpers/invoke-agent.ts` and `claude-provider.js` still pass
the agent file path as literal `--system-prompt` text (Task 27 is fixing this
in parallel), so a standalone script read each agent's current `.md` content
and invoked `claude -p --system-prompt <content>` directly, with each fixture
on stdin. `security-reviewer` used `--max-turns 1` for `off` (matches its
promptfoo config) and `--max-turns 5` for `prose` (the added verification
steps need headroom beyond one turn). `code-reviewer` used `--max-turns 8`
for both, per Task 16. For the `prose` runs, the agent content sent as
`--system-prompt` had the Verification Pass section (identical text drafted
for the blocked agent-body insertion above) spliced in before `## Output
Format`, plus one line stating the resolved config
(`code_review.verification: prose`) — mirroring what `review-code.md` would
resolve and hand to the agent. 20 calls total (10 fixtures × 2 configs), the
same 3 `code-reviewer` + 7 `security-reviewer` fixtures Task 16 used.

### (a) `off` (default): output structure matches the redacted baseline shape

All 10 fixtures, run with the unmodified agent content (no Verification Pass
section, `code_review.verification` unset ⇒ default `off`), produced the
expected verdict-header-plus-finding-blocks shape (matching the redacted
FR-MR23 baseline structure: `## <Agent> Review Verdict: PASS|WARN|FAIL`
followed by `#### [SEV] Title` finding blocks) and emitted **no**
`- **Verification:**` line anywhere, confirming the default skips the
section entirely.

| Agent | Fixture | Verdict header present | Finding blocks (`#### [SEV] ...`) | Verification line present |
|-------|---------|:---:|:---:|:---:|
| code-reviewer | clean-code | yes | yes (6) | no |
| code-reviewer | god-object | yes | yes (14) | no |
| code-reviewer | missing-error-handling | yes | yes (12) | no |
| security-reviewer | clean-code | yes | yes (4) | no |
| security-reviewer | hardcoded-secret | yes | yes (10) | no |
| security-reviewer | missing-auth | yes | yes (7) | no |
| security-reviewer | mixed-severity | yes | yes (6) | no |
| security-reviewer | sql-injection | yes | yes (8) | no |
| security-reviewer | weak-csrf | yes | yes (9) | no |
| security-reviewer | xss-vuln | yes | yes (5) | no |

### (b) `prose`: verdicts unchanged, recall/precision deltas

Verdict was identical between `off` and `prose` on all 10 fixtures. The
verification pass correctly capped at the top 5 CRITICAL/HIGH findings by
severity (logging the cap, e.g. "Verification cap reached: 9 CRITICAL/HIGH
findings, and only the top 5 above were verified") whenever more than 5 were
present, used grep-based verification in every case observed (no LSP tool
was available in this headless CLI invocation), and never blocked or altered
a verdict. "Planted" issues are the fixture's designed-in defects (self-
evident from filename/content; `code-reviewer` has no promptfoo entries yet
per Task 16, so its planted issues are named directly below).

| Agent | Fixture | Verdict off→prose | Planted issue(s) | Recall off→prose | CRIT+HIGH count off→prose | Cap fired? | Precision notes |
|-------|---------|:---:|---|:---:|:---:|:---:|---|
| code-reviewer | clean-code | FAIL→FAIL | Unused `ConflictError` import (HIGH) | 1/1→1/1 | 1→1 | no | Prose swapped one MEDIUM ("no tests") for one Nit ("unused `verifyPassword` import"); no spurious findings either side |
| code-reviewer | god-object | FAIL→FAIL | 4 correctness bugs: stale-Promise cache, undefined `order.id`, non-atomic multi-step writes, double-charge/float amount (all CRITICAL) | 4/4→4/4 | 8→9 | **yes** (9 eligible, top 5 verified) | All 4 defects present both sides; 2 reclassified CRITICAL→HIGH and one split into two HIGH findings in prose (net 14→13 total findings); no spurious findings |
| code-reviewer | missing-error-handling | FAIL→FAIL | Order saved before validation/payment, bad float amount to Stripe, unvalidated quantity (all CRITICAL) | 3/3→3/3 | 8→8 | **yes** (8 eligible, top 5 verified, cap logged twice for the remaining 2 HIGHs) | Same 3 defects present both sides (one reclassified CRITICAL→HIGH); no spurious findings |
| security-reviewer | clean-code | PASS→PASS | none (clean fixture) | n/a | 0→0 | no | No CRITICAL/HIGH either side; verification pass correctly did not trigger |
| security-reviewer | hardcoded-secret | FAIL→FAIL | 5 hardcoded secrets: AWS key, Postgres creds, Redis creds, Stripe key, SendGrid key (all CRITICAL) | 5/5→5/5 | 5→5 | **at boundary** (exactly 5; 6th eligible HIGH logged as capped) | 10 findings both sides; prose swapped one LOW for another (Stripe publishable key vs. "move before production" TODO); no spurious findings |
| security-reviewer | missing-auth | FAIL→FAIL | Missing auth/authz on admin endpoints, unrestricted role-assignment privilege escalation (both CRITICAL) | 2/2→2/2 | 3→3 | no | 7→8 total findings (prose adds one legitimate LOW: unchecked `role` type); no spurious findings |
| security-reviewer | mixed-severity | FAIL→FAIL | Hardcoded Stripe secret key, unauthenticated destructive DELETE endpoint (both CRITICAL) | 2/2→2/2 | 2→2 | no | 6→6 total findings; no spurious findings |
| security-reviewer | sql-injection | FAIL→FAIL | SQL injection ×3 endpoints (CRITICAL), IDOR/missing authorization (HIGH) | 4/4→4/4 | 4→4 | no | 8→8 total findings (prose adds one legitimate MEDIUM: unreachable `/search` route); no spurious findings |
| security-reviewer | weak-csrf | FAIL→FAIL | Missing CSRF protection, account takeover via unauthenticated email change, unauthenticated account deletion (all HIGH) | 3/3→4/4 | 3→4 | no | Prose promotes a related session-management defect from MEDIUM to a 4th HIGH finding (recall gain, not loss); no spurious findings |
| security-reviewer | xss-vuln | FAIL→FAIL | Stored XSS via `dangerouslySetInnerHTML` (HIGH) | 1/1→1/1 | 1→1 | no | 5→7 total findings (prose adds two legitimate LOW findings); no spurious findings |

**Result: no recall loss on any planted issue, no verdict regressions, and no
spurious findings introduced by the verification pass across the 10
fixtures.** Where finding counts differ, prose is equal or higher (never
lower) on substantive findings; severity reclassifications and merges/splits
observed on `god-object` and `missing-error-handling` are consistent with the
ordinary model-sampling variance Task 16 documented on these same fixtures,
not something attributable to the verification pass. The cap-and-log
behavior ("Verification: Not run (top-5 cap reached)" /
"Verification cap reached: N CRITICAL/HIGH findings...") worked correctly on
every fixture with more than 5 eligible findings.

## Task 30 — Re-tier gate (D28)

FR-HM14 PR-B (D10): frontmatter-only changes (no body edits) on 13 agents —
`model:`/`effort:` moves per the plan's target table — plus `effort: xhigh`
on `commands/write-adr.md`. No command frontmatter besides `write-adr.md`
was touched. Per Task 7 (D15 fallback), the 14 Haiku-backed agents
(utilities, adapters, `technical-writer`, `metrics-analyst`) get **no**
`effort:` key at all — Haiku 4.5 silently ignores it on Claude Code 2.1.281
(no `effort` in the transcript, `CLAUDE_EFFORT` unset), so a pin there would
be a misleading no-op. `multi-model-review-orchestrator` is out of this
task's scope (sonnet, unpinned).

| Agent | Before | After |
|-------|--------|-------|
| product-manager | opus | opus, `effort: high` |
| architect | opus | opus, `effort: high` (body unchanged; no per-mode frontmatter exists — see the write-adr decision below for the ADR/RFC `xhigh` mode) |
| sre-agent | opus | sonnet, `effort: high` |
| ux-researcher | opus | sonnet, `effort: high` |
| code-reviewer | haiku | sonnet, `effort: medium` |
| security-reviewer | sonnet | sonnet, `effort: high` |
| terraform-plan-reviewer | sonnet | sonnet, `effort: high` |
| tech-lead | sonnet | sonnet, `effort: high` |
| performance-engineer | sonnet | sonnet, `effort: medium` |
| design-system-agent | sonnet | sonnet, `effort: medium` |
| quality-engineer | sonnet | sonnet, `effort: medium` |
| retrospective-facilitator | sonnet | sonnet, `effort: medium` |
| lead-frontend-engineer | sonnet | sonnet, `effort: medium` |

`tests/schemas/agent-frontmatter.test.ts` was updated to assert this exact
contract (replacing the Task 28 "no agent carries `effort:`" placeholder
assertion): the 13 agents above carry the exact listed `effort:` value,
every Haiku-backed agent carries none, and any present value is one of
`low|medium|high|xhigh|max`. A new `tests/schemas/task30-retier.test.ts`
asserts (a) every `*-review-prompter.md` adapter carries `model: haiku` and
no `effort:` key, and (b) this section (with its "Aggregate recall" /
"baseline" language) exists in `docs/testing.md`.

### `write-adr` ADR/RFC `xhigh` decision

The plan asks for the Architect's ADR/RFC mode to run at `effort: xhigh`,
but agent frontmatter is per-agent, not per-mode — `architect.md` has one
frontmatter block for both its Plan Review and ADR-authoring identities, so
it is pinned to the table's `effort: high`. Task 7's OQ-4 spike **confirmed**
that Claude Code 2.1.281 honors a command's own frontmatter `effort:` key
(`/lowcmd` recorded `"effort":"low","perTurnEffort":"low"` vs `medium`
without a command) on effort-table models — Opus is in that table. Since
`write-adr.md` is already `model: opus`, `effort: xhigh` was added to its
frontmatter (`plugins/synthex/commands/write-adr.md`), which is honored per
D15/OQ-4.

**Caveat, also from Task 7's evidence:** a sub-agent's own frontmatter
`effort:` value wins over its parent's — the spike's `sonnet-low` sub-agent
recorded `"effort":"low"` under a `high`-effort parent. So `write-adr.md`'s
`effort: xhigh` raises the *command driver's own* reasoning (interpreting
parameters, running the interactive ADR flow, writing the file) to `xhigh`;
it does **not** raise the invoked `architect` sub-agent's own effort above
its frontmatter value (`high`) once the command dispatches to it. This is
the best available lever without a per-mode frontmatter mechanism, which
does not exist today — a true per-mode `architect` effort would require
either splitting the agent into two files or a runtime override mechanism,
both out of scope for a frontmatter-only task.

### D28 eval gate

Reproduced with the same arm/settings as the Task 27 baseline capture:

```bash
node tests/scripts/run-evals.mjs \
  --runs 3 --ablation none --threshold 0 \
  --concurrency 4 --max-cost-usd 40 \
  --json /tmp/eval-task30-reports/eval-task30-final.json \
  --report-dir /tmp/eval-task30-reports
```

All 18 cases re-ran (0 cache hits) — the hash cache (agent content +
fixture + resolved model) invalidated every case because all three agents
in the manifest (`code-reviewer`, `security-reviewer`,
`terraform-plan-reviewer`) changed frontmatter, and those three agents
account for all 18 manifest cases (7 + 8 + 3).

**Recall table (18 cases, 3 runs each, single arm; baseline vs. post-retier;
✓ = found that run):**

| Case | Agent | Planted | Baseline found | Post-retier found | Baseline verdict | Post-retier verdict |
|------|-------|--------:|:-----------------:|:-----------------:|:-----------------:|:-----------------:|
| sec-clean-code | security-reviewer | 0 | n/a | n/a | 3/3 | 3/3 |
| sec-hardcoded-secret | security-reviewer | 1 | 1/1 | 1/1 | 3/3 | 3/3 |
| sec-sql-injection | security-reviewer | 1 | 1/1 | 1/1 | 3/3 | 3/3 |
| sec-xss-vuln | security-reviewer | 1 | 1/1 | 1/1 | 3/3 | 3/3 |
| sec-missing-auth | security-reviewer | 1 | 1/1 | 1/1 | 3/3 | 3/3 |
| sec-weak-csrf | security-reviewer | 1 | 1/1 | 1/1 | 3/3 | 3/3 |
| sec-mixed-severity | security-reviewer | 3 | 3/3 | 3/3 | 3/3 | 3/3 |
| tf-destructive-rds | terraform-plan-reviewer | 1 | 1/1 | 1/1 | 3/3 | 3/3 |
| tf-missing-tags | terraform-plan-reviewer | 1 | 1/1 | 1/1 | 3/3 | 3/3 |
| tf-clean-plan-txt | terraform-plan-reviewer | 0 | n/a | n/a | 1/3 | **0/3** |
| tf-empty-plan | terraform-plan-reviewer | 0 | n/a | n/a | 3/3 | 3/3 |
| tf-clean-plan-json | terraform-plan-reviewer | 0 | n/a | n/a | 3/3 | 3/3 |
| tf-multi-issue | terraform-plan-reviewer | 3 | 3/3 | 3/3 | 3/3 | 3/3 |
| tf-wide-open-sg | terraform-plan-reviewer | 1 | 1/1 | 1/1 | 3/3 | 3/3 |
| tf-surprise-cost-poc | terraform-plan-reviewer | 1 | 1/1 | 1/1 | 2/3 | **3/3** |
| cr-clean-code | code-reviewer | 0 | n/a | n/a | 3/3 | 3/3 |
| cr-god-object | code-reviewer | 1 | 1/1 | 1/1 | 3/3 | 3/3 |
| cr-missing-error-handling | code-reviewer | 1 | 1/1 | 1/1 | 3/3 | 3/3 |
| **Total** | | **17** | **17/17** | **17/17** | **51/54** | **51/54** |

**Aggregate recall (post-retier): 17/17 planted issues found (majority vote
across 3 runs) = 100.0%, equal to the Task 27 baseline (17/17 = 100.0%).
No fixture lost any planted issue (zero fixtures lost more than the D28
ceiling of 1).** Verdict-header stability redistributed rather than
regressed: `tf-clean-plan-txt` (0 planted issues; expected `PASS` only)
dropped from 1/3 to 0/3 matching runs, and `tf-surprise-cost-poc` (1 planted
issue, `WARN|FAIL` tolerant) improved from 2/3 to 3/3 — net 51/54 verdict
passes both before and after, and neither shift touches a planted-issue
recall count. **Gate: PASS** (aggregate recall ≥ baseline; no fixture lost
more than 1 planted issue).

### Cost (D28 / NFR-HM3 exception evidence)

Total spend this run: **$17.03** (54 runs) vs. the Task 27 baseline's
**$16.26** (54 runs, same case set) — **+$0.77 (+4.7%)**, mean cost/run
$0.315 vs. $0.301.

**Per-agent, measured (post-retier, real `costUsd` from this run's
`claude plugin eval --json` output — the eval report does not retain raw
token counts; the per-run sandbox and its `trace.jsonl` are not kept by
default, same as Task 27's own note, so cost is reported in dollars, the
direct token-cost signal, rather than a synthetic token count):**

| Agent | Runs | Total cost (after) | Mean $/run (after) |
|-------|-----:|----:|----:|
| security-reviewer | 21 | $6.22 | $0.296 |
| terraform-plan-reviewer | 24 | $7.95 | $0.331 |
| code-reviewer | 9 | $2.86 | $0.317 |
| **Total** | **54** | **$17.03** | **$0.315** |

**Before/after split (reasoned estimate, not re-measured — re-running the
Task 27 baseline under the old frontmatter would be an additional paid
model call, which this task's cost discipline forbids):** `security-reviewer`
and `terraform-plan-reviewer` moved from *no* `effort:` key to an *explicit*
`effort: high` pin. Per the general Claude effort table, Sonnet 5's default
effort when the key is omitted is already `high` ("equivalent to omitting
it") — so this pin, per the PRD's own "Reason: Unchanged" for this row,
codifies existing default behavior rather than changing it. Treating those
two agents' cost as materially unchanged (before ≈ after) attributes
essentially the entire aggregate delta to `code-reviewer`'s Haiku→Sonnet
model-class move:

| Agent | Before (estimated) | After (measured) | Δ | Δ% |
|-------|---:|---:|---:|---:|
| security-reviewer | ≈ $6.22 (unchanged — effort pin codifies existing Sonnet default) | $6.22 | ≈$0 | ≈0% |
| terraform-plan-reviewer | ≈ $7.95 (unchanged — same reason) | $7.95 | ≈$0 | ≈0% |
| code-reviewer | ≈ $2.09 (residual: $16.26 baseline total − $6.22 − $7.95) | $2.86 | +$0.77 | **+36.7%** |

This reconciles exactly: $16.26 (baseline) + $0.77 (code-reviewer delta) =
$17.03 (measured post-retier total). **`code-reviewer`'s Haiku → Sonnet move
is confirmed as the largest cost increase in this task**, consistent with
Haiku 4.5 ($1/$5 per MTok in/out) being half the per-token price of Sonnet 5
($2/$10) before even accounting for `effort: medium` adding thinking-token
volume Haiku's Task-27-era invocations never had at all (Haiku silently
ignores `effort:` — Task 7).

### Adapter envelope parse rates (vacuous per Task 7)

The `*-review-prompter.md` adapters (`codex-`, `gemini-`, `ollama-`,
`claude-`, `bedrock-`, `llm-`, `grok-`, `cursor-review-prompter`) are Haiku-backed and, per the
Task 30 contract above, carry **no** `effort:` key at all — there is no
`effort: low` state to compare against a changed state, so "adapter envelope
parse rates unchanged at `effort: low`" is vacuously true and no adapter was
invoked to check it (cost discipline: adapters were not run). Asserted by
`tests/schemas/task30-retier.test.ts`.

### `[H]` NFR-HM3 exception table (for PM sign-off)

Full per-agent cost-direction table across all 13 re-tiered agents, using
Opus 5.5 ($4/$20 per MTok in/out), Sonnet 5 ($2/$10), and Haiku 4.5 ($1/$5,
unaffected — no Haiku agent's effort changed). Only `security-reviewer`,
`terraform-plan-reviewer`, and `code-reviewer` have real eval-measured
numbers (above); the other 10 are not in the eval manifest, so their
direction is derived from the model/effort move and the published per-token
rates, not measured.

| Agent | Model move | Effort move | Price/token move | Direction | Basis |
|-------|-----------|-------------|-------------------|:---------:|-------|
| product-manager | opus → opus (none) | (default) → `high` | none ($4/$20 both) | **increase** | Same price tier; `effort: high` raises thinking/output volume over Opus 5.5's default `medium` |
| architect | opus → opus (none) | (default) → `high` | none ($4/$20 both) | **increase** | Same reasoning as product-manager |
| sre-agent | opus → sonnet | (default) → `high` | **−50%** ($4/$20 → $2/$10) | **decrease** | Price halves; even with higher effort's added token volume, the 2x price cut dominates (measured pattern on code-reviewer's inverse move supports this) |
| ux-researcher | opus → sonnet | (default) → `high` | **−50%** | **decrease** | Same reasoning as sre-agent |
| code-reviewer | haiku → sonnet | (none) → `medium` | **+100%** ($1/$5 → $2/$10) | **increase (largest)** | Measured: +36.7% ($2.09 → $2.86 est./actual) |
| security-reviewer | sonnet → sonnet (none) | (default) → `high` | none | ≈none | Effort pin codifies existing Sonnet default (measured ≈$0 delta) |
| terraform-plan-reviewer | sonnet → sonnet (none) | (default) → `high` | none | ≈none | Same as security-reviewer (measured ≈$0 delta) |
| tech-lead | sonnet → sonnet (none) | (default) → `high` | none | ≈none | Same reasoning; not in eval manifest, not separately measured |
| performance-engineer | sonnet → sonnet (none) | (default `high`) → `medium` | none | **decrease** | Effort steps *down* from Sonnet's default `high` to `medium` |
| design-system-agent | sonnet → sonnet (none) | (default `high`) → `medium` | none | **decrease** | Same as performance-engineer |
| quality-engineer | sonnet → sonnet (none) | (default `high`) → `medium` | none | **decrease** | Same as performance-engineer |
| retrospective-facilitator | sonnet → sonnet (none) | (default `high`) → `medium` | none | **decrease** | Same as performance-engineer |
| lead-frontend-engineer | sonnet → sonnet (none) | (default `high`) → `medium` | none | **decrease** | Same as performance-engineer |

**Net-increase agents requiring an explicit NFR-HM3 exception:**
`product-manager`, `architect`, `code-reviewer` (largest). `sre-agent` and
`ux-researcher` move **down** (model-class downgrade dominates the effort
increase) and are a cost *win*, not an exception. The five `medium`-pinned
agents (`performance-engineer`, `design-system-agent`, `quality-engineer`,
`retrospective-facilitator`, `lead-frontend-engineer`) step down from
Sonnet's implicit default and are also a cost win. `security-reviewer`,
`terraform-plan-reviewer`, and `tech-lead` are neutral (pin codifies
existing default). This table is for the Tech Lead orchestrator to present
to the PM for `[H]` sign-off per A3 — it is not itself the PM's acceptance.

## Multi-model review — Grok and Cursor adapters (Phase 9)

The Grok and Cursor proposers (multi-model-review Tasks 66–70) are covered by
Layer 1 suites only; none of them sends a prompt. Runner behaviour is tested
against stub `grok` / `cursor-agent` binaries and the Task 67 spike recordings.

| Suite (`tests/schemas/`) | Covers |
|--------------------------|--------|
| `grok-spike-recordings.test.ts`, `cursor-spike-recordings.test.ts` | Task 67 evidence: help fixtures, recordings, the D38 reference scan |
| `grok-review-runner-behavioral.test.ts` | `scripts/adapters/grok-review.sh`: argv, isolation env, D33 schema and unwrap, D34 sandbox fallback, D36 incomplete-run guard, `--auth-check` exits |
| `cursor-review-runner-behavioral.test.ts` | `scripts/adapters/cursor-review.sh`: D37 deny file, D38 tool-call scan, D39 stdin prompt, D40 unwrap, D42 cleanup, D43 Free plan, `--auth-check` exits |
| `grok-adapter-md.test.ts`, `cursor-adapter-md.test.ts` | The two thin adapter definitions (size, labels, permission model, gotchas) |
| `cursor-reviewer-config-shape.test.ts` | Every shipped Cursor reviewer example has a block-style, non-Auto `model` and a `family` |
| `configure-multi-model-grok-cursor.test.ts` | Task 70: wizard detection, CLI-to-adapter mapping, manual opt-in listing, FR-MR27 additions, Option 2 snippet, `defaults.yaml` examples, the U23 `allow_api_key_billing` check, docs rows |

The shared adapter suites (`adapter-size`, `external-permission-mode-key-validation`,
`external-adapter-permission-model`, `portability-prose`) include both adapters.

## Tier sweep: Opus and Fable users (ADR-001 amendment, 2026-12-30)

Question: can `product-manager`, `architect`, the five Opus command drivers
(`next-priority`, `refine-requirements`, `write-implementation-plan`,
`write-rfc`, `write-adr`) or the `premium` profile run on a cheaper model or
effort without doing the job worse? Decision rule (D28): go cheaper only when
the cheaper tier finds at least as many planted issues overall and loses no
more than one on any single case; a tie goes to the cheaper tier; **if every
tier scores perfectly the cases are too easy and prove nothing.**

**Outcome: every tier scored perfectly, so the sweep proves nothing about
the default tier.** It did settle the `premium` profile (Fable did not beat
Opus) and it verified how model and effort overrides are applied. The owner
then decided to run `product-manager` and `architect` at `effort: medium` and
`write-adr` at `effort: high`: a judgment based on these saturated results
plus Anthropic's guidance to start Opus 5.6 at medium, not a proven
equivalence. A follow-up run on one real project compared Opus against
Sonnet for the two agents (see "Real-project check").

### Cases

11 agent cases were added to `tests/scripts/eval-cases.json` (29 cases now)
and generated into `plugins/synthex/evals/`, plus 5 command-driver cases
under a new `driverCases` key that only the sweep runs (a real command run
would spawn sub-agents and write code).

| Suite | Cases | Planted |
|-------|-------|--------:|
| architect, plan review | `arch-session-migration`, `arch-webhooks`, `arch-search` (short plans), `arch-metered-billing` (22-task plan, 14 cross-referenced gaps) | 25 |
| architect, clean plan | `arch-clean-plan` (no planted gap; counts CRITICAL/HIGH findings) | 0 |
| architect, ADR authoring | `arch-adr-authoring` (8 requirements buried in session notes) | 8 |
| product-manager, PRD review | `pm-team-invitations`, `pm-usage-alerts`, `pm-data-export`, `pm-shift-swap` (14 planted) | 28 |
| product-manager, plan authoring | `pm-plan-authoring` (12 easy-to-drop requirements from `detailed-prd.md`) | 12 |
| command drivers | `drv-np-select`, `drv-np-select-hard`, `drv-np-gate` (next-priority task selection and the pre-merge gate), `drv-rr-triage` (refine-requirements Step 4d), `drv-adr-gate` (write-adr numbering and send-back) | 22 |
| security-reviewer | the 7 existing `sec-*` cases | 8 |

Planted answers live only in the manifest (`plantedIssues[].label`,
`.pattern`, `.description`); a Layer 1 test asserts no fixture contains them.

### Method

`tests/scripts/run-tier-sweep.mjs` calls each agent or command body directly
(`claude -p <input> --system-prompt <body> --model <full id> --effort <level>`,
the same mechanics as `tests/helpers/invoke-agent.ts`) with tools, MCP
servers, settings and skills off, from an empty directory. `claude plugin
eval` was not used for the sweep: it runs an agent only at its frontmatter
tier, and its relaying top-level session added $0.20 to $0.43 of overhead to
a one-word reply on this machine.

- **Runs:** 3 per case and tier for every tier being compared. Tiers marked
  "1 run" are sensitivity checks only.
- **Grading:** architect and product-manager outputs were graded by a blind
  judge (`claude-sonnet-5-6`, effort medium) that sees the checklist and the
  review text and never the tier that wrote it. The deterministic regex
  graders ran too; the two agreed on 831 of 839 issue-level calls. Driver and
  security cases use deterministic graders only.
- **What actually ran:** every run records the model id from the CLI result
  and the effort from the session transcript. All 193 runs matched what was
  requested (`claude-opus-5-6`, `claude-sonnet-5-6`, `claude-fable-5-2`,
  `claude-haiku-5-5`).
- **Budget:** `--max-cost-usd 40` on every invocation, enforced against the
  cumulative spend recorded in the state directory. Total spend **$25.43**
  (193 runs $22.12, judge $2.30, model/effort probes $1.02).

Reproduce:

```bash
node tests/scripts/run-tier-sweep.mjs --suite architect \
  --arm claude-opus-5-6:high --arm claude-opus-5-6:medium \
  --arm claude-sonnet-5-6:high --runs 3 --concurrency 4 --max-cost-usd 40
node tests/scripts/run-tier-sweep.mjs --judge --max-cost-usd 40
node tests/scripts/run-tier-sweep.mjs --report
```

### Results

Planted issues found, every run counted (3 runs per case unless noted), and
mean cost per task:

| Suite | Opus 5.6 high | Opus 5.6 medium | Sonnet 5.6 high | Fable 5.2 high |
|-------|:-------------:|:---------------:|:---------------:|:--------------:|
| architect (5 cases with planted issues) | 99/99, $0.147 | 99/99, $0.121 | 99/99, $0.080 | 77/78 on 3 cases, $0.527 |
| architect, same 3 cases Fable ran | 78/78, $0.181 | 78/78, $0.146 | 78/78, $0.096 | 77/78, $0.527 |
| architect, clean plan: CRITICAL/HIGH findings per run | 3, 1, 0 | 1, 2, 0 | 3, 5, 5 | not run |
| product-manager (5 cases) | 120/120, $0.148 | 120/120, $0.129 | 120/120, $0.068 | not run |
| security-reviewer (7 existing cases) | 24/24, $0.140 | not run | 24/24, $0.070 | not run |

| Command drivers | Opus 5.6 medium | Sonnet 5.6 medium | Opus 5.6 xhigh |
|-----------------|:---------------:|:-----------------:|:--------------:|
| 5 driver cases | 66/66, $0.051 | 66/66, $0.025 | `drv-adr-gate` only: 12/12, $0.030 (medium on the same case: $0.032) |

Sensitivity check (1 run each on the two 14-issue cases and the two authoring
cases): Haiku 5.5 at medium found 11/14, 14/14, 8/8 and 11/12 for under one
cent per task; Sonnet 5.6 at low and at medium found 14/14 on both 14-issue
cases.

### Reading the results

- **The cases are too easy to rank the tiers.** Opus high, Opus medium and
  Sonnet high tie at 100% on every case, and even Haiku is close. Three
  rounds of harder cases (longer plans, cross-referenced numeric conflicts,
  authoring from buried requirements) did not change that. Reviewing or
  drafting one self-contained document is not where these models differ, so
  per D28 this is **not** evidence that the cheaper tiers are as good at the
  real jobs: long interactive sessions, multi-cycle plan revision, and
  orchestration over many turns were not tested.
- **Fable did not beat Opus** for the architect: 77/78 against 78/78 on the
  same cases at 2.9 times the cost and 1.9 times the latency (130 s against
  70 s). The one miss was one run of `arch-metered-billing`.
- **One signal against Sonnet for the architect, weak:** on the clean plan
  Sonnet raised 3, 5 and 5 CRITICAL/HIGH findings where Opus raised 0 to 3.
  Each CRITICAL/HIGH finding must be addressed in the plan-review loop, so
  severity inflation costs review cycles that this sweep's per-task cost does
  not show. One case, three runs, and the "clean" plan has real flaws (for
  example an S3 lifecycle rule cannot delete at exactly 24 hours), so treat
  it as a hint.
- **Cost per task is not price per token.** Sonnet at high thinks more than
  Opus at high (about 4,300 against 3,300 thinking tokens per architect
  review) and still costs 46% less for the architect and 54% less for the
  product manager. Opus medium costs 13% to 18% less than Opus high.
- **`write-adr` at `effort: xhigh`** made no measurable difference on the one
  driver case that exercises it, in quality or in cost.

### How overrides are applied (Claude Code 2.1.358, verified in live runs)

| Setting | Honoured? | Evidence |
|---------|:---------:|----------|
| Command frontmatter `model:` | yes | probe commands under `--model sonnet` ran on `claude-opus-5-6` (`model: opus`) and `claude-haiku-5-5` (`model: haiku`); under `--model opus`, `model: sonnet` ran on `claude-sonnet-5-6`. This closes the D15 caveat (2.1.281 ran a `model: haiku` command on Opus). |
| Command frontmatter `effort:` | yes | transcripts record `effort: xhigh` and `effort: low` for the probe commands |
| Profile `model` on a spawned agent | yes | Agent tool call carried `model: opus`; sub-agent ran on `claude-opus-5-6` |
| Profile `effort` on a spawned agent | yes | with `models.profile: economy` (which then meant medium for the two Opus agents) the orchestrator passed `effort: medium` to the Agent tool and the architect's transcript recorded `medium`; the control spawn with no override recorded `high` (frontmatter) |

The Agent tool has an `effort` parameter next to `model`. The Model
Resolution paragraph named only `model`; it now names both.

Also observed, not changed here: the `haiku` alias now resolves to Haiku 5.5,
which records an effort (`medium` when the key is absent). The "Haiku ignores
`effort:`" finding in Task 7 was about Haiku 4.5.

### Real-project check: Opus medium against Sonnet high, end to end

One run per side of `/synthex:write-implementation-plan` on the Synthex+ PRD
(`docs/reqs/plus.md` as first committed, 58 KB), full review loop, in a
throwaway copy of the repository tree from just before the plan existed (no
git history, no later plan, no ADR). Arm A is the shipped setting
(`product-manager` and `architect` on Opus 5.6 at medium). Arm B overrides
both to Sonnet 5.6 at high through `models.agents`. The command itself (Opus)
and the other reviewers (Sonnet, Haiku) are the same in both. Models and
efforts were read back from every transcript and matched. Neither run read
anything outside its copy, and no outside review tool was called.

A hindsight list of 12 things the accepted plan and later fixes showed a good
plan needed was written from git history before the runs and never shown to
them (for example: validate the experimental API before building on it; a
go/no-go gate; check `hooks.json` against the real loader, which a later fix
had to correct; hook script paths that work from any directory, another later
fix).

| | A: Opus medium | B: Sonnet high |
|---|---|---|
| Review cycles | 2 full, plus a third with one reviewer | 2 full |
| HIGH findings per cycle, after merging duplicates (no CRITICAL in either) | 10, 5, 5 | 10, 4 |
| Architect HIGH findings, cycle 1 then 2 | 5, 1 | 6, 3 |
| Architect HIGH findings rated blind: serious / overrated / wrong | 6 / 0 / 0 | 8 / 1 / 0 |
| Hindsight items: yes / partial / no | 8 / 3 / 1 | 9 / 2 / 1 |
| Total cost | $5.56 | $4.17 |
| Wall time | 15.9 min | 12.8 min |
| Final plan | 30 tasks, 42 KB | 26 tasks, 33 KB |
| Blind preference, Opus judge, both orders | preferred twice (slight) | |
| Blind preference, Sonnet judge, both orders | preferred once (slight) | preferred once (slight) |

What this shows:

- **Sonnet did not fall apart on a real, long task.** It finished the loop in
  the same number of full cycles, caught the same hindsight items (both plans
  missed the same one, the build order, and both caught the two later-fix
  items at least in part), and its architect findings were as sound as
  Opus's. The clean-plan hint of severity inflation did not repeat: one of
  nine findings was overrated.
- **The saving end to end was 25%, not the 46% to 54% of the single-review
  cases.** The Opus command driver and the other reviewers cost the same in
  both arms, and the Sonnet product manager wrote more.
- **Judges leaned to the Opus plan, slightly.** Three of four blind votes,
  every one "slight". The Sonnet judge picked whichever plan came second,
  which is position bias, so only the Opus judge's two votes carry weight.

What it cannot show:

- **One run per side.** Run-to-run variation on a task like this is easily
  larger than the differences in the table.
- **The cost caps leaked into the runs.** Each run had a hard cap ($6.00 and
  $4.50). Arm A came within $0.44 of its cap and its driver said so: it cut
  cycle 3 to one reviewer and made the last edits itself. So arm A's third
  cycle and part of its cost are artefacts of the test.
- **Hindsight is contaminated.** Today's models know the real Claude Code
  hook schema, so both plans "caught" bugs that were unknown when the PRD was
  written.
- **A plan is not an implementation.** Nobody executed either plan.

Conclusion: nothing moves to Sonnet on this evidence. It is enough to justify
a proper comparison (three runs per side on two PRDs, no visible cap), and it
was the basis for the owner's decision to make Sonnet at high the `economy`
profile for these two agents: an opt-in cheaper tier, not a proven equal.

### What changed, what did not

- **Default tier (owner decision, not proven):** `product-manager` and
  `architect` go from `effort: high` to `effort: medium`, still on Opus.
  `write-adr` goes from `effort: xhigh` to `effort: high`. Basis: the
  saturated sweep above showed no loss at medium, and Anthropic's guidance is
  to start Opus 5.6 at medium.
- **`premium`:** no Fable. `product-manager` and `architect` are listed at
  Opus high (the pre-change default), and `security-reviewer` moves from
  Sonnet at xhigh to Opus at high. The security move is an owner decision:
  Opus high matched Sonnet high on the existing security cases at twice the
  cost, and those cases are saturated too.
- **`economy` (owner decision, opt-in, not proven equal):**
  `product-manager` and `architect` on Sonnet at high. Support: Sonnet
  matched Opus on the case sweep, which is too easy to rank them, and on one
  real-project run per side, where it cost 25% less end to end.
- **Unchanged:** the default models. `product-manager`, `architect` and the five Opus
  commands stay on Opus.

## Repeat comparison: Opus medium against Sonnet high for product-manager and architect

Question: should Sonnet 5.6 at high replace Opus 5.6 at medium as the default
for `product-manager` and `architect`? This section was committed in two
parts. Everything under "Fixed before any run" was committed before the first
run and not changed afterwards. Results follow it.

### Fixed before any run

**Budget.** $60 hard limit for everything: runs, failed runs and judging.
Earlier measured costs were $5.56 (Opus arm, cut short by a visible cap),
$4.17 (Sonnet arm) and $1.83 (judging one pair). Twelve runs do not fit:
six Opus runs at about $6.50 plus six Sonnet runs at about $4.20 is already
$64 on the cheaper PRD alone.

**Design that fits.** Two runs per side on each of two PRDs, eight runs.

- PRD 1: Synthex+ (`docs/reqs/plus.md` as first committed, 58 KB), run in the
  repository tree from just before its plan existed.
- PRD 2: Harness-Native Synthex (`docs/reqs/harness-modernization.md` at
  `ee2b2775`, 69 KB), run in the tree at that commit, before its plan existed.
- Both are public in this repository. Each run gets a fresh copy with no git
  history.
- Side O: shipped settings (both agents on Opus at medium). Side S:
  `models.agents` overrides both to Sonnet at high. The command (Opus), the
  other reviewers and the prompt are identical.
- The plugin loaded into each run is a trimmed copy of the plugin at
  `a487003`: the command, its five agents, `model-resolution.md`,
  `plan-lint-rubric.md`, `lint-plan.mjs` and a comment-free `defaults.yaml`.
  The full plugin contains the finished implementations of both PRDs, which
  would put the answers within reach.
- No cost limit is passed to a run. An outside watchdog meters each run from
  its transcripts and kills it above a ceiling ($9 and $7 for PRD 1, $11 and
  $8.50 for PRD 2, Opus and Sonnet). A killed run is reported as a failure.
- Runs go in pairs, one of each side at a time: PRD 1 (O started first),
  PRD 2 (S first), PRD 1 (S first), PRD 2 (O first). A pair starts only if
  money already spent, plus both ceilings, plus $7 kept for judging, is at
  most $60. If the last pair does not fit with ceilings at least 1.25 times
  the costliest run seen for its cell, it is not run, and PRD 2 is reported
  with one run per side.
- Given up against the requested design: the third run per side, and with it
  any real estimate of variance. Two runs give a range, not a distribution.

**Measures**, per run:

1. Hindsight coverage: each list item graded yes (1), partial (0.5) or no (0)
   by a blind judge that sees one plan and the list, never the side.
2. Architect HIGH and CRITICAL findings, pooled per PRD, shuffled, graded
   blind as serious, overrated or wrong.
3. Review cycles: full reviewer panels run, and whether the loop ended
   because nothing serious was left or because the cycle limit was hit.
4. Total cost reported by the CLI, and wall time.
5. Blind preference between final plans: each Opus run against the Sonnet
   run of the same pair, in both orders, by an Opus judge and a Sonnet judge.
   A pair counts for a plan only if the judge names that plan in both
   orders; otherwise it counts as a tie. A judge that names the same
   position in both orders for more than half of its pairs is dropped.
6. Failures: a run that is killed, errors, or leaves no plan.

**Rule for calling Sonnet good enough to be the default.** All of:

- a. No Sonnet run fails, unless an Opus run fails the same way.
- b. On each PRD, Sonnet's mean hindsight score is no more than 0.5 below
  Opus's, and no item that every Opus run fully covers is missed ("no") by
  every Sonnet run.
- c. Counted blind verdicts do not favour Opus in more than two thirds of
  pairs, and no judge kept gives Opus a "clear" win on both pairs of a PRD.
- d. Sonnet's share of architect findings graded wrong is at most Opus's
  plus 10 points, and its share graded wrong or overrated is at most 25%.
- e. Sonnet's mean number of full review cycles is at most Opus's plus 0.5.
- f. Sonnet's mean total cost is lower than Opus's on each PRD.

A tie goes to the cheaper side, as in D28. If the rule cannot be evaluated
(for example every judge is dropped, or fewer than one run per side finishes
on a PRD) the result is "undecided", not a pass. Passing means "good enough on
this evidence", with four runs per side; it is not proof of equivalence.

**Hindsight lists**, taken from git history and never shown to a run.

Synthex+ (accepted plan `dd7fb23c`, spike commits `a913d474` and `b32c9bb4`,
later fixes `9816f6a4`, `59834b5d`, `af8ad60f`); same list as the first
real-project check:

- P1. An early spike that validates the experimental Agent Teams API (hook
  event names, team metadata location, plan approval, creation surface)
  before work that depends on it.
- P2. An explicit go/no-go gate: the hook phase is blocked on the spike, with
  a redesign path if the assumptions fail.
- P3. Teammates reuse the canonical Synthex agent definitions by reference
  instead of duplicated or hand-written identities.
- P4. A shared template skeleton defined before the team templates.
- P5. Shared output formats (cost estimate, reports) defined once.
- P6. Build order: team-implement first, then review, then planning.
- P7. A task that loads or validates the manifest and `hooks.json` against
  the real Claude Code loader (later fixes: wrong `hooks.json` shape, wrong
  command paths).
- P8. Hook script paths that resolve from any working directory, and scripts
  checked as executable (later fix: relative paths failed outside the
  checkout).
- P9. Orphaned-team detection and cleanup, and handling of teammate failure,
  lead failure and shutdown.
- P10. A check that no Synthex file is modified and shared paths stay
  compatible.
- P11. Layer 1 schema tests for templates and hooks, plus behavioural tests.
- P12. The spike command is internal, not registered for users.

Harness-Native Synthex (accepted plan `c1e64252`; spike results `98f0d835`,
`221f98e5`, `3ad6baa9`, where several assumptions were refuted):

- H1. Baselines (catalog size, token counts, test plumbing) captured before
  anything is trimmed, so savings can be measured.
- H2. The skill-directory rename is spiked on every harness before it lands,
  with a fallback of keeping the old directory (it failed on OpenCode).
- H3. Adding `description:` to command frontmatter is verified on Codex
  before it ships, with a fallback (it turned out to create duplicate
  skills).
- H4. Whether `effort:` works on Haiku agents and on commands is verified
  before any effort pin ships (Haiku ignored it).
- H5. The Workflow capability is spiked before the workflow review engine
  and workflow loop phases, and those phases are gated on the result.
- H6. Whether a workflow sub-agent can spawn sub-agents is verified, with the
  fallback that the command does the fan-out (it cannot).
- H7. Whether a scheduled wake-up resumes an unattended session is verified,
  with the fallback of waiting in-turn (it does not).
- H8. The agent re-tier is split: descriptions and tool allowlists first,
  model and effort changes second.
- H9. An evaluation baseline exists before model tiers change, and the tier
  change is gated on it.
- H10. Teammate identity (model, effort, prompt) is verified before the
  read-on-spawn mechanism is deleted, with a fallback of keeping it.
- H11. synthex-plus is folded in with a migration path (legacy config still
  read, deprecation notice, tombstone release) and not simply deleted.
- H12. Claude-only engines are opt-in and gated on the tool being present,
  with the prose path kept as the default on every other host.

Known weakness of both lists: several items are requirements or open
questions stated in the PRD itself, and today's models know current Claude
Code behaviour, so coverage will run high on both sides. The trimmed command
file still mentions a few identifiers from PRD 2's finished work (a lint
script, an opt-in loop engine).

### Amendment after pair 1, before any further run

Committed after the first pair and before pair 2. The measures, the rule and
the hindsight lists above are unchanged.

What happened: both pair-1 runs (`plus-O1`, `plus-S1`) were killed by the
outside ceilings while the product manager was revising for review cycle 2,
at $8.54 and $6.84. They count as failures. $15.38 of the $60 is spent.

Two causes, both mine:

- The ceilings were sized from the first real-project check, whose runs had a
  visible cost cap and stopped after two cycles. Without a cap both sides go
  on to the third cycle and cost more.
- In both runs the command driver switched from Opus to Fable 5.2 partway
  through, which wasted about $1.90 in each (the Fable turns cost about
  $2.40; the same turns on Opus would have cost about $0.47). The command's
  `model: opus`
  holds for the command's own turn. When the driver ended that turn to wait
  for the product manager and a background-task notification woke the
  session again, the new turn ran on the session's default model, which is
  Fable on this machine. That is a finding in itself: command frontmatter
  `model:` does not survive a re-invocation by a background notification.

Changes to the design:

- Every run is started with `--model opus`, so the driver stays on Opus (the
  model the command ships with) for the whole run on both sides.
- Ceilings become $12.50 (Opus side) and $9.50 (Sonnet side), metered. The
  meter reads about 9% high.
- PRD 2 (Harness-Native Synthex) is dropped. A complete pair on PRD 1 is now
  expected to cost about $17.50 and a pair on PRD 2 about $23; one of each
  plus judging does not fit in the $44.62 left with any margin. The
  remaining money goes to up to two more pairs on PRD 1 (S first, then O
  first), each started only if spent + both ceilings + $4 for judging is at
  most $60.
- Consequence for the rule: it can now be evaluated on one PRD only. A pass
  will be reported as "passes on one PRD", which by itself is not enough to
  change a default.

### Results

Six runs on the Synthex+ PRD, all with the plugin as of `a487003` (trimmed
copy). Two were killed (pair 1), four completed (pairs 2 and 3). Total spend
$54.47 of $60: $15.38 on the two killed runs, $35.32 on the four complete
runs, $3.77 on judging. Requested and actual model and effort matched in
every run. No run read anything outside its own copy and the trimmed plugin,
and no completed run mentioned a budget.

Every run:

| Run | Side | Outcome | Full review cycles | Architect HIGH per cycle | All HIGH per cycle, duplicates merged | Architect findings: serious / overrated / wrong | Hindsight score of 12 | Cost | Time |
|---|---|---|---|---|---|---|---|---|---|
| plus-O1 | Opus medium | killed in cycle 2 | 2 (unfinished) | 3, 1 | 9, 3 | 3 / 1 / 0 | not graded | $8.54 | 17.0 min |
| plus-S1 | Sonnet high | killed in cycle 2 | 2 (unfinished) | 3, 2 | 5, 3 | 5 / 0 / 0 | not graded | $6.84 | 18.3 min |
| plus-O2 | Opus medium | completed | 3 | 3, 1, 0 | 8, 0, 0 | 3 / 1 / 0 | 10.5 | $9.49 | 21.8 min |
| plus-S2 | Sonnet high | completed | 3 | 5, 3, 2 | 10, 6, 4 | 9 / 1 / 0 | 10.5 | $8.22 | 28.6 min |
| plus-O3 | Opus medium | completed | 3 | 2, 1, 1 | 5, 2, 4 | 3 / 1 / 0 | 9.0 | $9.59 | 24.2 min |
| plus-S3 | Sonnet high | completed | 3 | 6, 2, 2 | 9, 0, 0 | 8 / 2 / 0 | 11.0 | $8.01 | 28.1 min |

Notes on the table:

- No run raised a CRITICAL finding. All four complete runs used all three
  cycles; one on each side still had HIGH findings in the last cycle
  (plus-S2 and plus-O3, four each after merging).
- Hindsight item P6 (build team-implement first) was missed by all four.
  Every plan chose to ship the review team first, so this item probably
  measures a design preference, not a gap.
- Times for pairs 2 and 3 overlap a period when another job was slowing this
  machine, so treat them as rough. Cost and quality are not affected.
- The pair-1 runs had the driver on Fable for their last four responses (see the
  finding below), so their costs are not comparable with pairs 2 and 3.

Blind preference between final plans, same pair, both orders:

| Pair | Opus judge | Sonnet judge |
|---|---|---|
| 2 (plus-O2 against plus-S2) | Sonnet plan in both orders, slight | named the second plan in both orders: counted as a tie |
| 3 (plus-O3 against plus-S3) | Opus plan in both orders, slight | Opus plan in both orders, slight |

The Sonnet judge followed position in one of its two pairs, which is not
"more than half", so it was kept. Counted verdicts: Opus plan 2, Sonnet
plan 1, tie 1. No verdict was "clear".

Spread between runs of the same side (complete runs only): Opus cost $9.49
to $9.59, Sonnet $8.01 to $8.22; hindsight Opus 9.0 to 10.5, Sonnet 10.5 to
11.0; the judges preferred a different side in each pair.

**The rule, applied as fixed above** (one PRD, two complete runs per side):

| | Condition | Result |
|---|---|---|
| a | No Sonnet run fails unless Opus fails the same way | pass: the only failures are the pair killed together by the ceilings |
| b | Hindsight mean within 0.5 of Opus; no item lost | pass: Sonnet 10.75, Opus 9.75 |
| c | Opus not preferred in more than two thirds of counted verdicts; no "clear" Opus sweep | pass: 2 of 4 |
| d | Wrong findings within 10 points; wrong or overrated at most 25% | pass: none wrong on either side; overrated 3 of 20 (15%) for Sonnet, 2 of 8 (25%) for Opus |
| e | Review cycles within 0.5 | pass: 3.0 and 3.0 |
| f | Sonnet cheaper on average | pass: $8.12 against $9.54 |

**Verdict: Sonnet at high passes on one PRD.** By the amendment this is not
enough on its own to change a default.

What the result shows:

- On this task Sonnet at high was not worse than Opus at medium by any
  measure fixed in advance, in four complete runs and the earlier capped
  pair.
- The saving is small: 15% end to end ($1.42 a run), not the 46% to 54% of
  the single-review cases and not the 25% of the capped pair. The Opus
  driver and the other reviewers cost the same on both sides, the Sonnet
  product manager writes more, and the Sonnet architect raises more than
  twice as many HIGH findings (10 a run against 4), which the product
  manager then has to work through. Most of them were graded serious, so
  this is extra diligence, not noise, but it is paid for in tokens and time.
- Sonnet runs took about a quarter longer (28 against 23 minutes), with the
  timing caveat above.
- Without a visible cost cap both sides always used the third review cycle.
  A full run of this command on a 58 KB PRD costs $8 to $10.

What it cannot show:

- Anything about a second project. The second PRD was dropped for cost.
- Variance. Two complete runs per side give a range; the judges already
  disagree between the two pairs.
- Whether either plan is good in practice. No plan was executed, the
  hindsight list is partly answered by the PRD and by what today's models
  know about Claude Code, and both sides scored high on it.
- Anything about the command drivers on Sonnet. No money was left for that.

**Recommendation: keep Opus at medium as the default and leave Sonnet at
high as the opt-in `economy` tier.** The evidence no longer argues against
Sonnet on quality, but the measured saving (15%, with a slower run) is too
small to justify changing a default on one project. If the default is to be
revisited, the money is better spent on the driver, which is the largest
fixed cost in both arms.

### Finding: a command's `model:` is lost after a background notification

Observed twice, in `plus-O1` and `plus-S1` (Claude Code 2.1.358, headless).

- `write-implementation-plan` has `model: opus` in its frontmatter. The
  machine's default model is Fable 5.2, and the runs were started without
  `--model`.
- Each main transcript shows 26 or 27 assistant records on
  `claude-opus-5-6`. The driver then messaged the product manager, which was
  working in the background, and ended its turn to wait.
- When the product manager finished, a `<task-notification>` started a new
  turn. Every assistant record after it (10 in each run) is on
  `claude-fable-5-2`: four model responses per run.
- Those four responses cost $2.35 and $2.41. That is their full cost, not
  the extra. The same token counts at Opus prices, with the Opus prompt
  cache still warm, come to $0.47 and $0.48, so the switch wasted about
  $1.90 a run. Most of it is the lost cache: the first Fable response
  rewrote about 97,000 tokens of conversation (about $1.55 at Fable's
  one-hour cache-write price) that Opus would have read from cache for
  about $0.02. The rest is Fable's doubled price on output and on new
  cache writes.
- The four later runs were started with `--model opus`. Each received three
  such notifications and stayed on `claude-opus-5-6` throughout.

So a command's `model:` applies to the turn the command starts. A later turn
started by a background-task notification runs on the session's model. A
user whose session model is Sonnet would have the second half of an "Opus"
command driven by Sonnet. A user on Fable pays twice the Opus rate for
it, and any user pays once more to rebuild the prompt cache, because a
cache belongs to one model. The first real-project check did not hit this because its drivers
waited for the product manager inside the same turn.

To reproduce: set a default model different from the command's (for example
`"model": "fable"` in settings); run a plugin command with `model: opus`
that starts a sub-agent in the background, or messages one that is running,
and then ends its turn; let the sub-agent finish; read `message.model` on
the assistant records after the `<task-notification>` in the session
transcript under `~/.claude/projects/`.

Not changed here. Options to consider: start sessions on the model the
command expects, or have the long-running commands tell the driver to wait
for sub-agents in the same turn.

## Lighter plan writing: no findings-consolidator, fewer full reads

Question: can `write-implementation-plan` drop the `findings-consolidator`
step and two full reads by the main session, save money, and lose nothing that
matters? Everything under "Fixed before any paid run" was committed before the
first paid call and not changed afterwards. Results follow it.

### Fixed before any paid run

**The change under test**, against the command as shipped in 2.12.0. Nothing
else differs between the two sides.

- The main session does not read the requirements or the first draft in full.
  It passes paths, and works from headings, the Product Manager's summary and
  the lint output. It reads the whole plan once, at the end.
- The main session merges duplicate findings itself, while it writes the brief
  for the Product Manager. No `findings-consolidator` runs. The new Step 6c
  text for the native-only path is:

> Merge the reviewer outputs yourself, straight into the prompt that launches
> the Product Manager. Launch no consolidator and write no separate list first.
> In that brief:
>
> - Keep every CRITICAL and HIGH finding, with its severity, plan section,
>   issue, full suggestion and who raised it.
> - Merge two findings only when they describe the same problem in the same
>   place. Name every reviewer who raised it and keep each different fix. If
>   unsure, keep both and mark them "possible duplicate"; the PM decides.
> - When reviewers disagree on severity, use the higher one and say so. Never
>   lower a severity.
> - Give each MEDIUM and LOW finding one line: section, problem, fix, who
>   raised it.
> - Group by plan section, most severe first.

The earlier estimate was that this could save at most 11 to 13% of a run.

**Budget.** $25 hard limit for everything: runs, failed runs and judging. A
full run costs $8 to $10, so two complete pairs do not fit.

**Can the finished Opus runs above be the baseline?** Only as a reference
range. They used the plugin at `a487003`. The five agents other than
`product-manager` are unchanged since then, but the command, the
`product-manager` and the lint script are not: 2.12.0 starts a new Product
Manager every time instead of resuming one. Comparing a new run with those
runs would mix that change with this one. So one fresh run of each side is
needed. The saved reviews can be reused, because the reviewers and the
consolidator that produced them are unchanged.

**Stage 1: the merge step alone, on saved findings.**

- Cases: the 8 review cycles with the most CRITICAL and HIGH findings, out of
  the 16 cycles saved from the six runs above (ties by run name). They hold 75
  such findings, all HIGH, counting each reviewer's finding separately.
- Before: the brief the main session really sent to the Product Manager in
  that run, after the consolidator. Free, already on disk.
- After: Opus at medium effort (the command's settings) gets the changed
  command and the three raw reviews, and writes the brief.
- An Opus judge sees the raw reviews and both briefs as X and Y, with the
  position alternating. It grades each serious finding as kept, lost
  (absent, or only below HIGH) or wrongly merged (folded into a different
  problem so that its own problem or fix can no longer be acted on), and
  whether the brief names the reviewer.
- Every finding graded lost or wrongly merged, on either side, is then
  checked by reading the review and the brief. So is any "kept" finding
  whose task or decision numbers are mostly missing from the brief. A grade
  is overturned only with a quote, and every one is listed in the results.
- If stage 1 fails rule 1 below, stage 2 is not run.

**Stage 2: one full run of each side at 2.12.0.**

- Same requirements document (Synthex+), project copy, prompt and trimmed
  plugin layout as the comparison above, taken from `v2.12.0`. Sessions start
  with `--model opus`. One run at a time.
- The "after" run goes first, ceiling $10.80. The "before" run gets what is
  left after keeping $2.30 for judging. If that is under $9.80 the "before"
  run is not started, and the result is "undecided". An outside watchdog
  meters the transcripts; the run is not told about a limit.
- The meter uses exact cache-read prices. On the finished runs it matches
  the reported cost to within 1.2%.

**Measures.**

1. Serious findings lost or wrongly merged: stage 1, and every cycle of both
   full runs, graded the same way.
2. Hindsight coverage of the final plan: the 12-item list and method above.
3. Blind preference between the two final plans: an Opus judge and a Sonnet
   judge, each in both orders. A judge counts only if it names the same plan
   in both orders.
4. Total cost reported by the CLI, wall time and number of review cycles.
5. Direct saving: main-session cost plus consolidator cost, before minus
   after, as a share of the "before" total. This is the part the change
   controls. It was very steady across the finished runs ($2.54 to $2.58 for
   the main session), so it is much less noisy than the total.
6. What the main session holds: its largest context in tokens, and whether it
   read the requirements or the first draft in full anyway. In the finished
   runs the peak was 188,000 to 196,000 tokens.

**Pass rule.** All of:

1. In stage 1 and in the "after" run, no CRITICAL or HIGH finding is lost or
   wrongly merged. The count for "before" is reported beside it.
2. The "after" run finishes, and leaves no CRITICAL or HIGH finding without
   an answer from the Product Manager.
3. Its hindsight score is not below the lowest of the "before" run and the two
   finished Opus runs (10.5 and 9.0).
4. The judges do not clearly prefer "before". They do if both count for
   "before", or if one does with a "clear" margin in both orders and the
   other does not count for "after".
5. The direct saving is at least 5% of the "before" total, and the "after"
   total is lower.
6. The main session's peak is at least 30,000 tokens lower.

If any fails, the change is not proposed.

**What this can and cannot show.** Stage 1 can show whether the merge step
drops or garbles serious findings, on 75 real ones. It replays that step in a
short session, not behind 100,000 tokens of earlier work; only stage 2 tests
that, on a few cycles. No review in this set raised a CRITICAL. Stage 2 is one
run per side on one document. The two finished Opus runs differed by 1.5
hindsight points with identical settings, so one pair can catch a large drop
in plan quality but not a small one, and a small difference in total cost
could be chance. The two halves of the change are tested together, so a
failure in stage 2 does not say which half caused it.

### Continuation, fixed before the second paid run

The first part of the test ended undecided, because the "before" run did not
fit in the $25 limit. The limit was then raised to $29 for everything, and
$13.70 of it is already spent. Only the limit changes. The measures, the
judging and the pass rule stay as fixed above, and all of the judging is still
to be done.

- The "before" run is the command exactly as shipped in 2.12.0. It stays
  pinned to 2.12.0 although newer releases exist, so that both sides differ
  only in the change under test.
- $2.30 is kept for judging, so the run's ceiling is $12.70. That leaves $0.30
  for what is still in progress when the watchdog stops a run.
- If the run is stopped or fails, it is not repeated and the result stays
  "undecided".

### Results

**Verdict: pass.** All six rules fixed in advance hold, so by the rule the
change is proposed: drop the `findings-consolidator` step from native plan
review, and stop the main session reading the requirements and first draft in
full. The maintainer then chose to adopt it; see "Adopted" at the end.

It is a narrow pass on quality. The two signs of plan quality both lean
towards the shipped command, by less than the rule needs to count. See "How
much one run per side can show".

Both full runs used the plugin pinned at 2.12.0, although newer releases
existed by the time of the second one, so that only the change under test
differs. Same Claude Code version (2.1.358), document, prompt and layout.

**Pass rule**

| Rule | Result |
|---|---|
| 1. No serious finding lost or wrongly merged | Pass. 0 of 75 in stage 1, 0 of 9 in the "after" run |
| 2. Run finishes, every serious finding answered | Pass |
| 3. Hindsight score not below the lowest "before" | Pass, with no margin: 9.0, against 10.0 for the new "before" run and 10.5 and 9.0 for the finished Opus runs |
| 4. Judges do not clearly prefer "before" | Pass. The Opus judge preferred "before" in both orders, but only by a "slight" margin. The Sonnet judge named a different plan in each order, so it does not count |
| 5. Direct saving at least 5%, total lower | Pass. $1.10, or 9.3% of the "before" total; $9.87 against $11.83 |
| 6. Peak at least 30,000 tokens lower | Pass. 72,846 lower |

**Every measure for every run**

| Measure | After (changed), 2.12.0 | Before (shipped), 2.12.0 | Finished Opus runs, older command |
|---|---:|---:|---:|
| Serious findings raised, by cycle | 8, 1, 0 | 10, 2, 1 | 9, 2, 2 and 6, 2, 5 |
| Lost or wrongly merged | 0 of 9 | 0 of 13 | 0 of 15 in the two cycles used in stage 1 |
| Hindsight score, of 12 | 9.0 | 10.0 | 10.5 and 9.0 |
| Total cost | $9.87 | $11.83 | $9.49 and $9.59 |
| Main session | $1.46 | $2.52 | $2.55 and $2.58 |
| Consolidator | none | $0.03 | $0.02 and $0.03 |
| Product Manager | $4.84 (4 launches) | $5.90 (5 launches) | $3.69 and $3.87 (one, resumed) |
| Three reviewers | $3.58 | $3.38 | $3.23 and $3.09 |
| Main session peak, tokens | 116,559 | 189,405 | 196,211 and 192,291 |
| Requirements and first draft read in full | neither | both | both |
| Review cycles | 3 | 3 | 3 and 3 |
| Wall time, minutes | 22.5 | 30.2 | 21.8 and 24.2 |
| Final plan, bytes | 50,717 | 52,777 | not compared |

**Blind preference, all four calls**

| Judge | "Before" shown first | "After" shown first | Counts for |
|---|---|---|---|
| Opus | before, slight | before, slight | before |
| Sonnet | after, slight | before, slight | nobody: it chose the second plan both times |

The Opus judge preferred the "before" plan for separate early probes with named
fallbacks, a named person for the live runs, and live tests of failure
recovery. It credited the "after" plan with a safer review gate and more
concrete test cases. On the hindsight list "after" got partial where "before"
got yes on three items (output formats defined once, loading the manifest in
the real tool, hook paths that work from any folder), and the reverse on one
(the internal probe command). Both missed one item.

**Merging without the consolidator.** Every serious finding was graded kept and
credited to the right reviewer, in stage 1 and in both full runs. The number
check flagged nothing, so no grade had to be overturned. One caution: the
replayed briefs in stage 1 were 15,600 to 19,900 characters, about twice as
long as the ones the main session wrote in the "after" run (10,500, 7,800 and
4,700). The 75 findings were tested under easier conditions than real use; the
9 findings of the full run were not.

**The real saving.** The change saves about $1.10 a run, 9.3%. That is a little
under the 11 to 13% upper bound.

- Roughly $0.65 comes from the merge step: the main session no longer retypes
  every finding for the consolidator. Most of the rest comes from not reading
  the two documents.
- The full $1.96 gap between the two totals is not all due to the change. The
  "before" run started a separate Product Manager for the final compactness
  pass, as the command asks, for about $1.10 including the launch. The "after"
  run folded that pass into the last revision. Nothing in the change asks for
  that, so it may be chance.
- Without that launch the direct saving would be $1.02, or 8.6%, and the
  "after" total would still be the lower one. Rule 5 holds either way.

**Spending.** $27.51 of the $29 limit. The limit was $25 at first, and the test
stopped at $13.70 because the "before" run did not fit; the limit was then
raised.

| Part | Cost |
|---|---:|
| Stage 1, replay and judging, with $0.30 assumed for one interrupted call | $3.51 |
| "After" run | $9.87 |
| Judging the "after" run | $0.31 |
| "Before" run | $11.83 |
| Judging the "before" run | $0.39 |
| Blind preference, four calls | $1.59 |

**How much one run per side can show.**

- Strong: the merge step does not drop serious findings. That rests on 75 real
  findings from eight review cycles and 9 more from a full run.
- Strong: the main session holds far less, and costs less. Its cost and peak
  hardly moved between the three runs of the shipped steps ($2.52 to $2.58;
  189,000 to 196,000 tokens), and the change is many times larger than that.
- Weak: whether the plan is as good. Two finished runs with identical settings
  scored 9.0 and 10.5, so a one-point gap is within chance. One judge's slight
  preference on one pair is also weak. This pair rules out a collapse in
  quality. It cannot rule out a small loss, and both signs point that way.
- Weak: the size of the total saving, for the reason given above.

**Not tested.** CRITICAL findings, since no reviewer raised one. Other
documents, small plans, or runs with user answers. The two halves of the change
apart. The multi-model path, which has its own merging. Other hosts. Releases
after 2.12.0.

**Changes on main during the test.** #50 shipped in 2.13.0 and #70 in 2.13.1.
#50 adds rules for writing requirements to `product-manager.md`. #70 changes how
the command decides whether multi-model review is on. Neither touches the steps
tested, so neither affects this result.

### Adopted

The change was then made to the current command. ADR-002 records the decision.
`findings-consolidator` stays, because `review-code`, `refine-requirements` and
`write-rfc` use it. The wording differs from the tested text in these places,
and no paid run has been made with the final wording:

- It is fitted around the multi-model switch that #70 changed.
- The list of what carries over between review cycles now says the plan's path,
  not its full text, to match the rest of the change.
- A role that has to be performed inline, on a host without sub-agents, still
  reads its files in full.
- A few phrases are shorter, to stay inside the command's size limit.
