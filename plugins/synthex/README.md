# Synthex

AI agents modeled after a software startup org chart — specialized roles that synthesize to discover, build, ship, operate, and learn from complete, production-quality software.

## Installation

### Claude Code

Install the LumenAI marketplace, then install Synthex:

```bash
/plugin marketplace add bluminal/lumenai
/plugin install synthex
```

### Codex

Install the same marketplace and plugin with the Codex CLI:

```bash
codex plugin marketplace add bluminal/lumenai
codex plugin add synthex@lumenai
```

Codex exposes the command and agent names as skills. Mention them with `$` (for example, `$review-code` or `$architect`) or select them from `/skills`. These are generated compatibility entrypoints; the Markdown in `commands/` and `agents/` remains the shared behavioral source of truth for every supported harness.

### Grok

Install the LumenAI marketplace, then install Synthex:

```bash
grok plugin marketplace add bluminal/lumenai
grok plugin install synthex --trust
```

Grok loads the same generated `portable-skills/` entrypoints Codex uses. The Grok manifest registers that skills directory only, so the Claude command and agent files are not also published as a second set of slash commands or agents. Invoke a workflow as `/synthex:review-code` (or `/review-code` when the name is unambiguous). The installed plugin still includes `commands/`, `agents/`, `config/`, `scripts/`, and `docs/` so each skill can read its canonical source.

### Gemini CLI and OpenCode

Gemini CLI and OpenCode use the same generated Agent Skills bundle rather than a native marketplace plugin. Install `portable-skills/` with the sibling `agents/`, `commands/`, `config/`, `scripts/`, and `docs/` directories under the harness's documented workspace or project skill root; preserving that layout lets each `SKILL.md` load the canonical workflow source and lets cold-path includes (`${CLAUDE_PLUGIN_ROOT}/docs/<x>.md`) resolve.

OpenCode's built-in skill discovery only scans `.claude/skills/**` and `.agents/skills/**`, so a `portable-skills/` install is otherwise invisible to it. Add an `opencode.json` at the project root pointing `skills.paths` at wherever you installed the bundle, for example:

```json
{
  "$schema": "https://opencode.ai/config.json",
  "skills": { "paths": [".agents/portable-skills"] }
}
```

This restores full discovery (confirmed empirically; see `docs/specs/harness-modernization/spikes.md`, Task 21, Q7).

### Hermes Agent

Hermes has no local-path form for `hermes skills install` (it only takes a registry identifier or an HTTPS URL to a `SKILL.md`), so the whole plugin tree has to be placed in the project rather than installed skill-by-skill:

```bash
cp -R path/to/plugins/synthex <project>/.agents/synthex
ln -s .agents/synthex/portable-skills <project>/.agents/skills
cd <project> && hermes skills trust
```

Never nest `commands/` or `agents/` inside a skill folder — Hermes's Skills Guard scans project skills at load and quarantines (fail-closed) any it scores `dangerous`, and the canonical `commands/`/`agents/` files trip several of its heuristics (path traversal, agent-config modification) when placed inside a skill directory. The symlink layout above keeps them outside every skill folder, so nothing is quarantined. `hermes skills trust` is per git checkout; run it again after re-cloning. See `docs/specs/harness-modernization/spikes.md`, Task 8, for the full spike this recipe is based on.

### Standing review pools

Standing review pools (`/synthex:start-review-team`) need Claude Code's Agent Teams tools and are a documented gap elsewhere:

> Standing review pools require Agent Teams (the SendMessage and ListAgents tools); this host does not expose them, so pool commands are unavailable here -- use /synthex:review-code or /synthex:performance-audit for sequential review instead.

Codex, Gemini CLI, OpenCode, and Grok hit this gap. `/synthex:review-code` and `/synthex:performance-audit` still work everywhere through the capability ladder: parallel sub-agents where the host has one, sequential reviewers otherwise. Hermes' Kanban board is noted as possible future pool-backend work, not implemented.

For copyable installation and update instructions, see [Agent compatibility](https://slashsynthex.com/docs/agent-compatibility).

### Upgrading a manual install

Gemini CLI and OpenCode installs from before the `skills/` → `portable-skills/` rename (FR-HM11) reference a directory name that no longer exists in the plugin:

- **Gemini CLI:** uninstall each stale skill from the old `skills/` source (`gemini skills uninstall <id> --scope workspace` for every previously installed id), then reinstall from the new `portable-skills/<id>` path as shown above. `gemini skills install` always copies into Gemini's own managed `.gemini/skills/` location, so nothing besides the source path changes.
- **OpenCode:** re-copy the bundle so `portable-skills/` (not the old `skills/`) lands under your project's `.agents/` (or wherever you installed it), and update `opencode.json`'s `skills.paths` entry to point at the new location as shown above. Without that update OpenCode silently stops seeing any Synthex skills.

### Project Setup

After installing, run the **init** command in your project to scaffold configuration and document directories. In Claude Code use `/init`; in Codex invoke `$init`; in Grok invoke `/synthex:init`:

```bash
/init
# Codex: $init
# Grok: /synthex:init
```

This creates:

| Path | Purpose |
|------|---------|
| `.synthex/config.yaml` | Project configuration (overrides defaults) |
| `.synthex/config.local.yaml` | Your personal overrides for this repo (gitignored) |
| `docs/reqs/` | Product requirements (PRDs) |
| `docs/plans/` | Implementation plans |
| `docs/specs/` | Technical specifications |
| `docs/specs/decisions/` | Architecture Decision Records (ADRs) |
| `docs/specs/rfcs/` | Requests for Comments (RFCs) |
| `docs/runbooks/` | Operational runbooks |
| `docs/retros/` | Retrospective documents |

Running `/init` is optional — all commands work out of the box with sensible defaults. The config file lets you customize behavior per-project (e.g., add reviewers, change coverage thresholds, adjust document paths).

## Agents (15)

### Orchestration Layer

Lead roles that coordinate specialists and drive execution.

| Agent | Role | Type |
|-------|------|------|
| **Tech Lead** | Full-stack orchestrator, primary coding agent | Execution + Orchestration |
| **Lead Frontend Engineer** | Frontend tech lead, delegates to framework specialists | Execution + Delegation |
| **Product Manager** | Requirements gathering, implementation planning, product strategy | Planning + Strategy |

### Specialist Layer

Domain experts invoked by leads or commands for focused work.

| Agent | Role | Type |
|-------|------|------|
| **Architect** | System architecture guidance, ADRs, plan feasibility review | Advisory + Planning |
| **Code Reviewer** | Craftsmanship review, specification compliance, convention adherence | Advisory (PASS/WARN/FAIL) |
| **Security Reviewer** | Security review quality gate (vulnerabilities, secrets, access control) | Advisory (PASS/WARN/FAIL) |
| **Terraform Plan Reviewer** | Infrastructure-as-code review (cost, risk, security) | Advisory (PASS/WARN/FAIL) |
| **Quality Engineer** | Test strategy, coverage analysis, test writing | Execution + Advisory |
| **Design System Agent** | Design tokens, component governance, compliance audits | Execution + Advisory |
| **Performance Engineer** | Full-stack performance analysis (Core Web Vitals, queries, bundles) | Advisory |
| **SRE Agent** | SLOs/SLIs, observability, runbooks, blameless postmortems | Advisory + Execution |
| **Technical Writer** | API docs, user guides, migration guides, changelogs | Execution |

### Research & Analysis Layer

Agents focused on understanding users, measuring outcomes, and driving improvement.

| Agent | Role | Type |
|-------|------|------|
| **UX Researcher** | Research plans, personas, journey maps, Opportunity Solution Trees | Planning + Advisory |
| **Metrics Analyst** | DORA metrics, HEART/AARRR frameworks, OKR tracking | Advisory |
| **Retrospective Facilitator** | Structured retrospectives, improvement item tracking | Planning + Advisory |

## Commands (16)

| Command | Purpose | Agents Orchestrated |
|---------|---------|-------------------|
| `/init` | Initialize project configuration and directories. Delegates the multi-model review sub-step to `/configure-multi-model`. | -- |
| `/configure-multi-model` | Re-runnable wizard for the `multi_model_review` config block. Detects CLIs, runs auth checks, surfaces four options (one of them keeps it off in this project, whatever your personal settings say), shows FR-MR27 data-transmission warning. Idempotent. | -- |
| `/dismiss-upgrade-nudge` | Silence the SessionStart upgrade nudge for this project. No arguments; idempotent. | -- |
| `/loop` | Generic looping primitive — loops a prompt (literal or file) until a completion promise is emitted or `--max-iterations` is reached. See "Native Looping" below. | -- |
| `/list-loops` | Enumerate running and recently-terminal loops in the project. Read-only. | -- |
| `/cancel-loop` | Cancel a loop by id, or `--all` running loops. Idempotent on terminal-status loops. | -- |
| `/next-priority` | Execute next highest-priority tasks. Supports `--allow-skip` to skip blocked tasks and keep agents busy (see "Skipping Blocked Tasks" below), `--auto-decide` for unattended runs (see "Autonomous Decisions" below) `--in-cloud` / `execution_environment: cloud` for Cursor cloud subagents (see "Cloud Execution" below), and `--in-workspace` / `execution_environment: workspace` for Orca or Herdr child workspaces (see "Host Workspaces" below). | Tech Lead |
| `/write-prd` | Author a PRD from supplied (`--from`) and discovered sources. Every requirement carries a provenance tag (`[S]`/`[U]`/`[D]`/`[A]`) and `lint-prd.mjs` blocks unconfirmed assumptions. | Product Manager |
| `/write-implementation-plan` | Transform PRD into implementation plan | PM + Architect + Design System Agent + Tech Lead |
| `/review-code` | Multi-perspective code review | Code Reviewer + Security Reviewer + Performance Engineer (opt.) |
| `/write-adr` | Create Architecture Decision Record | Architect (interactive) |
| `/write-rfc` | Create Request for Comments | Architect + PM + Tech Lead + Security Reviewer |
| `/test-coverage-analysis` | Analyze test gaps, optionally write tests | Quality Engineer |
| `/design-system-audit` | Audit frontend for design system compliance | Design System Agent |
| `/retrospective` | Structured cycle retrospective | Metrics Analyst + Retrospective Facilitator |
| `/reliability-review` | Operational readiness assessment | SRE Agent + Terraform Plan Reviewer (opt.) |
| `/performance-audit` | Full-stack performance analysis | Performance Engineer |

## Re-running configuration wizards

Already initialized? Configuration changes don't require re-running full `/init`:

- `/configure-multi-model` — reconfigure the `multi_model_review` block. If multi-model review is already enabled, the wizard offers Re-run / Reset to disabled / Leave as-is.
- `/dismiss-upgrade-nudge` — permanently silence the SessionStart upgrade nudge for this project. To un-dismiss, delete `.synthex/state.json`.

A `SessionStart` hook prints a one-line nudge once per project when synthex is upgraded across the `0.5.0` threshold (where multi-model review was introduced) and the `multi_model_review` block is absent from the project's config. The nudge fires at most once per threshold crossing and is dismissible.

## Configuration

Synthex uses a **convention over configuration** approach:

- **Without a config file:** All commands and agents use sensible embedded defaults. Everything works out of the box.
- **With a config file:** Projects override specific settings in `.synthex/config.yaml`. Only include what you want to change.
- **Config lives in the repo:** Version-controlled alongside code, so the team shares the same configuration.

### Prompt-file reviewers

A `reviewers` entry can point at a markdown prompt file in your project instead of naming a Synthex agent, so a review prompt you already maintain runs as part of a Synthex review:

```yaml
code_review:
  reviewers:
    - code-reviewer
    - security-reviewer
    - prompt: .github/scripts/pr-guardian/prompt.md
      id: pr-guardian
```

Its findings are deduped, severity-ranked and attributed alongside every other reviewer's rather than landing in a section of their own. Accepted in `code_review.reviewers`, `implementation_plan.reviewers` and `refine_requirements.reviewers`. See [`docs/prompt-file-reviewers.md`](docs/prompt-file-reviewers.md) for frontmatter handling, the read-only rule, and failure modes.

### Where settings can live

Settings resolve across four layers, highest precedence first:

| Layer | Path | Scope |
|-------|------|-------|
| Project-local | `.synthex/config.local.yaml` | Your settings for this one repo. Gitignored by `/synthex:init` — never committed. |
| Project (shared) | `.synthex/config.yaml` | The team's settings for this repo. Committed. |
| User | `~/.config/synthex/config.yaml` | Your settings for every repo. Honors `$XDG_CONFIG_HOME`. |
| Plugin defaults | `config/defaults.yaml` | Shipped with Synthex. |

Project settings beat user settings, matching [Claude Code's settings precedence](https://docs.claude.com/en/docs/claude-code/settings#settings-precedence) — a repo can pin behavior for everyone who works in it. Only include the keys you want to change at each layer; the rest fall through.

Two narrow key classes break that order:

- **User-owned — `multi_model_review.per_reviewer.*`.** Which external models are installed on a machine and what they are called is a fact about the machine, not the repo, so the user layer is consulted first. A repo asking for `qwen2.5-coder:32b` cannot override the model you actually pulled.
- **Restrictive-wins — `multi_model_review.enabled`, any `multi_model_review.*.enabled`, and `standing_pools.default_multi_model`.** Off in any hand-written layer disables it, the way Claude Code unions permission deny rules rather than replacing them. A repo cannot switch on sending your code to an external CLI when you have switched it off. (Plugin defaults do not vote here, so the shipped `false` is still just a default.) `false`, `no` and `off` all mean off, in any case, and so does anything Synthex cannot read, such as a broken value or a file it cannot open. In a git worktree, the main checkout's `.synthex/config.local.yaml` counts too.

Setting this in your user config disables external review everywhere, whatever a repo asks for. Only `--multi-model`, typed for one run or to start a pool, goes past it:

```yaml
# ~/.config/synthex/config.yaml
multi_model_review:
  enabled: false
```

See [`config/defaults.yaml`](config/defaults.yaml) for the full reference. Key settings:

| Setting | Default | Description |
|---------|---------|-------------|
| `review_loops.max_cycles` | 2 | Global max review loop iterations for all commands |
| `review_loops.min_severity_to_address` | high | Global minimum severity that must be resolved |
| `implementation_plan.reviewers` | architect, design-system-agent, tech-lead | Sub-agents that review draft implementation plans |
| `implementation_plan.concurrent_tasks` | 3 | Max parallelizable tasks per milestone in the plan |
| `implementation_plan.review_loops.max_cycles` | 3 | Per-command override (higher for high-stakes plans) |
| `code_review.reviewers` | code-reviewer, security-reviewer | Reviewers for `/review-code`. An entry may be `- prompt: <path>` instead of an agent name — see [Prompt-file reviewers](#prompt-file-reviewers). |
| `code_review.max_diff_lines` | 300 | Warn when diff exceeds this size |
| `code_review.spec_paths` | `[docs/specs]` | Specifications for compliance checking |
| `quality.coverage_thresholds` | line: 80, branch: 70, function: 80 | Coverage thresholds |
| `quality.test_runner` | vitest | Test runner for coverage reports |
| `architecture.decisions_path` | `docs/specs/decisions` | ADR storage |
| `architecture.rfcs_path` | `docs/specs/rfcs` | RFC storage |
| `design_system.spec_path` | `docs/specs/design-system.md` | Design system spec |
| `design_system.scan_paths` | `[src/]` | Paths to audit for compliance |
| `reliability.slo_document` | `docs/specs/slos.md` | SLO/SLI definitions |
| `reliability.runbooks_path` | `docs/runbooks` | Operational runbooks |
| `retrospective.format` | start-stop-continue | Retrospective format |
| `retrospective.max_improvement_items` | 3 | Max items per cycle |
| `next_priority.concurrent_tasks` | 3 | Max parallel tasks for `/next-priority` |
| `next_priority.execution_environment` | `local` | `local` worktrees, `cloud` Cursor Task subagents, or `workspace` Orca/Herdr child workspaces (`--in-cloud` / `--in-workspace` / `--local` override) |
| `documents.requirements` | `docs/reqs/main.md` | Default PRD path |
| `documents.implementation_plan` | `docs/plans/main.md` | Default plan path |
| `documents.specs` | `docs/specs` | Specs directory |

## Native Looping

Synthex 0.8+ ships a **native looping primitive** that iterates a command until a completion promise is emitted or a max-iteration cap is reached — no external plugin required. By default each iteration runs in the same agent thread (shared context, auto-compaction handles the context window); pass `--loop-isolated` to spawn a fresh sub-agent per iteration. Loop state lives in `<project>/.synthex/loops/<loop-id>.json` so two Claude Code sessions on the same project can run independent loops, and a loop can be resumed across sessions via `/synthex:loop --resume <loop-id>` or `--resume-last`.

```bash
# Loop a built-in command until the plan is fully delivered
/synthex:next-priority --loop --completion-promise "ALLDONE" --max-iterations 30

# Loop an arbitrary prompt (file or inline)
/synthex:loop --prompt-file my-task.md --completion-promise "DONE"

# Resume a crashed loop from where it left off
/synthex:loop --resume-last

# Enumerate or cancel running loops
/synthex:list-loops
/synthex:cancel-loop my-loop-name
```

`--loop` is supported on `next-priority`, `write-implementation-plan`, `refine-requirements`, and `review-code`. The flag is opt-in — when absent, every command behaves identically to today. See [`plugins/synthex/docs/native-looping.md`](./docs/native-looping.md) for the full framework spec, state-file schema, and emission-point details per command.

## Cloud Execution (`--in-cloud`)

On Cursor, `/next-priority` can fan out each parallel Tech Lead as a **cloud subagent** under the parent session (`Task` with `environment: "cloud"`, `run_in_background: true`). Each worker gets its own VM and branch; the parent merges by fetching that branch after validation. Set a project default with `next_priority.execution_environment: cloud` in `.synthex/config.yaml`, or pass `--in-cloud` / `--local` per call (flag wins; `--local` wins if both are set).

Parallel plan-task workers run in the **background**; advisory reviewers stay **foreground**. Cloud workers never use standing-pool filesystem inboxes — completion is via Task result / resume and git. Non-Cursor hosts print a one-line notice and fall back to local worktrees (Claude cloud parent orchestration is deferred). Uncommitted local edits are invisible to cloud clones; commit and push (or use `--local`) first. See `docs/plans/cursor-cloud-agent-support.md`.

```
/synthex:next-priority --in-cloud --loop
```

## Host Workspaces (`--in-workspace`)

If you run Synthex inside [Orca](https://github.com/stablyai/orca) or [Herdr](https://herdr.dev), `/next-priority --in-workspace` launches each parallel Tech Lead as its own agent session in a **child workspace** (`orca worktree create --parent-worktree current --agent …`, or `herdr worktree create` + `herdr agent start`). The workspace owns the checkout, so Synthex creates nothing under `worktrees.base_path`. You can watch each task in the host's UI and step in when it is blocked. Once a task is validated and merged, Synthex removes its workspace through the host CLI. Opt in per call, or set `next_priority.execution_environment: workspace`. `scripts/lib/detect-workspace-host.sh` does the detection. Conductor is detected but not supported, and any other session prints a one-line notice and falls back to local worktrees. Commit local edits first: child workspaces are fresh checkouts. See `docs/plans/next-priority-host-workspaces.md`.

```
/synthex:next-priority --in-workspace --loop
```

On Claude Code, local runs (the default) use the Agent tool's `isolation: "worktree"` for each Tech Lead whenever `worktrees.base_path` is the default `.claude/worktrees`. Each worker renames its harness branch to the task branch, and Synthex removes the worktree right after merging. A custom `base_path`, or any other host, keeps the manual `git worktree add`.

## Cursor Task agents

Synthex ships generated Cursor subagent wrappers at `plugins/synthex/cursor-agents/` (regenerate with `node plugins/synthex/scripts/generate-codex-skills.mjs`; do not hand-edit). Each file has Cursor-native frontmatter (`name`, `description`, `model: inherit`, `readonly` for advisory roles) and points at the canonical `agents/<slug>.md`.

- **This marketplace repo:** wrappers are also written to `.cursor/agents/` so the Agents Window discovers them automatically.
- **Consumer projects:** copy or symlink the plugin's `cursor-agents/` directory to your project `.cursor/agents/` (or merge selected roles). Cursor also loads `.claude/agents/`; these wrappers are the Cursor-frontmatter path.

Foreground vs background remains a per-call Task argument (`run_in_background`) — wrappers never set `is_background`.

## Skipping Blocked Tasks (`--allow-skip`)

By default `/next-priority` takes the top `concurrent_tasks` ranked tasks, so if all of them are blocked (an unmet dependency, an `[H]` gate not yet approved) nothing runs. With `--allow-skip`, it skips those tasks and keeps walking down the ranked list until it finds `concurrent_tasks` actionable, independent tasks. If the current milestone has none, it may take work from the next milestone in the same phase; phase boundaries are never crossed. Every skip is reported (task and blocker) so blocked high-priority work stays visible. Works with `--loop` (skipped-but-blocked tasks next to actionable ones are not an idle iteration), `--in-cloud` and `--in-workspace`.

```
/synthex:next-priority --allow-skip
/synthex:next-priority --loop --allow-skip --auto-decide
```

## Autonomous Decisions (`--auto-decide`)

`/next-priority` accepts an opt-in `--auto-decide` flag for unattended `--loop` runs. Normally, when the Tech Lead sub-agent reaches a high-impact decision or an ambiguous requirement it already has a recommendation for, it stops and asks via `AskUserQuestion` — which halts an unattended loop. With `--auto-decide` set, the Tech Lead takes its own recommended option instead of asking, and records the decision, the alternatives it considered, and its reasoning in the implementation plan for later human review.

On Claude Code the flag also arms a PreToolUse hook (`scripts/auto-decide-gate.sh`) for that session only. Any `AskUserQuestion` whose questions each have exactly one `(Recommended)` option is answered with that option automatically; the dialog never opens. Every auto-decision is then:

- logged to `.synthex/auto-decide/<session_id>.jsonl`, with the commit before it;
- recorded as an `Auto-Decision: <question> => <choice>` trailer on the commit that implements it, so `git log --grep '^Auto-Decision:'` finds it and `<sha>^` is the code before it;
- listed in a bold **Auto-decisions** section at the top of the PR description.

This is scoped narrowly: `[H]` (human-validated) acceptance criteria are **never** affected. Those always require explicit user approval via `AskUserQuestion` before merge, with or without `--auto-decide` — the flag only removes discretionary escalations that already have a clear recommendation, not formal sign-off gates.

```bash
/synthex:next-priority --loop --completion-promise "ALLDONE" --auto-decide
```

## Standing Review Pools

> **Standing review pools will be removed in the next major version.** Reviews keep working without them: `/synthex:review-code` and `/synthex:performance-audit` start fresh reviewers each time. If you rely on pools, please [open an issue](https://github.com/bluminal/lumenai/issues).

When a standing review pool is running (`/synthex:start-review-team`), `/review-code` and `/performance-audit` automatically route to the pool — no flags required. Routing is **off by default unless `standing_pools.enabled: true`** in `.synthex/config.yaml` (or, for one major version, the legacy `.synthex-plus/config.yaml`; see D6).

For setup and configuration, see the [Standing Pools guide](./docs/standing-pools.md). Coming from Synthex+? See [`docs/migrations/synthex-plus.md`](../../docs/migrations/synthex-plus.md).

## Cost

Synthex never invokes usage-billed features such as `/code-review ultra`, the GitHub Code Review managed service, or Managed Agents — every command runs only on the plan-included or API-key token spend you already pay for.

## License

Apache 2.0 — See [LICENSE](../../LICENSE) for details.
