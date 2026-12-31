# Changelog

All notable changes to LumenAI and its plugins are documented here.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [synthex 2.13.3] - 2026-12-31

### Changed

- (synthex) say a few phrases, not two, differ from the tested wording
- (synthex) plan writing merges findings itself and reads less
- (synthex) record the finished lighter plan-writing test, passes its fixed rule
- (synthex) fix the terms for the second plan-writing run before it starts
- (synthex) record the lighter plan-writing results, undecided at the budget limit
- (synthex) fix the design for the lighter plan-writing test before any paid run

Background: [I Went Looking for Bloated Prompts. I Found a Bug.](https://ajbrown.org/blog/looking-for-bloated-prompts-found-a-bug)

## [synthex 2.13.2] - 2026-12-31

### Fixed

- (synthex) tell models what each --profile does

## [synthex 2.13.1] - 2026-12-31

### Fixed

- (synthex) let a personal "off" stop multi-model review everywhere

## [synthex 2.13.0] - 2026-12-30

### Added

- (synthex) fold new sources into an existing PRD in refine-requirements
- (synthex) add /synthex:write-prd
- (synthex) add provenance tagging to the PRD template
- (synthex) add lint-prd.mjs, a structural and provenance audit for PRDs
- (synthex) add a source-set mode to assemble-bundle.sh

### Fixed

- (synthex) treat an inferred acceptance criterion as an assumption
- (synthex) stop the Product Manager asking older PRDs for provenance tags
- (synthex) keep refine-requirements from opening the amendment doc on an ordinary run
- (synthex) make lint-prd report from any path and skip code blocks
- (synthex) number the provenance sections after the diagrams section

## [synthex 2.12.0] - 2026-12-30

### Added

- (synthex) announce the removal of standing review pools
- (synthex) test the merged result in next-priority

### Fixed

- (synthex) add criteria types to the product manager's plan template
- (synthex) keep plan writing on its own model
- (synthex) run the sandbox step only when an outside tool takes part
- (synthex) offer to remove copied defaults from existing configs
- (synthex) stop init from copying every default into the project
- (synthex) correct the LOW verdict and stop inventing similarity scores
- (synthex) cap turns and skip project instructions in two adapters
- (synthex) correct the Haiku model name for OpenCode

### Changed

- (synthex) correct the cost of the model switch in the repeat comparison
- (synthex) results of the Opus/Sonnet repeat comparison
- (synthex) move critical rules to the top of two more commands
- (synthex) move the agent-launch rules to their own doc
- (synthex) stop the Cursor runner test from flooding the machine
- (synthex) move critical rules to the top of two commands
- (synthex) amend the repeat-comparison design after pair 1
- (synthex) pre-register the Opus/Sonnet repeat comparison

## [synthex 2.11.0] - 2026-12-30

### Added

- (synthex) lint the plan's Target State by Milestone diagram
- (synthex) add current and target-state diagrams to the PRD and plan

### Fixed

- (synthex) tighten the Target State by Milestone diagram checks
- (synthex) lint plans with Windows line endings

### Changed

- (synthex) match PRD headings by name, not number, in PM-B1
- (synthex) pin the system-change diagram convention

## [synthex 2.10.0] - 2026-12-30

### Added

- (synthex) economy profile runs product-manager and architect on Sonnet at high
- (synthex) run product-manager and architect at medium effort, write-adr at high
- (synthex) drop Fable from the premium profile and apply profile effort

### Changed

- (synthex) record the effort decisions and the real-project Opus/Sonnet check
- (synthex) trim the Model Resolution sentence to fit next-priority's byte budget
- (synthex) add tier-sweep cases and runner for Opus and Fable users

## [synthex 2.9.0] - 2026-12-07

### Added

- (synthex) add --allow-skip to /synthex:next-priority

## [synthex 2.8.0] - 2026-11-19

### Added

- (synthex) configure-multi-model detects grok and cursor-agent (multi-model-review Task 70)
- (synthex) cursor-review.sh runner and cursor-review-prompter adapter (multi-model-review Task 69)
- (synthex) grok-review.sh runner, grok-review-prompter adapter and orchestrator runner sentence (multi-model-review Task 68)
- (synthex) harden validate-findings and add grok/cursor permission keys (multi-model-review Task 66, D29, D32)

### Fixed

- (synthex) wizard keeps manual opt-ins on re-run and takes the host id from the host (Task 70 review)
- (synthex) pin the captured Cursor logged-in status and accept its text form (Task 69)
- (synthex) cursor runner re-checks the deny file per spawn, scrubs CURSOR_API_ENDPOINT, stops the process group (Task 69 review)
- (synthex) grok runner exact stopReason check, interrupt envelope and full tool deny list (Task 68 review)
- (synthex) grok runner bounds the auth probe, scrubs the key alias, disables memory (Task 68 review)
- (synthex) validate-findings parses raw text before fences, validates usage, and the claude adapter unwraps .result (Task 66 review)

### Changed

- (plans,reqs) A19 wording; count-independent Codex catalog row
- (plans,reqs) make the OpenCode catalog budget per skill (amends A17)
- (compat) budget OpenCode's skill catalog per skill, not as a fixed total
- (plans) record Task 70 done; Milestone 9.1 complete (Phase 9)
- (reqs) align FR-MR19 and the Grok-host note with the Task 70 wizard fixes
- (reqs) add Grok and Cursor to the multi-model-review PRD (Task 70)
- (synthex) list the grok and cursor review adapters (multi-model-review Task 70)
- (specs) note the Task 69 logged-in status capture on the spike's U13 row
- (plans) record Task 69 done; Task 70 in progress (Phase 9)
- (synthex) give the runner wall-clock tests room under a loaded suite
- (plans) record Task 68 done; resolve Q10; Task 69 in progress (Phase 9)
- (plans) record Cursor spike decisions D37-D43; Task 67 done; align Task 69 (Phase 9)
- (specs) mark the Grok sandbox retry as approved D34 in the spike report
- (specs) record C8 stdin run and Cursor approvals in the Phase 9 spike (multi-model-review Task 67)
- (specs) Cursor half of the Phase 9 CLI spike (multi-model-review Task 67)
- (plans) record Task 67 approvals, Task 66 size met, Task 68 in progress
- (plans) record Grok spike decisions D33-D36; align Task 68 (Phase 9)
- (specs) Grok half of the Phase 9 CLI spike (multi-model-review Task 67)
- (plans) record Task 66 done (Phase 9)
- (plans) Tasks 66-67 in progress; guard against Grok max-turns false negatives (U25, U26, Risk 15)
- (plans) plan Grok and Cursor multi-model review adapters (multi-model-review Phase 9)

## [synthex 2.7.4] - 2026-11-19

### Fixed

- (review) pin severity casing across the reviewer contract

## [synthex 2.7.3] - 2026-11-19

### Changed

- (synthex) align agent prompts with Anthropic's per-model prompting guides

## [synthex 2.7.2] - 2026-11-19

### Changed

- define rules and framework for adding external sources

## [synthex 2.7.1] - 2026-11-11

### Fixed

- (synthex) add Cursor plugin manifests so the Cursor marketplace sees current versions

## [synthex 2.7.0] - 2026-11-05

### Added

- (synthex) run next-priority workers in host workspaces and Claude Code worktree isolation

### Fixed

- (synthex) apply live Orca, Herdr and RTK smoke-test findings to next-priority

## [synthex 2.6.1] - 2026-11-05

### Fixed

- (synthex) skip worktree setup when the host isolates next-priority workers

## [synthex 2.6.0] - 2026-11-03

### Added

- (synthex) generate Cursor Task agent discovery wrappers
- (synthex) keep review fan-out foreground on Cursor Task
- (synthex) add Cursor cloud execution for next-priority

### Fixed

- (synthex) restore the next-priority test suite
- (synthex) finish AGENTS.md merge and size-gated review FG/BG
- (review) keep a borrowed prompt's own report sections out of the report

## [synthex 2.5.5] - 2026-11-01

### Fixed

- (synthex) route product-manager questions through the caller; tune subagent frontmatter

## [synthex 2.5.4] - 2026-11-01

### Changed

- read AGENTS.md in loop-engine-selector config-table check
- move developer instructions from CLAUDE.md to AGENTS.md

## [synthex 2.5.3] - 2026-10-31

### Fixed

- (synthex) replace the nonexistent designer reviewer with real agents
- (multi-model) forward per_reviewer settings to adapters
- (multi-model) make configure-multi-model actually enable review
- (synthex) lint `git commit -F -` messages supplied in the same command

### Changed

- (release) open an issue when the docs-PR agent fails
- (synthex) remove synthex-plus dead code

## [synthex 2.5.2] - 2026-10-30

### Changed

- (synthex) remove stale synthex-plus references

## [synthex 2.5.1] - 2026-10-30

### Changed

- (release) stand down instead of failing when main moves mid-release

## [synthex 2.5.0] - 2026-10-30

### Added

- (synthex) auto-answer recommended questions under next-priority --auto-decide

### Fixed

- (review) name a prompt-file reviewer after its directory

## [synthex 2.4.0] - 2026-10-30

### Added

- (review) allow a repository prompt file as a review-loop reviewer

## [synthex 2.3.0] - 2026-10-29

### Added

- (config) add user-level and project-local config layers

### Fixed

- (synthex) codex adapter makes per-token API-key billing opt-in (allow_api_key_billing)
- (synthex) codex adapter defaults reach codex exec, fail closed on empty output, and auth check works
- (synthex) codex adapter uses commands and flags that exist on Codex CLI

## [synthex 2.2.0] - 2026-10-06

### Added

- (synthex) opt-in Workflow loop engine for every --loop command (Task 59, FR-HM19, D34)
- (synthex) lease pending loop verdict runs with runId (Task 59, FR-HM19)
- (synthex) add read-only loop-engine Workflow for --loop verdicts (Task 59, FR-HM19)

### Fixed

- (synthex) judge-command loop selectors tell the model to run the engine check (Task 59 live run)
- (synthex) loop-engine accepts a namespaced command arg; doc names the bare form (Task 59 live run)

### Changed

- (plans) record Task 59 done; Milestone 8.1 and Phase 8 complete
- (plans) Task 62 forces native_looping.engine to prose too (D34)
- (plans) record D34 (opt-in loop engine for all --loop commands, in-turn idle, cold-path move); amend Task 59 and FR-HM19
- (plans) mark Task 59 in progress

## [synthex 2.1.0] - 2026-10-05

### Added

- (synthex) implement FR-HM17 engine refute pass (Task 58)
- (synthex) implement FR-HM16 review-code workflow engine (Task 57)
- (synthex) fill FR-HM21 ladder level 2 with the FR-HM16 workflow engine gate

### Fixed

- (synthex) prevent workflow/command name collisions (Task 57, root cause)
- (synthex) fix 5 defects in review-code workflow engine from live run (Task 57)
- (synthex) review-code workflow meta is a pure literal at the top of the script (Task 57)

### Changed

- (plans) give Milestone 7.1 a proper Observational Outcomes line (fixes lint-plan zero-findings test)
- (plans) record Task 58 done; Milestone 7.1 and Phase 7 complete
- (plans) record Task 57 done; Task 58 in progress
- (plans) record Task 56 done; Task 57 in progress
- (plans) mark Task 56 in progress

## [synthex 2.0.1] - 2026-09-30

### Changed

- (plans) record Task 55 done; Milestone 6.2 and Phase 6 complete
- remove synthex-plus plugin and retire team-* commands (Task 55)
- (plans) mark Task 55 in progress after v2.0.0 tombstone release

## [synthex 2.0.0 / synthex-plus 2.0.0] - 2026-09-30

### Added

- (synthex) default loop-step.sh begin's --completion-promise (Task 1)
- tombstone synthex-plus; pool capability now ships in synthex
- (synthex-plus) tombstone the plugin (Task 54, FR-HM2)
- (synthex) spawn pool reviewers via agentType, retire D26 re-paste (Task 51, FR-HM22)
- (synthex) real TaskCompleted/TeammateIdle lifecycle hooks (Task 50, FR-HM23)
- (synthex) document the FR-HM21 capability ladder and gate its reviewer fan-out (Task 49)
- (synthex) fold pool assets and repoint config to .synthex/config.yaml (Task 48, FR-HM24)
- (synthex) fold pool-management commands and agents into synthex (Task 47, FR-HM24, D11)

### Fixed

- (tests) move poolCapabilityGaps out of harnesses.mjs so compat containers can load it
- (synthex-plus) print the full migration-guide URL in stubs and the D7 nudge (Task 54)
- (synthex) task-completed-gate.sh can never let a reviewed task through

### Changed

- (plans) sync loop-default-completion-promise plan with PR #20
- (plans) loop default completion promise complete
- (synthex) default --completion-promise to ALLDONE<session_id> (Task 2)
- (plans) queue loop default completion promise (ALLDONE<session_id>)
- (plans) queue loop default completion promise (ALLDONE<session_id>)
- (plans) record Task 54 done; PR 1 (Tasks 47-54) ready
- (plans) record Tasks 51 and 53 done; Task 54 in progress
- (migrations) tombstone ships with the fold; fix fallback timeline and post-upgrade pool stop (Task 53)
- (synthex) migration guide and D7 deprecation nudge for synthex-plus
- (plans) record Task 52 done
- (synthex) surface the FR-HM25 standing-pool gap in the user-facing README
- (synthex) document FR-HM25 standing-pool gap for Codex, Gemini, OpenCode, Grok
- (plans) record Task 50 done; Milestone 6.1 complete; Tasks 51-53 in progress
- (plans) record Task 49 done
- (plans) record Task 48 done; Tasks 49-50 in progress
- (plans) record Task 47 done; Task 48 in progress
- (plans) mark Task 47 in progress

## [synthex 1.6.0 / synthex-plus 1.6.0] - 2026-09-28

### Added

- (synthex) retire commit-message-author for a scripted commit-lint hook (Task 46, FR-HM27)
- (synthex) codex adapter passes canonical-finding schema via --output-schema (Task 43, FR-HM28)
- (synthex) shrink review-prompter adapters via validate-findings delegation (Task 43, FR-HM28)
- (synthex) add validate-findings script and canonical-finding.schema.json (Task 43, FR-HM28)
- (synthex) add write-audit.mjs; retire audit-artifact-writer (Task 42, FR-HM26/FR-HM44)
- (synthex) add assemble-bundle.sh; retire context-bundle-assembler (Task 41, FR-HM26/FR-HM44)
- (synthex) init writes .synthex/facts.md; consumers fall back to detection (Task 40, FR-HM29)
- (synthex) add state-flag.sh generic boolean-flag writer (Task 38, FR-HM26)
- (synthex) add init-scaffold.sh for zero-token init scaffolding (Task 39, FR-HM26)

### Fixed

- (synthex) add no-shell Write-tool fallback to dismiss-upgrade-nudge and star (Task 38)
- (synthex) keep init-scaffold.sh out of the plugin root; restore init prose fallback (Task 39)

### Changed

- (synthex) give init-scaffold's second commit loop a git identity so it passes on CI runners
- (plans) record Task 45 done; Milestone 5.3 and Phase 5 complete
- (synthex) retire plan-linter, port rubric to scripts/lint-plan.mjs (Task 45, FR-HM26)
- (plans) record Task 46 done
- (synthex) make Task 44 inventory assertion an upper bound so later retirements don't break it
- (synthex) commit-lint.sh exits before config-get/node for non-commit shell calls (Task 46)
- (plans) record Task 44 done; Task 45 in progress
- (synthex) retire plan-scribe, PM edits plan in place (Task 44, FR-HM26)
- (plans) record Task 43 done; Milestone 5.2 complete; Tasks 44 and 46 in progress
- (synthex) shrink review-prompter adapters to <=6KB via shared doc (Task 43, FR-HM28)
- (plans) record Tasks 41-42 done; Task 43 first pass merged
- (plans) record Task 40 done; Milestone 5.1 complete; Tasks 41-43 in progress
- (plans) record Tasks 38-39 done; Task 40 in progress
- (plans) mark Tasks 38-39 in progress

## [synthex 1.5.0 / synthex-plus 1.5.0] - 2026-09-27

### Added

- (synthex) add headless host recipes, docs/hosts.md, config/hosts.env (Task 35, FR-HM41, FR-HM18)
- (synthex) add compact SessionStart hook for loop recovery (Task 36, FR-HM20)
- (synthex) add loop-step.sh portable loop-state engine (Task 34, FR-HM18)
- (synthex) add config-get.sh portable dotted-key config reader (Task 33, D26)
- (synthex) add model profiles and resolution paragraph (Task 31, FR-HM15, D29)
- (synthex) re-tier agent model/effort frontmatter (Task 30, FR-HM14 PR-B, D10)
- (synthex) add description and tools frontmatter to all agent definitions (Task 28)

### Changed

- (plans) record Task 37 done; Milestone 4.2 and Phase 4 complete
- (synthex) add Task 37 script-smoke compat suite (FR-HM18, FR-HM40, NFR-HM4)
- (plans) record Task 35 done; Milestone 4.1 complete; Task 37 in progress
- (plans) record Task 36 done
- (plans) record Task 34 done; Tasks 35-36 in progress
- (plans) record Task 33 done
- (plans) record Task 32 done; Tasks 33-34 in progress
- (synthex) add portable-script contract tests for runtime scripts (Task 32, FR-HM40, D19)
- (plans) mark Task 32 in progress
- (plans) record Task 31 done; Milestone 3.2 and Phase 3 complete
- (plans) record Task 30 done with [H] approval; Task 31 in progress
- (plans) record Task 29 done; Milestone 3.1 complete
- (verification) insert verification pass section into agent bodies (Task 29, FR-HM17, D18)
- (plans) record Task 27 done with [H] approval
- (evals) establish eval baseline infrastructure (Task 27, FR-HM34)
- (plans) record Task 28 done with [H] approval
- (verification) implement verification pass infrastructure (Task 29, FR-HM17, D18)

## [synthex 1.4.1 / synthex-plus 1.4.1] - 2026-09-26

### Fixed

- (synthex) fix latent defects in code-reviewer and orchestrator agents (FR-HM44)
- (synthex) correct Gemini adapter read-only invocation and auth ordering
- (synthex) add missing multi-model-review context and timeout config keys

### Changed

- (plans) record Tasks 22-23 done; Milestone 2.3 and Phase 2 complete; amend OpenCode catalog target (A17)
- (compat) add tool-behavior probes to authenticated canary scenarios (Task 23, D22)
- (compat) add skill-catalog budget assertions (FR-HM9, Task 22)
- (plans) record Tasks 20 and 26 done; Milestone 2.4 complete; Tasks 22-23 in progress
- (synthex) generate shared tool-map.md and refactor wrapper tool instructions (FR-HM12, FR-HM45)
- (plans) record Task 25 done; Task 26 in progress
- (plans) record Task 24 done
- (plans) record Task 19 done; Task 20 in progress
- (synthex) shorten wrapper-catalog descriptions per FR-HM9, FR-HM10
- (plans) record Task 18 done; Milestone 2.2 complete
- (synthex) implement Task 18 portability prose validators (FR-HM13, FR-HM42)
- (plans) record Task 16 done; add Layer 2 helper defect as Task 27 prerequisite
- (synthex) remove agent boilerplate per Task 16 (FR-HM6)
- (plans) record Task 17 done; Task 18 in progress
- (synthex) drop emphasis scaffolding per FR-HM8

## [synthex 1.4.0 / synthex-plus 1.4.0] - 2026-09-25

### Added

- (synthex) include docs/ in support bundles with plugin_root fallback
- (synthex) rename generated wrapper tree to portable-skills/ (spike OQ-1)

### Changed

- (plans) record Task 21 done with [H] approvals; resolve Q7
- complete portable-skills/ rename per Task 21
- (plans) record Task 14 done; Milestone 2.1 complete
- (synthex) extract performance-audit and write-implementation-plan cold paths per FR-HM5
- (plans) record Task 13 done; Task 14 in progress
- (synthex) extract review-code cold paths to standalone docs per FR-HM5
- (plans) record Task 12 done with [H] approval; Task 13 in progress
- (plans) record Task 15 done with [H] approval
- replace @CLAUDE.md references with host-aware instruction-file wording
- (plans) record Tasks 9-11 Claude capability spikes; Milestone 1.3 and Phase 1 complete
- (plans) record Task 8 Hermes spike; Milestone 1.2 complete
- (plans) record spike results for Tasks 5-7 (OQ-1, OQ-2, OQ-3/4) with [H] approval

## [synthex 1.3.1 / synthex-plus 1.3.1] - 2026-09-24

### Changed

- (plans) record Task 4 done; Milestone 1.1 complete
- (plans) record Tasks 1-3 done with test linkage; Task 4 in progress
- add Layer 1 tests for H1 detection, frontmatter parsing, and host-matrix scaffold
- add Layer 1 schema validators for tool-presence gates and usage-billing
- introduce inventory constants for command/agent/wrapper counts
- read agent model and effort from markdown frontmatter
- (plans) add harness-modernization implementation plan
- (reqs) add harness-modernization PRD with cross-harness impact analysis

## [synthex 1.3.0 / synthex-plus 1.3.0] - 2026-09-23

### Added

- (synthex) wait in-turn during idle loop iterations to avoid Stop-hook noise

## [synthex 1.2.0 / synthex-plus 1.2.0] - 2026-09-21

### Added

- (synthex) install Synthex as a Grok plugin

## [synthex 1.1.0 / synthex-plus 1.1.0] - 2026-09-21

### Added

- (next-priority) add --auto-decide flag for unattended loop runs

## [synthex 1.0.0 / synthex-plus 1.0.0] - 2026-09-20

### Added

- (synthex) support shared Agent Skills harnesses

### Fixed

- (release) preserve staged manifest readability

### Changed

- allow CI filesystem jitter in loop timing check

## [synthex 0.9.10 / synthex-plus 0.5.10] - 2026-06-08

### Fixed

- (synthex) stamp real session id on loop state so the Stop hook drives it

## [synthex 0.9.9 / synthex-plus 0.5.9] - 2026-05-28

### Changed

- (release) raise docs-PR agent --max-turns to 60 and surface failures

## [synthex 0.9.8 / synthex-plus 0.5.8] - 2026-05-28

### Fixed

- (synthex) drive --loop via a progress-aware Stop hook (ADR-003)

### Changed

- ignore .synthex/ and .synthex-plus/ per-developer state dirs
- add PRD for multi-model review on Synthex+ teams + standing pools
- (synthex) remove Ralph Loop integration in favor of native looping

## [synthex 0.9.7 / synthex-plus 0.5.7] - 2026-05-21

### Fixed

- (synthex) register all role + utility agents in plugin.json

## [synthex 0.9.6 / synthex-plus 0.5.6] - 2026-05-19

### Fixed

- (synthex) prevent silent --loop drop-out after one iteration

## [synthex 0.9.5 / synthex-plus 0.5.5] - 2026-05-19

### Fixed

- (release) use valid GitHub-recognized bot email in docs PR commits

## [synthex 0.9.4 / synthex-plus 0.5.4] - 2026-05-17

### Fixed

- (release) replace claude-code-action with direct CLI invocation

## [synthex 0.9.3 / synthex-plus 0.5.3] - 2026-05-17

### Changed

- end-to-end smoke test of cross-repo docs PR agent

## [synthex 0.9.2 / synthex-plus 0.5.2] - 2026-05-17

### Changed

- (release) propose slashsynthex docs PR via Claude agent on release

## [synthex 0.9.1 / synthex-plus 0.5.1] - 2026-05-17

### Changed

- bump GitHub Actions to Node 24 runtime

## [synthex 0.9.0 / synthex-plus 0.5.0] - 2026-05-17

### Added

- (init) write .worktreeinclude template alongside .gitignore
- (onboarding) add /star command and upgrade-time star nudge

### Fixed

- (hooks) resolve SessionStart hook script paths via CLAUDE_PLUGIN_ROOT

### Changed

- (plans) defer worktree built-in-primitive migration

## [synthex 0.8.1 / synthex-plus 0.4.1] - 2026-05-14

### Changed

- archive native-looping plan (shipped in 0.8.0 / 0.4.0)

## [synthex 0.8.0 / synthex-plus 0.4.0] - 2026-05-14

### Added

- (loop) Phase 5 — wire --loop flag into all four synthex-plus team commands
- (loop) Phase 4 — wire --loop flag into iteration-friendly commands
- (loop) Phase 3 — loop-management surface (/list-loops, /cancel-loop, archive spec)
- (loop) Phase 2 — generic /synthex:loop command and gitignore plumbing
- (loop) Phase 1 — implementation plan, iteration-framework spec, and test substrate

### Changed

- (loop) Phase 7 Milestone 7.1 — native looping user-facing documentation
- (loop) Phase 6 Milestone 6.2 — Layer 2 fixtures + promptfoo assertions
- (loop) Phase 6 Milestone 6.1 — Layer 1 schema validators for native looping

## [synthex 0.7.1 / synthex-plus 0.3.2] - 2026-05-08

### Changed

- (claude-md) describe the new automated release workflow
- add release workflow that auto-publishes on merge to main

## [synthex 0.7.0 / synthex-plus 0.3.1] - 2026-05-07

Adds a new Haiku-backed utility agent, `commit-message-author`, that authors a single commit message from a staged or supplied change set. Detects the project's existing commit convention from `git log` history (Conventional Commits, issue-key-prefixed, gitmoji, plain imperative, hybrid) and conforms to it, defaulting to [Conventional Commits 1.0.0](https://www.conventionalcommits.org/en/v1.0.0/#specification) when no clear pattern exists. Bodies are authored as release-note-quality prose — *what* changed and *why*, not a diff narration. Issue keys (Jira, GitHub, Linear) are included only when unambiguously known: caller-supplied, present in the branch name, or already referenced in directly-related context — never fabricated. Read-only on git: returns the message as text for the caller to commit, and never runs `git commit`/`git push`/`git add` itself.

The agent is wired into the orchestrators that produce commits today (`tech-lead`, `lead-frontend-engineer`, and the `/synthex:next-priority` command), so expensive Sonnet/Opus agents stop spending output tokens on commit-message prose.

The synthex-plus version bump is patch-only — no functional changes — to keep the marketplace top-level and upgrade-detection coherent across both plugins.

### Added

- **`commit-message-author` agent** (`plugins/synthex/agents/commit-message-author.md`) — Haiku-backed utility agent. In-built expert on Conventional Commits 1.0.0 (full type catalogue: `feat`, `fix`, `perf`, `refactor`, `docs`, `test`, `build`, `ci`, `chore`, `style`, `revert`; subject `!` + `BREAKING CHANGE:` footer rules; git trailer footer format). Process: inspects the change set, samples up to 50 recent commits to detect convention, picks type/scope from the diff, conservatively detects issue keys (caller-supplied or branch-name match only), detects breaking changes, composes subject + release-note body + footers, validates mechanically, and emits a commit message + author report. Registered in `plugins/synthex/.claude-plugin/plugin.json` and documented under the Utility Layer in `CLAUDE.md`.

### Changed

- `plugins/synthex/agents/tech-lead.md` Git Workflow section: when the caller asks for a commit, Tech Lead delegates the message itself to `commit-message-author` (passing through caller-supplied issue keys / convention / breaking-change context verbatim), then runs `git commit -F -` with the returned message.
- `plugins/synthex/agents/lead-frontend-engineer.md` gains a parallel Git Workflow section (previously absent) with the same delegation pattern, since LFE is the other primary committer.
- `plugins/synthex/commands/next-priority.md` Step 5 commit instruction now explicitly tells Tech Lead instances to author messages via `commit-message-author` rather than inline. Issue keys are only passed when known with certainty.
- `docs/agent-interactions.md`: topology diagram gains a Utility Layer card for the new agent; "Who Invokes Whom" matrix adds Tech Lead → and Lead FE → rows; `next-priority` flow diagram surfaces the per-commit delegation; Agent Type Classification "Utility (Haiku-backed)" row updated; agent count bumped 18 → 19.
- `docs/research-sources.md` adds a "Conventional Commits 1.0.0" entry under Architecture & Technical Design, naming the spec the agent treats as built-in expertise and the detect-then-conform rule that lets project history override the default.

### Fixed

- `tests/package-lock.json` regenerated to fix `npm ci` lockfile drift that was breaking the Layer 1 Schema Validation CI job. A transitive `gcp-metadata@^5.2.0` peer requirement (pulled in via promptfoo → mongodb → `@aws-sdk/credential-providers`) was unresolved in the prior lockfile (last regenerated ~2 months ago in `4284d73`). No package.json changes; no agent or schema changes. All 3875 schema tests still pass.

### Migration notes

Existing users see one upgrade nudge per plugin per project on next session start after upgrading (synthex `0.6.0 → 0.7.0` and synthex-plus `0.3.0 → 0.3.1` both cross a feature-introducing threshold per the SessionStart hook policy).

There is no required configuration change. Tech Lead and Lead FE will automatically delegate commit-message authoring to the new agent on their next commit; users who don't want this delegation can override by passing an explicit message in the caller prompt (the existing "Git workflow is OWNED BY THE CALLER" rule still applies).

## [synthex 0.6.0 / synthex-plus 0.3.0] - 2026-05-04

Closes the upgrade-onboarding implementation plan. Two onboarding gaps closed: (1) the multi-model review wizard is now reachable for *existing* users on upgrade, not just fresh installs; (2) plugins now nudge users at most once per project when they upgrade across a feature-introducing version threshold. Both plugins ship together; the marketplace top-level version bumps to drive upgrade detection.

### Added

**Standalone configuration wizards (FR-UO1–FR-UO6):**
- `/synthex:configure-multi-model` — re-runnable wizard for the `multi_model_review` config block. Detects installed CLIs, runs auth checks, surfaces three options (Enable with detected CLIs / Enable later / Skip), shows the FR-MR27 data-transmission warning before any write. Step 0 idempotency: if the block is already enabled, surfaces Re-run / Reset to disabled / Leave as-is. "Reset to disabled" sets `enabled: false` (D-UO5) — does NOT delete the block.
- `/synthex-plus:configure-teams` — focused first-run wizard for the `standing_pools` config block (D-UO10 — does not duplicate `/team-init` scope). Surfaces enable/skip plus follow-up `routing_mode` and `matching_mode` questions on Enable. Never spawns a pool (FR-MMT27 #3) — pool spawning remains a deliberate user action via `/start-review-team`.

**SessionStart upgrade-nudge hooks (FR-UO7–FR-UO21):**
- `plugins/synthex/hooks/hooks.json` (new) and `plugins/synthex-plus/hooks/hooks.json` (extended; existing TaskCompleted + TeammateIdle preserved byte-identical) declare a `SessionStart` event pointing at `./scripts/upgrade-nudge.sh`.
- `plugins/synthex/scripts/upgrade-nudge.sh` and `plugins/synthex-plus/scripts/upgrade-nudge.sh` — POSIX-sh hook scripts (D-UO11). Threshold crossing (synthex `< 0.5.0 → ≥ 0.5.0`; synthex-plus `< 0.2.0 → ≥ 0.2.0`) + relevant config block absent + not dismissed → print one-line nudge per FR-UO15. Always update `last_seen_version` to ensure the nudge fires at most once per threshold crossing. Steady-state target ≤ 50 ms (NFR-UO1; measured ~13 ms on macOS); cold path ≤ 200 ms (NFR-UO2).
- Six exit paths covered: steady-state, fresh-install, re-init, upgrade+nudge, upgrade+config-present (suppresses), upgrade+dismissed (suppresses). All paths exit 0; never blocks the session (FR-UO21). Error paths (missing `plugin.json`, malformed state, read-only filesystem) exit 0 silently.
- Hook script uses `sort -V` for version comparison (D-UO12), grep-only YAML detection (D-UO6 — no jq/yq dependency), atomic state writes (tmp-file + rename), and per-project state at `.synthex/state.json` / `.synthex-plus/state.json` (D-UO1).

**Dismiss commands (FR-UO16):**
- `/synthex:dismiss-upgrade-nudge` and `/synthex-plus:dismiss-upgrade-nudge` — Haiku-backed, no-args, idempotent. Set `dismissed: true` in the corresponding state file, preserving `last_seen_version`. To un-dismiss, delete the state file.

**Tests (Phase 5):**
- 77 new Layer 1 schema-validation tests across 4 files: `configure-multi-model.test.ts`, `configure-teams.test.ts`, `dismiss-upgrade-nudge.test.ts` (parameterized over both plugins), `upgrade-nudge-hook.test.ts` (parameterized over both `hooks.json` files + script artifacts).
- 22 new Layer 2 behavioral tests in `upgrade-nudge-hook-behavioral.test.ts` (parameterized over both hooks). Six FR-UO9–FR-UO12 paths × 2 plugins, plus edge cases (downgrade, malformed state, no plugin dir) and timing budgets (NFR-UO1 / NFR-UO2).
- 6 new Layer 2 promptfoo entries (`UO-B1..UO-B6`) covering both wizards and re-entry idempotency. Manual-trigger; cache populated on first `npx promptfoo eval --filter-pattern "UO-B"`.
- `tests/__snapshots__/upgrade-onboarding/init-pre-refactor/` — pre-Phase-1 `init.md` snapshot from commit `5505e48` for retrospective verification of the byte-identical observable-behavior promise (Task 22).
- `tests/helpers/claude-provider.js` extended to resolve `plugins/synthex/commands/` (the existing provider only searched `agents/` and `synthex-plus/commands/`).

### Changed

- `plugins/synthex/commands/init.md` Step 4 reduced to a one-paragraph stub delegating to `/synthex:configure-multi-model` (Q-UO4 resolution: inline reference). Step 5 (.gitignore) extended to also ignore `.synthex/state.json` per FR-UO24 / D-UO2.
- `plugins/synthex-plus/commands/team-init.md` Step 6 (.gitignore) extended to explicitly ignore `.synthex-plus/state.json` per FR-UO24 (redundant under the existing wholesale `.synthex-plus/` ignore but documents intent and survives any future narrowing). Step 7 (Standing Review Pools) gains a one-line cross-reference to `/synthex-plus:configure-teams` for re-runners.
- `tests/schemas/init-multimodel-md.test.ts` retargeted at `configure-multi-model.md` after Phase 1 extracted the wizard content; 4 structural-ordering tests retain their target on `init.md` via a separate path constant.

### Deferred

- Task 30 (Layer 3 LLM-as-judge eval that the nudge text "reads as a nudge, not a warning") — deferred per Q-UO5. Skip in v1; revisit if user feedback requests.

### Migration notes

Existing users on synthex 0.5.x / synthex-plus 0.2.x see one nudge per plugin per project on next session start after upgrading. State files write silently on first session of 0.6.0 / 0.3.0. Users on synthex 0.4.x who skipped 0.5.x entirely still cross the threshold (`< 0.5.0 → 0.6.0` satisfies FR-UO13). Downgrades silently update `last_seen_version` without nudging (D-UO7).

The `multi_model_review` and `standing_pools` config blocks remain optional — running the wizards is an opt-in surface. Existing config files are unaffected by this release; `enabled: false` continues to count as "present" (D-UO5) so explicit opt-outs are respected and the nudge does not re-fire.

## [synthex 0.5.4 / synthex-plus 0.2.3] - 2026-04-30

Closes the multi-model-teams (MMT) implementation plan. Phase 10 (Layer 3 semantic eval) shipped, plan archived. No user-visible behavior changes — this release is test infrastructure plus repository hygiene. Both plugins bump because the marketplace top-level version drives upgrade detection and the test-baseline document is shared across both plugins' CI gates.

### Added

**Phase 10 — Layer 3 semantic eval for multi-model `/team-review`** (Tasks 76–78):
- `tests/promptfoo/multi-model-teams/team-review-consolidation-judge.yaml` — 5 LLM-as-judge scenarios (S-MMT-01..05) covering native+external cross-source dedup, cross-domain enrichment from native team, Lead suppression, FAIL re-review cycle, and roster-validation pre-spawn abort. Tagged `manual-trigger-only`; excluded from per-PR Layer 1+2 default suite. Source corpus at `tests/promptfoo/multi-model-teams/corpus/01..05-*.json`.
- `tests/promptfoo/multi-model-teams/wall-clock-parallelism.yaml` — single-test live eval (S-MMT-RT-01) asserting wall-clock ≤ 1.2 × max(slowest_native, slowest_external) + orchestrator_overhead per NFR-MMT5 (deferred from Phase 2 per D24). Tagged `manual-trigger-only` + `live` + `requires-clis` + `requires-teams-flag`.
- `docs/specs/multi-model-teams/test-baseline.md` — quality baseline doc establishing expected pass rates (5/5 PASS for consolidation judge with `claude-3-5-sonnet` at temperature 0.0; 1.05× ideal / 1.15× soft / 1.20× hard floors for wall-clock parallelism), regression gating policy (Layer 3 not in per-PR default gate; PR-level gating triggered by file-touch policy), and operating procedures.

### Fixed

- `tests/schemas/init-multimodel-md.test.ts` was reading from `init.md` after Phase 1 of upgrade-onboarding extracted the wizard into `configure-multi-model.md`. Test now reads from the wizard file (with anchors renumbered 4a→1a, 4b→1b, etc.); 4 structural-ordering tests retained against `init.md` via a separate path constant. All 36 tests in the file pass.

### Removed

- `docs/plans/multi-model-teams.md` — implementation plan archived after 100% completion (97 tasks across 11 phases). Work lives in the codebase, tests, and prior CHANGELOG entries.
- `tests/schemas/release-v050.test.ts`, `release-v051.test.ts`, `release-task92.test.ts` — historical-gravestone tests pinned to specific past versions (0.5.0/0.1.2, 0.5.1/0.2.0, 0.5.2/0.2.1). They fired their regression-guard role at their respective releases. The "modulo stale assertions" convention is hereby retired — going forward, release-snapshot tests should be removed in the same release that supersedes them.

### Test counts

This release ships 0 new Layer 1 tests (all Phase 10 work is Layer 3 manual-trigger). Net test count: 3852 → 3808 (44 stale tests removed). All 3808 tests pass; 23 manual-trigger tests skipped from default suite by tag.

## [synthex 0.5.3 / synthex-plus 0.2.2] - 2026-04-29

Hotfix — `init` and `team-init` could trigger Claude Code's sensitive-file permission dialog when seeding the project config, because the agent implemented "read defaults / write to config_path" as a single `cp` invocation. The permission engine flags both source and destination of `cp` as files-being-touched, surfacing a misleading "edit defaults.yaml" prompt to the user. Worse, an argument-order bug could overwrite the plugin's defaults template.

### Fixed

- `plugins/synthex/commands/init.md` Step 2: explicit instruction to use the **Read** tool to load `defaults.yaml` and the **Write** tool to create `.synthex/config.yaml`. New "Implementation rules — strict" section forbids `cp`, `cat >`, `sed -i`, `tee`, or any shell command that takes the defaults path as an argument. States `defaults.yaml` is read-only and never a destination.
- `plugins/synthex-plus/commands/team-init.md` Step 5: same fix, parameterized for `.synthex-plus/config.yaml`.

### Migration

No user-visible behavior change. Existing `.synthex/config.yaml` and `.synthex-plus/config.yaml` files are unaffected. Re-running `/synthex:init` or `/synthex-plus:team-init` no longer surfaces the misleading permission prompt.

## [synthex 0.5.2 / synthex-plus 0.2.1] - 2026-04-29

Phase 11.2 — ADR-003 hardening from team-review findings. Sourced from the 2026-04-29 multi-model `/synthex-plus:team-review --multi-model` of Phase 11.1 (commit range `46c4597..c26feb9`). Code-reviewer returned PASS; security-reviewer returned WARN with 4 MEDIUM + 4 threat-model gaps; performance-engineer returned WARN with 2 MEDIUM + 3 LOW. No CRITICAL/HIGH — Phase 11.1 (synthex 0.5.1 / synthex-plus 0.2.0) ships unchanged in production behavior; this release tightens the documentation contract, observability, and config-validation defenses around ADR-003. Both plugins are touched, so both versions bump.

### Added

**Codex adapter (`plugins/synthex/agents/codex-review-prompter.md`)** — Pattern 3 hardening:
- Probe-caching contract documented in Step 4: `codex app-server --help` result is cached for the lifetime of the adapter invocation (and across invocations within the same Claude session); eliminates ~50–150ms per redundant probe and prevents standing-pool fan-outs from accumulating N probes.
- New `### Performance characteristics` subsection in requestApproval Proxying quantifying O(N) round-trips × ~500ms–2s vs Pattern 1's O(1); recommends Pattern 1 for latency-sensitive contexts (CI, dev iteration).
- JSON-RPC `id` correlation rule made explicit: "the adapter MUST verify `response.id == pending_request.id` before writing the response to Codex's stdin"; on mismatch, log WARN and drop. Prevents TOCTOU-style approval-confusion (CWE-345) when multiple `requestApproval` messages queue on stdout.
- New Layer 2 fixture `tests/fixtures/multi-model-review/adapters/codex/app-server-id-mismatch/` covers the drop-mismatched-then-write-correlated path.

**Gemini adapter (`plugins/synthex/agents/gemini-review-prompter.md`)** — Pattern 1 hardening:
- New Step 4a probes `gemini --help` to detect which read-only flag the installed CLI version supports (prefer `--readonly`, fall back to `--no-tools`); aborts with `cli_failed` and remediation message if neither is advertised.
- New Step 4c documents best-effort `sandbox_violation` detection on observed write-tool evidence in adapter output.

**All 6 adapter agents (codex/claude/gemini/bedrock/llm/ollama)** — defense-in-depth:
- New "Safe-name assertion" paragraph between Step 1 and Step 2 documents that the binary name (`codex`, `claude`, `gemini`, `aws`, `llm`, `ollama` respectively) is HARDCODED in the `which` invocation and is NOT derived from any config key. Prevents path-traversal / shell-metacharacter injection via adversarial project config (CWE-20).

**Three commands (`/synthex-plus:start-review-team`, `/synthex:review-code`, `/synthex:performance-audit`)** — sandbox-yolo confirmation hardening:
- Verbatim non-TTY guard sentence inserted in each command's sandbox-yolo confirmation step: when stdin is not a TTY (CI, scripted invocation, stdin redirected from `/dev/null`), treat as default-N and abort cleanly without prompting. Prevents unbounded CI hangs on the unanswerable prompt; locked byte-identical across all three commands per D25/NFR-MMT7.

**Pattern 2 (sandbox-yolo) trust boundary** — new shipped default + Step 0 enforcement:
- `multi_model_review.sandbox_profile_path` config key (default `plugins/synthex/config/sandbox.sb`) and `sandbox_bwrap_flags` config key (default `--ro-bind / / --bind /tmp /tmp --proc /proc --dev /dev`) added to `plugins/synthex/config/defaults.yaml`.
- New file `plugins/synthex/config/sandbox.sb` ships a deny-by-default macOS `sandbox-exec` profile: denies all network egress, denies file-writes outside `/tmp`, denies reads of `~/.ssh` / `~/.aws` / `~/.config` / id_rsa-style paths even within CWD; uses `CWD_PATH` and `HOME_PATH` parameters via `sandbox-exec -D`.
- New Step 0 profile-existence check in codex and gemini Pattern 2 sections: macOS `test -r <sandbox_profile_path>`; Linux `which bwrap`. On failure returns `cli_failed` with a remediation message. Pattern 2 invocation lines updated to pass `-D CWD_PATH=$PWD -D HOME_PATH=$HOME -f <sandbox_profile_path>`.

**Layer 1 schema validators** — new `external_permission_mode` allow-list enforcement:
- New test `tests/schemas/external-permission-mode-key-validation.test.ts` enforces every key in `external_permission_mode` is in the safe set `{default, codex, claude, gemini, bedrock, llm, ollama}`; rejects path-traversal-style and shell-metacharacter-style keys.
- defaults.yaml inline comment block on `external_permission_mode` documents the allow-list explicitly, states unknown keys are silently ignored and never propagated to shell, cross-references the Layer 1 validator test by file name.

**Test-suite cleanup**:
- New shared helper `tests/helpers/load-defaults.ts` provides `loadDefaultsYaml()` / `loadDefaultsYamlText()` / `getDefaultsYamlPath()` as a module-level singleton with `yaml`→`js-yaml` dynamic-import fallback. Refactored `mmt-defaults-yaml-task79.test.ts`, `mmt-defaults-yaml-task82.test.ts`, and `permission-model-fixtures.test.ts` to use it. Eliminates ~10ms/run from redundant YAML parses + the copy-paste fallback boilerplate.

### Documentation

- `docs/plans/multi-model-teams.md`: D27 row updated with cross-reference to new "ADR-003 Known Limitations" subsection. New `### ADR-003 Known Limitations (out of scope for v1)` subsection enumerates four threat-model gaps acknowledged but explicitly out of scope for v1, each with a "Mitigation deferred: post-v1" proposal: (1) supply-chain — no `codex`/`gemini`/`claude` binary integrity check; (2) file-read scope — Pattern 1 agentic adapters can read `.env`/`~/.aws/credentials`/SSH keys; (3) CI bypass of sandbox-yolo confirmation by scripted `y\n`; (4) no rate limiting on external API invocations. Closing note clarifies none represents a default-unsafe configuration.

### Test counts

Phase 11.2 ships ~163 new Layer 1 tests across 7 new test files, covering all `[T]` criteria for Tasks 85, 86, 87, 88, 89, 90, 91. All pass with no regressions across the existing ~3,500-test suite (modulo the pre-existing `release-v050.test.ts` stale-version assertions, which are unaffected).

## [synthex-plus 0.2.0] - 2026-04-26

### Added

**Feature A — Multi-model `/team-review`**
- `/synthex-plus:team-review` now accepts `--multi-model` flag (FR-MMT3/FR-MMT19). When enabled, the `multi-model-review-orchestrator` runs alongside the native team, external LLM adapters review in parallel, and findings from all sources are consolidated into a single unified report.
- Resolution chain for `multi_model` flag: command parameter → `multi_model_review.per_command.team_review.enabled` → `multi_model_review.enabled` → `false` (off by default).
- Lead suppression (FR-MMT4): team Lead publishes the orchestrator's consolidated report verbatim instead of producing a competing one.
- Native reviewers emit structured JSON findings alongside their markdown reports when multi-model mode is active (FR-MMT20).
- Multi-model FAIL re-review cycles re-run the orchestrator at each cycle (~2–3× per-cycle token cost vs native-only).
- Roster validation: aborts before team spawn if any reviewer is outside the v1-supported set (`code-reviewer`, `security-reviewer`, `design-system-agent`, `performance-engineer`).

**Feature B — Standing Review Pools**
- Three new commands: `/synthex-plus:start-review-team`, `/synthex-plus:stop-review-team`, `/synthex-plus:list-teams`.
- Pool state stored at `~/.claude/teams/standing/<name>/config.json`; discovery index at `~/.claude/teams/standing/index.json`.
- `/synthex:review-code` and `/synthex:performance-audit` automatically route to running pools when `standing_pools.enabled: true` (off by default).
- Pool lifecycle: `idle ↔ active → draining → stopping`. Graceful drain on shutdown signal; in-flight tasks complete first.
- Multi-model pools: start with `--multi-model` to run the orchestrator alongside pool reviewers.
- Stale-pool detection via `host_pid` check (FR-MMT22); stale pools cleaned up automatically on discovery.
- Identity drift mitigation (FR-MMT5b): pool reviewers unconditionally re-read their agent file before each task claim.

**Audit Artifact Extensions**
- Multi-model `/team-review` audit artifacts include `team_metadata` block (team name, reviewers, multi_model flag).
- Pool-routing commands include `pool_routing` block (pool name, routing mode, routing decision).
- Per-finding attribution telemetry (FR-MMT30a): opt-out via `multi_model_review.audit.record_finding_attribution_telemetry: false`.

**New configuration keys** (`.synthex-plus/config.yaml`):
- `standing_pools.*` — all nine pool-config keys
- `lifecycle.submission_timeout_seconds: 300`

**New agent** (`plugins/synthex-plus/agents/`):
- `team-orchestrator-bridge` — Haiku-backed bridge between native team mailboxes and the multi-model-review-orchestrator

**New documentation**:
- `plugins/synthex-plus/docs/standing-pools.md` — user-facing design guide
- `docs/specs/multi-model-teams/` — normative specifications (architecture, pool-lifecycle, routing, recovery)

## [0.5.1] - 2026-04-26

### Changed

- `/review-code` and `/performance-audit` now discover and route to standing review pools (via Synthex+) when `standing_pools.enabled: true` in `.synthex-plus/config.yaml`. Off by default — existing behavior unchanged.

**New configuration key** (`.synthex/config.yaml`):
- `multi_model_review.per_command.team_review.enabled: false` — per-command override for multi-model mode in `/team-review`
- `multi_model_review.audit.record_finding_attribution_telemetry: true` — enable per-finding source attribution in audit artifacts

## [0.5.0] - 2026-04-28

### Added — Multi-model review (off by default)

- **Multi-model review orchestrator** (`multi-model-review-orchestrator`): fans review prompts to multiple LLM-family proposers (OpenAI, Google, local-Ollama) via CLI adapters and consolidates findings into a single deduplicated, severity-reconciled, attributed list.
- **CLI adapters** for v1: `codex-review-prompter` (OpenAI), `gemini-review-prompter` (Google), `ollama-review-prompter` (local). All Haiku-backed; documented per-adapter install/auth/sandbox flags.
- **Utility agents**: `context-bundle-assembler` (single-source-of-truth context for all proposers per FR-MR28), `audit-artifact-writer` (per-invocation traceability per FR-MR24).
- **Configuration**: new `multi_model_review:` block in `.synthex/config.yaml` (and `plugins/synthex/config/defaults.yaml`) per FR-MR5. Includes `enabled`, `strict_mode`, `min_family_diversity`, `reviewers`, `aggregator`, `consolidation`, `audit` keys plus per-command overrides.
- **`/synthex:init`** now includes a "Configure Multi-Model Review (optional)" prompt that detects installed CLIs, runs auth checks, and surfaces 3 options (Enable with detected / Enable later snippet / Skip). Includes the FR-MR27 data-transmission warning.
- **`/synthex:review-code`** supports multi-model review via the FR-MR21 8-step decision framework with complexity gate (FR-MR21a). Use `--multi-model` / `--no-multi-model` flags to override config.
- **`/synthex:write-implementation-plan`** supports multi-model plan-review (no complexity gate per FR-MR22).
- **Audit artifacts**: every multi-model invocation writes a self-contained markdown file to `docs/reviews/` with all 7 FR-MR24 sections (invocation metadata, config snapshot, preflight result, per-reviewer results split native/external, consolidated findings with attribution, aggregator trace, optional continuation event). **Add `docs/reviews/` to your `.gitignore` if you prefer not to commit review artifacts** — these files are useful for cost analysis, debugging, and threshold tuning, but are not source code.

### Documentation

- New `docs/specs/multi-model-review/` directory: `architecture.md`, `adapter-recipes.md`, `failure-modes.md`, `adapter-contract.md`, plus the `_shared/canonical-finding-schema.md`.
- README and CLAUDE.md updated with multi-model agent and command references.

## [0.4.0] - 2026-04-22

### Added

- **Explicit per-agent and per-command model assignments ([ADR-001](docs/specs/decisions/ADR-001-model-selection.md)).** Every Synthex agent and command now declares a `model:` in its YAML frontmatter, calibrated to the cognitive demand of its role. Previously all agents and commands inherited the session's default model (typically Opus), which overpaid for mechanical and rubric-based work.
  - **Opus** (4 agents + 5 commands): `product-manager`, `architect`, `ux-researcher`, `sre-agent`; `next-priority`, `write-implementation-plan`, `refine-requirements`, `write-adr`, `write-rfc` — strategic planning, creative synthesis, foundational-artifact authoring.
  - **Sonnet** (8 agents + 4 commands): `tech-lead`, `lead-frontend-engineer`, `security-reviewer`, `terraform-plan-reviewer`, `performance-engineer`, `quality-engineer`, `design-system-agent`, `retrospective-facilitator`; `review-code`, `design-system-audit`, `reliability-review`, `performance-audit` — engineering execution, orchestration, contextual rubric reasoning.
  - **Haiku** (3 existing + 3 new agents + 3 commands): `code-reviewer`, `technical-writer`, `metrics-analyst`; `init`, `test-coverage-analysis`, `retrospective` — rubric and template application.
- **Haiku utility sub-agents for decomposing expensive Opus workloads ([ADR-002](docs/specs/decisions/ADR-002-haiku-subagent-decomposition.md)).** Three new narrow-scope sub-agents let Opus agents and commands delegate mechanical work, reducing per-run cost on `write-implementation-plan` by an estimated 35–40% without quality impact:
  - **`findings-consolidator`** — Dedupes, groups, and sorts findings from multiple reviewers; preserves attribution; flags severity disagreements. Invoked by `write-implementation-plan`, `review-code`, `write-rfc`, and `refine-requirements`.
  - **`plan-linter`** — Structural audit of implementation plan drafts against a deterministic rubric (required sections, typed acceptance criteria, task table structure, dependency validity). Runs between PM draft and peer review in `write-implementation-plan`.
  - **`plan-scribe`** — Applies the Product Manager's decided edits to the plan document mechanically; handles renumbering; validates template compliance. Invoked by `product-manager` after strategic decisions are made.
- **New Utility Layer** in the agent topology (`docs/agent-interactions.md`, `CLAUDE.md`) documenting the decomposition pattern and interaction map for the new sub-agents.

### Changed

- `write-implementation-plan` gains a **Plan Linter pass** (Step 5.5) between the PM's initial draft and the peer review loop, so expensive reviewers (Architect, Tech Lead, Design System Agent) spend their tokens on substantive concerns rather than structural nits.
- `write-implementation-plan`, `review-code`, `write-rfc`, and `refine-requirements` now invoke the **Findings Consolidator** between parallel reviewers returning and the consuming agent reading findings. Flow diagrams updated.
- `product-manager` agent gains a "Delegating Mechanical Edits to Plan Scribe" section; the compactness pass now delegates text rewriting to `plan-scribe` while retaining the strategic "what to tighten" call on the PM.
- **Foundational-artifact commands now run on Opus at the top level, not just in their sub-agents.** `write-adr` (previously Haiku), `write-rfc` (previously Sonnet), `refine-requirements` (previously Sonnet), and `write-implementation-plan` (previously Sonnet) all escalated to Opus. Rationale: these commands drive interactive flows and synthesize the final document, so a weaker model at the top bottlenecks the whole pipeline.

### Fixed

- `tests/schemas/synthex-plus/hooks.test.ts` — Updated Real Plugin Validation tests to parse the Claude Code record-keyed hooks.json format introduced in 0.3.6. Four previously-failing tests now pass; the legacy `validateHooks()` helper and its synthetic tests remain unchanged pending a larger `synthex-plus` refactor.
- `plugins/synthex-plus/.claude-plugin/plugin.json` — Synced `version` field (0.1.1 → 0.1.2) with `marketplace.json`, which had drifted during the 0.3.6 release.

## [0.3.6] - 2026-04-15

### Added

- **Ralph Loop integration for `next-priority` and `team-implement`.** Both commands now detect when they are running inside a [Ralph Loop](https://github.com/anthropics/claude-plugins-official/tree/main/ralph-loop) and output a `<promise>` completion signal to auto-terminate the loop when all work is done.
  - The command reads `.claude/ralph-loop.local.md` to detect an active loop and its configured `completion_promise`.
  - The completion signal fires **only** when every task in the plan has status `done`. Tasks with any non-done status — pending, in-progress, blocked, or awaiting `[H]` user approval — prevent the signal, allowing the loop to continue while the user completes manual tasks in a separate thread.
  - New `exit_on_milestone_complete` parameter (default `false`) for both commands: when `true`, outputs the completion signal at milestone boundaries even if later milestones have remaining work. Useful for inserting review checkpoints between milestones.
- Ralph Loop Integration sections added to both plugin READMEs with usage examples.

## [0.3.5] - 2026-04-13

### Added

- **Typed acceptance criteria framework (`[T]`, `[H]`, `[O]`).** Every task in the implementation plan now requires acceptance criteria tagged by validation type:
  - `[T]` (Testable) — proven by an automated test; the test must exist and pass before the task is marked complete, and the test file/name is linked back to the criterion in the plan.
  - `[H]` (Human-validated) — requires user approval via `AskUserQuestion` before merge; used for design decisions, stakeholder sign-off, UX judgment calls.
  - `[O]` (Observational) — post-deployment metrics tracked at the milestone/phase level, not individual tasks (e.g., adoption rates, error reduction).
- **Test linkage in plan completion records.** When a task is marked done, each `[T]` criterion records which test file and test name proves it (e.g., `[T] Email validation → src/auth/__tests__/login.test.ts: "validates email format"`).
- **Pre-merge gate in `next-priority`.** Tasks may only be merged when all `[T]` criteria have linked passing tests and all `[H]` criteria have been approved by the user.
- **`[H]`-criteria scheduling guidance.** Tasks with human-validated criteria are scheduled early in parallel batches so user review can overlap with autonomous `[T]`-only task execution.

### Changed

- `write-implementation-plan` output template updated with per-task acceptance criteria blocks, `[H]` scheduling notes in parallelization guidance, and milestone-level Observational Outcomes.
- `next-priority` Step 7 (Validate Completion) rewritten with type-specific validation paths; Step 8 (Merge Results) now includes an explicit pre-merge gate; Step 9 (Update the Plan) records test linkage and `[H]` approval.
- `team-implement` task enrichment (Step 7b) includes typed criteria with per-type handling instructions; task lifecycle (Step 8b) expanded from 4 to 6 steps with test linkage verification and human validation gates; plan synchronization (Step 9c) records test linkage and `[H]` approval; assignment guidance (Step 7d) includes `[H]`-criteria scheduling.
- `team-implement` illustrative task mapping example updated to show typed criteria in both plan source and `TaskCreate` description.

## [0.3.4] - 2026-03-14

### Added

- **Interactive `concurrent_tasks` prompt during `/init`.** The init command now detects the machine's CPU count and presents three presets (Yolo = all CPUs, Aggressive = 75% of CPUs, Default = 3) via `AskUserQuestion`, with the option to enter a custom number. Validates that the response is a positive integer and re-asks on invalid input. Updates both `implementation_plan.concurrent_tasks` and `next_priority.concurrent_tasks` in the generated config file.
- **CPU detection** for macOS (`sysctl -n hw.ncpu`), Linux (`nproc`), and Windows (`$env:NUMBER_OF_PROCESSORS`) with a fallback default of 12.
- Schema validation tests for the init command concurrent tasks workflow (46 tests) covering CPU detection, preset options, AskUserQuestion usage, integer validation loop, config update targets, and workflow step ordering.
- Total test count: 496 (up from 450), 16 test suites (up from 15).

### Changed

- `init` command workflow expanded from 5 steps to 6 — new Step 3 ("Configure Concurrent Tasks") inserted between config file creation and `.gitignore` update.

## [0.3.3] - 2026-03-13

### Added

- **`implementation_plan.concurrent_tasks`** config setting — Controls the maximum number of tasks the Product Manager recommends for parallel execution per milestone when drafting implementation plans via `write-implementation-plan`. Default: `3`. Can be overridden per-invocation via the `concurrent_tasks` command parameter.

## [0.3.0] - 2026-02-25

### Added

- **Generalized review loop mechanism.** All reviewer-invoking commands now support structured fix-and-re-review cycles, not just `write-implementation-plan`. New loops added to: `review-code` (Review Loop, triggers on FAIL), `write-rfc` (formalized RFC Review Loop with cycle counting), `reliability-review` (Remediation Loop, triggers on NOT READY), `design-system-audit` (Compliance Loop, triggers on FAIL), `performance-audit` (Optimization Loop, triggers on CRITICAL/HIGH findings).
- **Global `review_loops` config section** in `defaults.yaml` with `max_cycles: 2` and `min_severity_to_address: high`. All commands inherit these defaults with per-command overrides supported.
- **Fresh-agent-per-cycle context management.** Review loops spawn new sub-agent instances each cycle (never resumed) and carry forward only a compact findings summary between cycles. This prevents context window exhaustion during multi-cycle reviews.
- **`performance_audit` config section** in `defaults.yaml` with commented `review_loops` override.
- Per-command commented `review_loops` overrides in `code_review`, `architecture`, `design_system`, and `reliability` config sections for discoverability.
- Schema validation tests for the review loop mechanism (54 tests) covering config structure, command definitions, fresh-agent instructions, compact carry-forward, and stale reference detection.
- Total test count: 273 (up from 219), 15 test suites (up from 14).

### Changed

- **`implementation_plan.max_review_cycles` and `implementation_plan.min_severity_to_address` migrated** to nested `implementation_plan.review_loops.max_cycles: 3` (per-command override) and global `review_loops.min_severity_to_address: high` (inherited). Config resolution order: per-command > global > hardcoded default.
- `write-implementation-plan` command references updated to use `review_loops.*` config paths throughout.
- `write-rfc` Step 5 formalized with explicit cycle counting, max-cycles exit behavior, and Open Questions documentation for unresolved findings.
- `init` command guidance text updated to reference new `review_loops.*` config keys.
- Documentation updated: `CLAUDE.md` config table, `agent-interactions.md` flow diagrams, `README.md` config table.

### Breaking Changes

- Config keys `implementation_plan.max_review_cycles` and `implementation_plan.min_severity_to_address` are removed. Projects using these in `.synthex/config.yaml` must migrate to `implementation_plan.review_loops.max_cycles` and `review_loops.min_severity_to_address` (or per-command `implementation_plan.review_loops.min_severity_to_address`).

## [0.2.0] - 2026-02-25

### Added

- Configurable worktree settings in `defaults.yaml` (`worktrees.base_path`, `worktrees.branch_prefix`)
- `init` command now adds the worktrees base path to `.gitignore` if not already present

### Changed

- **`next-priority` command uses configurable worktree base path instead of hardcoded `/tmp/`.** Default changed to `.claude/worktrees/`, aligning with Claude Code's own worktree convention. This prevents data loss from volatile `/tmp` being cleared on reboot and eliminates naming collisions across projects by scoping worktrees to the repository.
- `next-priority` merge and cleanup steps now reference `{worktrees.branch_prefix}` and `{worktrees.base_path}` config values

## [0.1.1] - 2026-02-25

### Fixed

- **Product Manager: clarifying questions not surfacing in multi-agent orchestration.** When the PM agent ran as a sub-agent (e.g., via Claude Cowork or `write-implementation-plan`), its clarifying questions were returned as text output to the parent agent instead of reaching the human user. The parent agent would then answer the questions itself, bypassing the user entirely. The PM agent now explicitly uses the `AskUserQuestion` tool so questions always surface to the human user regardless of execution context.

### Changed

- Product Manager agent can now answer simple factual questions from its own sub-agents (e.g., reviewer agents) without escalating to the user, while still requiring `AskUserQuestion` for anything needing human judgment or preferences.
- `write-implementation-plan` command Step 4 (User Interview) now explicitly instructs the PM to use `AskUserQuestion`.

### Added

- Schema validation tests for Product Manager agent definition (13 tests) verifying `AskUserQuestion` instructions are present in all critical sections.
- Total test count: 219 (up from 206), 14 test suites (up from 13).

## [0.1.0] - 2026-02-24

First public release of the LumenAI marketplace and the Synthex plugin.

### Added

#### LumenAI Marketplace
- Plugin marketplace registry with `marketplace.json` manifest
- Convention-over-configuration project setup via `/init` command
- Three-layer automated testing framework (schema, behavioral, semantic)
- CI pipeline with GitHub Actions (schema validation on every PR)

#### Synthex Plugin — Agents (15)

**Orchestration Layer**
- **Tech Lead** — Full-stack orchestrator and primary coding agent
- **Lead Frontend Engineer** — Frontend tech lead with framework delegation
- **Product Manager** — Requirements gathering, planning, and strategy

**Specialist Layer**
- **Architect** — System architecture, ADRs, plan feasibility review
- **Code Reviewer** — Craftsmanship review, spec compliance, conventions
- **Security Reviewer** — Vulnerability detection, secrets scanning, access control
- **Terraform Plan Reviewer** — Infrastructure cost, risk, and security analysis
- **Quality Engineer** — Test strategy, coverage analysis, test writing
- **Design System Agent** — Token governance, component compliance audits
- **Performance Engineer** — Core Web Vitals, bundle analysis, query optimization
- **SRE Agent** — SLOs/SLIs, observability, runbooks, postmortems
- **Technical Writer** — API docs, user guides, migration guides, changelogs

**Research & Analysis Layer**
- **UX Researcher** — Research plans, personas, journey maps, OSTs
- **Metrics Analyst** — DORA, HEART/AARRR frameworks, OKR tracking
- **Retrospective Facilitator** — Structured retrospectives, improvement tracking

#### Synthex Plugin — Commands (11)
- **init** — Project configuration and directory scaffolding
- **next-priority** — Identify and execute highest-priority tasks
- **write-implementation-plan** — Transform PRD into implementation plan
- **review-code** — Multi-perspective code review
- **write-adr** — Architecture Decision Record authoring
- **write-rfc** — Request for Comments authoring
- **test-coverage-analysis** — Test gap analysis with optional test writing
- **design-system-audit** — Frontend design system compliance audit
- **retrospective** — Structured cycle retrospective
- **reliability-review** — Operational readiness assessment
- **performance-audit** — Full-stack performance analysis

#### Testing
- 206 schema validation tests across 13 test suites
- Schema validators for all 13 testable agents
- 21 test fixtures (8 terraform, 7 security, 3 code review, 3 PM)
- Golden snapshot infrastructure for regression testing
- Promptfoo integration for behavioral and semantic evaluation

[synthex 0.7.0 / synthex-plus 0.3.1]: https://github.com/bluminal/lumenai/releases/tag/v0.7.0
[synthex 0.6.0 / synthex-plus 0.3.0]: https://github.com/bluminal/lumenai/releases/tag/v0.6.0
[synthex 0.5.4 / synthex-plus 0.2.3]: https://github.com/bluminal/lumenai/releases/tag/v0.5.4
[synthex 0.5.3 / synthex-plus 0.2.2]: https://github.com/bluminal/lumenai/releases/tag/v0.5.3
[synthex 0.5.2 / synthex-plus 0.2.1]: https://github.com/bluminal/lumenai/releases/tag/v0.5.2
[synthex-plus 0.2.0]: https://github.com/bluminal/lumenai/releases/tag/synthex-plus-v0.2.0
[0.5.1]: https://github.com/bluminal/lumenai/releases/tag/v0.5.1
[0.5.0]: https://github.com/bluminal/lumenai/releases/tag/v0.5.0
[0.4.0]: https://github.com/bluminal/lumenai/releases/tag/v0.4.0
[0.3.6]: https://github.com/bluminal/lumenai/releases/tag/v0.3.6
[0.3.5]: https://github.com/bluminal/lumenai/releases/tag/v0.3.5
[0.3.4]: https://github.com/bluminal/lumenai/releases/tag/v0.3.4
[0.3.3]: https://github.com/bluminal/lumenai/releases/tag/v0.3.3
[0.3.0]: https://github.com/bluminal/lumenai/releases/tag/v0.3.0
[0.2.0]: https://github.com/bluminal/lumenai/releases/tag/v0.2.0
[0.1.1]: https://github.com/bluminal/lumenai/releases/tag/v0.1.1
[0.1.0]: https://github.com/bluminal/lumenai/releases/tag/v0.1.0
