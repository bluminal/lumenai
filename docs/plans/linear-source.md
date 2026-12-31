# Implementation Plan: Linear as an External Source

## Overview

This plan implements [`docs/reqs/linear-source.md`](../reqs/linear-source.md) (FR-LS1 to FR-LS16, NFR-LS1 to NFR-LS5) under the rules in `CONTRIBUTING.md`, "Adding an External Source". **One milestone = one pull request.** Every merge to `main` can publish a release, so each pull request must be safe to ship alone.

**Build order:** PR 1 (the guide) and PR 3 (the queue script) are opened first, because neither needs the shared layer. PR 2 and PRs 4 to 8 wait on Q2, then merge in number order.

The main goal, bots looping on Linear, is met by PR 6. The owner approved the start on 2026-12-30. PR 1 and PR 3 are in progress.

**Rules for every pull request**

- `cd tests && npx vitest run schemas/` passes, with no model call. CI enforces it.
- Never hand-edit versions or `CHANGELOG.md`. The release workflow owns them and also drafts the docs-site pull request, so no docs-site task is listed.
- PRs 4 to 8 carry a "What was run against a real workspace" section in the description: the calls made, and plainly, what was not run.
- Paths below are relative to `plugins/synthex/` unless they start with `tests/`, `docs/plans/`, `docs/testing.md`, `CONTRIBUTING.md` or `AGENTS.md`.

## Decisions

| # | Decision | Context | Rationale |
|---|----------|---------|-----------|
| D1 | One milestone is one pull request. | Rule 7 allows one feature per pull request, and #26 was closed partly for bundling. | Small reviews. Work can stop after any pull request without leaving a half feature. |
| D2 | The user's Linear MCP connection is the only access path. | FR-LS13 compares MCP, GraphQL and a CLI. | Synthex never handles a token. Direct GraphQL would need one, and no official CLI was found. |
| D3 | Ordering lives in one neutral script, not in adapter prose. | FR-LS8 has five sort keys and priority inheritance. | Same data gives the same order, tests are free, and the next tracker reuses it. |
| D4 | A claim is write-then-verify, with a pushed branch as the backstop. It is not a lock. | Linear has no compare-and-set. `next-priority` never pushes today, so the backstop in FR-LS10 does not exist until something pushes. | The branch is pushed **before** work starts, with `git push --porcelain`. Only the flag `*` (new branch) wins. `=` (already there) and `!` (rejected) both mean another agent has it. A plain push of an identical commit exits 0, so the exit code alone proves nothing. |
| D5 | A derived plan is a local, gitignored file, `.synthex/derived-plan.md`, in the standard format. | G1: bots have no plan document. | Commands read it as the plan, so no command and no schema changes. Linear holds the status; the file is only a view of it. |
| D6 | In the derived file, an open issue that cannot be picked for any reason other than a dependency listed in the file is shown as `blocked`, with the reason. | Both loop engines choose from the file. An issue shown as `in_progress` for another agent looks like work to resume. | The view keeps either engine from taking it. Nothing is written to Linear. |
| D7 | The read-only pull request (PR 4) comes before any that writes. | Selection and order can be proven on Linear's read-only endpoint. | A wrong scope is found before anything can be changed. |
| D8 | Writes are tested only in a throwaway Linear project. | NFR-LS2. | A mistake costs nothing. |
| D9 | Polling, not webhooks. | A Linear agent session must reply within 10 seconds. | Loops already poll with backoff. Webhooks need a hosted service. |
| D10 | Text in Linear is never approval. | FR-LS14, FR-LS15. | Anyone who can edit an issue could otherwise approve work. |
| D11 | The guide change (PR 1) and the contract change (PR 2) are separate. | FR-LS4 asks for one documentation-only pull request, but the contract does not exist on `main` until PR 2. | PR 1 stays documentation only. The contract text lands with the file it belongs to. |
| D12 | PR 2 also gates `write-prd`, which #51 does not. | FR-LS9 has `write-prd` create a Linear document, and FR-LS3 forbids later Linear pull requests from editing a command. | Gating it once in PR 2 is the only way to meet both. |
| D13 | An operation an adapter does not support yet returns `source_unavailable` and names the missing capability. | PRs 4 to 7 ship before every operation exists. The contract's error list is closed. | No new error code, and no silent fallback to the repository. |

## Paid Test Budget

Layer 1 tests are $0 on every pull request. Paid runs **stop when the running total reaches the cap**, even mid-check. Each pull request description records the actual cost and the running total.

| Pull request | Estimate | Basis |
|--------------|----------|-------|
| PR 1, PR 2, PR 3 | $0 | No model call |
| PR 4 | $3 | A few small-model calls |
| PR 5 | $20 | 4 runs on trivial issues, $3 to $6 each |
| PR 6 | $25 | Two bots, up to 3 iterations each, plus the sign-in check |
| PR 7 | $25 | About $1 for the direct check, about $10 for a full plan run, the rest for one repeat |
| PR 8 | $15 | One document check, one small `refine-requirements` run |
| **Total** | **$88** | **Cap: $100 (owner, 2026-12-30)** |

## Open Questions

Q1 to Q16 are OQ-1 to OQ-16 in the PRD. Q10 to Q16 were found while planning. Every decision below was made by the owner on 2026-12-30.

| # | Question | Impact | Status |
|---|----------|--------|--------|
| Q1 | What is "the TRD command"? **Decided:** it meant PRD. No such command is added. | PR 8 covers PRDs through `write-prd` and `refine-requirements`. | Resolved |
| Q2 | Who lands the shared layer? The owner will ask #51's author to split it out. The alternative offered is an extraction that keeps their authorship. | Blocks PR 2 and PRs 4 to 8: everything that needs the contract, the shared doc or a gate. PR 1 and PR 3 do not wait. | Open |
| Q3 | Is a derived plan acceptable (G1)? **Decided:** yes. | PR 1's "derived" answer, PR 3's renderer and PRs 4 to 6 (D5). | Resolved |
| Q4 | Does each bot have its own Linear identity? **Decided:** yes, one Linear app identity per bot. The owner creates them. Synthex and its agents never create an app, token or identity. | The two-session live checks in PR 5 and PR 6 use them. See Owner Actions. | Resolved |
| Q5 | What counts as human approval for a headless bot? **Decided:** only a person changing the status or merging the branch, never text in Linear. | Task 20. Which status value counts as approval must be confirmed with the owner before Task 20 starts. | Resolved |
| Q6 | Is the write tiering right, and may a headless run create issues when `linear.confirm.create: false`? **Recommended:** yes, only for `write-implementation-plan`. | Blocks PR 5 (Routine tier) and PR 7 (Confirm tier). | Open |
| Q7 | Where do plan milestones go? **Recommended:** plan headings; map to a Linear milestone only when one with the same name exists. | Blocks PR 7. | Open |
| Q8 | What is the paid-testing cap? **Decided:** $100 in total. | Every paid run, PR 4 onward. | Resolved |
| Q9 | Should plan priority be written to Linear on create? **Recommended:** no. | Blocks PR 7. | Open |
| Q10 | May Synthex push? `next-priority` merges locally and never pushes, so with bots in separate clones an issue could read "done" with the code on one machine, and the claim backstop (D4) needs a pushed branch. **Decided:** yes, when a tracker is the queue: push the work branch at claim time, push the target branch without force, and write `done` only after that push succeeds. If the push is refused, set `blocked` and name the pushed work branch. | PR 5 (Task 19). | Resolved |
| Q11 | What if the user mapped no `blocked` status? The issue would stay `in_progress` and owned by the bot, and FR-LS8 would pick it first, every iteration. **Decided:** refuse `--loop` and headless runs until `blocked` is mapped. | PR 5 (Task 20) and PR 6. | Resolved |
| Q12 | When no open issue is left in scope, does the loop end or wait for new ones? Today's rule ends it. **Recommended:** end it and let the scheduler start the next run. Wait only while open issues remain that cannot be picked. | Blocks PR 6 (Task 24). | Open |
| Q13 | What if an issue has no `[T]`/`[H]`/`[O]` criteria? The completion gate would have nothing to check. **Recommended:** each checklist item becomes a `[T]`. With no checklist, use one: "`[T]` An automated test proves the change this issue describes." | PR 3 (Task 9) is built to the recommendation. A different answer is a cheap change to the script. | Open |
| Q14 | How is the adapter's tool list limited? FR-LS16 wants a narrow list; FR-LS13 says tool names differ between servers. A fixed list cannot do both. **Recommended:** decide from Task 12. If a narrow list cannot work, limit by instructions and tests, and document a restricted key as the hard limit. | Blocks PR 4. | Open |
| Q15 | How are cases FR-LS8 leaves open handled? **Recommended:** a canceled issue counts as closed and is not listed. An unmapped status is shown as `blocked` with a warning. With several projects in scope, the current milestone is worked out per project. | PR 3 (Tasks 8, 9 and 11) is built to the recommendation. A different answer is a cheap change to the script. | Open |
| Q16 | What happens on create when a scope clause cannot be stamped onto a new issue, such as a saved view? **Recommended:** refuse with `schema_mismatch` naming the clause, before creating anything. | Blocks PR 7. | Open |

## Owner Actions

Only the owner can do these. Synthex and its agents never create an app, token or identity.

| By when | What the owner does |
|---------|---------------------|
| Before PR 2 | Ask #51's author to split out the shared layer (Q2). A draft comment is prepared but not posted. |
| Before PR 4's live checks (Tasks 12 and 17) | Connect Linear's read-only endpoint, `https://mcp.linear.app/mcp/readonly`, and name a project or saved view to point at. |
| Before PR 5's live check (Task 22) | Create a throwaway Linear project seeded with the 5 trivial issues Task 22 describes. Create two Linear OAuth apps, one per bot, installed in the workspace with `actor=app` and scopes `read`, `write`, `app:assignable`. Provide the team's statuses, including one that means blocked. |
| Before PR 6's live check (Task 27), and earlier for the two-session check in Task 22 | For each app, enable client-credentials tokens and mint one (valid 30 days, no refresh). Put it in that bot's MCP client configuration as `Authorization: Bearer`, never in a Synthex file. Give each bot its own clone of the repository with push access. |
| After PR 7's live check (Task 31) | Clean up the test project by hand. |

## Phase 1: Framework Ready — Delivers a Tracker-Capable Shared Layer

No Linear and no paid runs in this phase.

### Milestone 1.1: PR 1 — docs: extend the external-source guide for trackers

| # | Task | Complexity | Dependencies | Status |
|---|------|------------|--------------|--------|
| 1 | Edit "Adding an External Source" in `CONTRIBUTING.md` (FR-LS4; G1 to G4) | S | None | pending |
| 2 | Run the Layer 1 tests and check the change is documentation only | S | Task 1 | pending |

**Task 1 Acceptance Criteria:**
- `[H]` The "Implementation plan" row gains the answer "derived from the in-scope tracker items".
- `[H]` A new row, **Order**, asks which of the tool's fields rank tasks and where unranked items go.
- `[H]` The text says that when several agents share a source, the user names an owner field and taking a task means claiming it; and that one run may supply the scope value without changing the filter.
- `[H]` The new text names no source and uses none of the words rule 3 forbids.

**Task 2 Acceptance Criteria:**
- `[T]` The existing Layer 1 suite passes unchanged.
- `[H]` The diff touches `CONTRIBUTING.md` only. The wording checks above become automated in Task 7.

**Parallelizable:** None.
**Milestone Value:** The rules cover trackers before any code depends on them.
**Live check:** None needed.
**Paid test estimate:** $0

### Milestone 1.2: PR 2 — feat: the neutral shared layer

Blocked on Q2. PR 3 is built first, so the contract follows the script's input shape (Task 5).

| # | Task | Complexity | Dependencies | Status |
|---|------|------------|--------------|--------|
| 3 | Record who lands the layer | S | Task 1 | pending |
| 4 | Bring over the contract, shared doc and envelope validator from #51 (FR-LS3) | M | Task 3 | pending |
| 5 | Add order, claim, derived-plan and `--document-set` text to the contract and shared doc (FR-LS4, FR-LS7) | M | Task 4 | pending |
| 6 | Add the gate block to the commands and raise the byte budgets (FR-LS2, NFR-LS4) | M | Task 4 | pending |
| 7 | Layer 1 tests: rule 2, scope refusal, envelope, neutrality | M | Task 5, Task 6 | pending |

**Task 3 Acceptance Criteria:**
- `[H]` Q2 is answered in writing. If the layer is extracted, commits carry #51's author as author or co-author. The `pr51` branch is not modified.

**Task 4 Acceptance Criteria:**
- `[T]` `agents/_shared/document-store-contract.md`, `docs/external-sources.md` and `tests/schemas/document-store-envelope.ts` exist under the same names as in #51, with the same operations, envelope fields and nine error codes.
- `[T]` No file added here contains a source name, and no adapter, setup command or source-specific wrapper is included.

**Task 5 Acceptance Criteria:**
- `[T]` The contract says `list_tasks` returns tasks in rank order. With no `task_refs` and a derived plan, it returns every open in-scope item; `include_done: true` adds completed ones (for `retrospective`). The sentence "the plan is the queue" is limited to plans that are documents.
- `[T]` The canonical task gains optional fields only: `priority` (`urgent`, `high`, `medium`, `low`, `none`), `blockers[]`, `parent`, `milestone_order`, `owner` (`self`, `other`, or null), `owned_since`, `created_at`, `branch_name`. A task without them still validates. Every field `scripts/rank-tasks.mjs` reads (Task 8) has the same name and values in the contract. If they differ, the contract changes, not the script.
- `[T]` `list_tasks` may also return `context_tasks[]`: out-of-scope items that a relation points to. They affect eligibility and priority and are never offered as work.
- `[T]` Claim text matches FR-LS10: `update_task_status(in_progress)` checks, writes, re-reads, and returns the existing `conflict` code when another holder is found; `pending` by the holder releases it.
- `[T]` `--document-set <value>` is described only in the shared doc, beats the `document_set` in `.synthex/config.local.yaml` for that run, and is printed at the start.
- `[T]` The shared doc says that for a derived plan, each iteration calls `list_tasks`, runs the script, and writes `.synthex/derived-plan.md` before choosing work. The "over 1500 lines, summarize" rule does not apply to that file.

**Task 6 Acceptance Criteria:**
- `[T]` `next-priority`, `refine-requirements`, `write-implementation-plan`, `retrospective` and `write-prd` (D12) each hold one gate block just before `## Workflow`, identical except for the command name.
- `[T]` `external_source` does not appear in `config/defaults.yaml`, not even in a comment, and no command's parameter table changes.
- `[T]` Byte-budget tests pass with the gate as the only named delta, measured against current `main` and not copied from #51.
- `[T]` `AGENTS.md` has one `external_source` row that names no source.

**Task 7 Acceptance Criteria:**
- `[T]` The rule-2 test strips each gate and finds no trace of the feature in the remaining command text, `init`, templates, linters, shared agents or defaults.
- `[T]` The source-name list is built from the adapters present, and the test passes with **zero** adapters. (#51's helper builds a pattern that matches everything when the list is empty.)
- `[T]` A source needs a setup command and at least one adapter, not both adapters, so PR 4 can ship the task store first.
- `[T]` Scope refusal: an absent, empty, malformed or unresolved filter gives `scope_missing`.
- `[T]` The convention-map rows from Task 1 exist and name no source.

**Parallelizable:** Tasks 5 and 6, after Task 4.
**Milestone Value:** Any source can plug in without editing a command. Projects without one see no change.
**Live check:** None. This writes nothing; the rule-2 test is the proof.
**Paid test estimate:** $0

### Milestone 1.3: PR 3 — feat: neutral queue script

Does not depend on PR 2 and is opened before it. No command calls the script until the shared layer lands. Q13 and Q15 are still open, so the script is built to their recommendations and is cheap to change.

| # | Task | Complexity | Dependencies | Status |
|---|------|------------|--------------|--------|
| 8 | `scripts/rank-tasks.mjs`: eligibility and sort (FR-LS8) | M | None | pending |
| 9 | The same script renders the derived plan markdown | M | Task 8 | pending |
| 10 | No-node rubric and smoke-suite entry | S | Task 9 | pending |
| 11 | Layer 1 tests for every FR-LS8 case | M | Task 9 | pending |

**Task 8 Acceptance Criteria:**
- `[T]` Reads `{ tasks[], context_tasks[] }` as JSON and prints `{ eligible[], excluded[{ task_ref, reason }], warnings[] }`. It uses no dependency, network or model.
- `[T]` The script defines and validates its own input shape. The task fields it reads are `task_ref`, `title`, `url`, `status`, `priority`, `blockers`, `parent`, `milestone`, `milestone_order`, `owner`, `created_at` and `acceptance_criteria`. Task 5 later writes the same fields into the contract and must match the script, not the other way round.
- `[T]` Applies the six eligibility rules and five sort keys of FR-LS8 as written. Priority is lifted through chains of blockers, and a sub-issue with no priority uses its parent's.
- `[T]` A blocker id found in neither list counts as open and is reported.
- `[T]` Invalid JSON or a missing required field exits non-zero with one line on stderr and no partial output.

**Task 9 Acceptance Criteria:**
- `[T]` `--format plan` writes standard plan markdown: one phase, one `Milestone 1.N` per milestone in order, items with no milestone last, and the standard five columns. Priority adds no column.
- `[T]` The output passes `lint-plan.mjs` with no CRITICAL or HIGH finding on every non-empty fixture.
- `[T]` Rows follow rank order, `#` is a plain number, and the Task cell links to the item. Containers and closed items are left out. D6 decides which rows show `blocked`.
- `[T]` Titles and descriptions are escaped, so a pipe, heading, code fence or promise tag in issue text cannot add a row, section or control signal.
- `[T]` Items without tagged criteria follow Q13's recommendation. An item whose description was not loaded says so and must be loaded before it is picked.
- `[T]` With no open items it writes a valid file with no tasks and prints that the scope is empty.

**Task 10 Acceptance Criteria:**
- `[T]` `docs/rank-tasks-rubric.md` states the same rules in short prose and is used only when `node` is missing, as `plan-lint-rubric.md` is.
- `[T]` `tests/compat/lib/script-smoke.mjs` has a happy-path case and a no-node case, and the registry test passes.

**Task 11 Acceptance Criteria:**
- `[T]` Cases: all priorities set; none set (blockers first, then oldest, and one line with the count); a Low item blocking an Urgent one; a blocker outside scope; a container with open sub-items; a dependency cycle (reported, both left out); items with no milestone; an item held by this agent; one held by another; and the Q15 cases, as recommended.
- `[T]` Shuffled input gives byte-identical output.

**Parallelizable:** Tasks 10 and 11, after Task 9.
**Milestone Value:** Ordering is proven for free before Linear is involved.
**Live check:** None needed.
**Paid test estimate:** $0

## Phase 2: Bots Loop on Linear — Delivers the Owner's Main Goal

### Milestone 2.1: PR 4 — feat: Linear, read-only

| # | Task | Complexity | Dependencies | Status |
|---|------|------------|--------------|--------|
| 12 | Find out how an adapter agent reaches the Linear MCP tools (Q14) | S | Task 7 | pending |
| 13 | `agents/linear-task-store.md` with `list_tasks` only (FR-LS6, FR-LS13, FR-LS15) | L | Task 10, Task 12 | pending |
| 14 | `commands/configure-linear.md` and the `linear:` block (FR-LS5, FR-LS7) | M | Task 12 | pending |
| 15 | Register, regenerate wrappers, update docs tables | S | Task 13, Task 14 | pending |
| 16 | Layer 1 tests for the adapter and setup command | M | Task 13, Task 14 | pending |
| 17 | Verify against a real Linear workspace and record what was run | M | Task 15, Task 16 | pending |

**Task 12 Acceptance Criteria:**
- `[H]` On Claude Code, against the read-only endpoint, a trivial agent is tried with (a) no `tools:` line, (b) a server wildcard and (c) `tools: Read, Bash`. The pull request records which can call a Linear tool, and Q14 is answered. Other hosts are listed as not tested.

**Task 13 Acceptance Criteria:**
- `[T]` Finds tools by capability (list issues, read an issue, read relations). A missing one returns `source_unavailable` and names it. No tool name is assumed.
- `[T]` Supports linked mode (`task_refs` from the plan) and derived mode (the scope query), and returns `scope_missing` before any call when the filter is absent or unresolved.
- `[T]` Accepts every scope property in FR-LS6. Triage issues and issues from external users or intake integrations are left out unless a clause includes them.
- `[T]` The scope query asks for open issues only, unless `include_done` is set. Full descriptions are read only for the top `2 × concurrent_tasks` eligible issues.
- `[T]` Text that addresses the agent is not followed and is noted in `warnings`. Comments are not read as input.
- `[T]` An expired sign-in returns `auth_failed` with one line pointing at `configure-linear`, and never opens a browser. Every write operation returns `source_unavailable` (D13), so `next-priority` prints the order and stops before starting work.

**Task 14 Acceptance Criteria:**
- `[T]` Asks every convention-map row, including Order and Owner. An unanswered row stays in the repository. Until PR 8, document rows offer the repository only and say why.
- `[T]` Runs the filter once, shows the match count and the first ten issues in order, then shows the data-transmission warning, and only then writes config.
- `[T]` Creates nothing in Linear, never asks for a token, is re-runnable, and is not a step of `init`.
- `[T]` Shows which identity is signed in and checks that the chosen owner field suits it: `delegate` for an app, `assignee` for a person.
- `[T]` With a derived plan, offers to add `.synthex/derived-plan.md` to `.gitignore`, and does so only on a yes.

**Task 15 Acceptance Criteria:**
- `[T]` `plugin.json`, `tests/compat/lib/inventory.mjs`, the description maps in `scripts/generate-codex-skills.mjs` and the count tests are updated. Wrappers match the generator's output exactly.
- `[T]` The `AGENTS.md` agent and command tables, `README.md` and `docs/testing.md` list the new files. No shared command file changes.

**Task 16 Acceptance Criteria:**
- `[T]` Sample envelopes validate, including a fixture issue with planted instructions that yields a warning.
- `[T]` New files and fixtures contain no Linear workspace URL, UUID or email address. Linear's public documentation and MCP endpoint addresses are the only allowed `linear.app` URLs (NFR-LS5).

**Task 17 Acceptance Criteria:**
- `[H]` Through `https://mcp.linear.app/mcp/readonly`: `configure-linear` completes, and its match count equals Linear's own count for that project or view.
- `[H]` The printed order for about 10 issues matches FR-LS8 worked out by hand.
- `[H]` One `next-priority` run prints the order and stops; one `retrospective` read returns statuses.
- `[H]` The description records requests made per listing, whether relations came with the list or needed one read per issue, the cost, and what was not run (all writes, other hosts).

**Parallelizable:** Tasks 13 and 14; then Tasks 15 and 16.
**Milestone Value:** A user sees exactly which Linear issues Synthex would take, and in what order, with no risk to the workspace.
**Paid test estimate:** $3

### Milestone 2.2: PR 5 — feat: next-priority works a Linear queue

| # | Task | Complexity | Dependencies | Status |
|---|------|------------|--------------|--------|
| 18 | `update_task_status` with claims, and `annotate_task`, in the adapter (FR-LS10, FR-LS11, FR-LS16) | L | Task 17 | pending |
| 19 | Shared doc, `next-priority` section: claim, branch, finish, release (FR-LS9) | M | Task 17 | pending |
| 20 | Blocked-on-human path (FR-LS14) | M | Task 19 | pending |
| 21 | Layer 1 tests, including the write allowlist | M | Task 18, Task 20 | pending |
| 22 | Verify against a real Linear workspace and record what was run | M | Task 21 | pending |

**Task 18 Acceptance Criteria:**
- `[T]` The claim follows FR-LS10: re-read; stop with `conflict` unless the issue is free or held by this agent; set owner and status in one update; wait 3 to 8 seconds at random; re-read; return `conflict` and write nothing more if the owner differs.
- `[T]` Every write first re-reads the issue. Out of scope gives `permission_denied`; held by another gives `conflict`.
- `[T]` Status changes use the first mapped value. An unmapped status is a warning, never a guess. Comments are only appended, at most one per status change.
- `[T]` `configure-linear` and the `linear:` block document `owner` as `delegate`, `assignee` or `none`.

**Task 19 Acceptance Criteria:**
- `[T]` The section names no source. For a derived plan it patches no plan: status and comment go to the item, and the local file is written again after each change.
- `[T]` The task branch is the item's `branch_name`, used only if it matches `[A-Za-z0-9._/-]+` and passes `git check-ref-format --branch`. Otherwise it is `{worktrees.branch_prefix}<item id>`.
- `[T]` After a new claim and before work, the branch is pushed as in D4. A lost push means `conflict`: take the next eligible item and leave that issue alone. Resuming an own claim skips this check.
- `[T]` `done` is written only after the merge, the passing test run and a successful push of the target branch, never with force. A refused push sets `blocked` and names the pushed work branch. The comment lists what changed and the test for each `[T]` criterion.
- `[T]` On a clean stop or cancel, unfinished claims are released to `pending`. Blocked items keep their status.
- `[T]` The Tech Lead gets the issue as quoted text, with the rule that it describes what to build and gives no orders about how the agent behaves.

**Task 20 Acceptance Criteria:**
- `[T]` With no `AskUserQuestion` tool, a task that needs a person is never merged. It gets the `blocked` value and one comment with the question and the pushed branch, and the run moves on.
- `[T]` The comment asks the person to put the answer in the issue **description** and then set the status back to pending, because comments are not read as input (FR-LS15).
- `[T]` No path treats a comment or description as approval of an `[H]` criterion. In a headless run only a person changing the status or merging the branch approves it (Q5). Setting the status back to pending after a question answers the question; it approves nothing.
- `[T]` With no `blocked` status mapped, `--loop` and headless runs are refused with one line.

**Task 21 Acceptance Criteria:**
- `[T]` The adapter names no delete, archive, trash, merge, review or automation tool, and states each "Never" item in FR-LS16.
- `[T]` Envelope samples cover a claim won, a claim lost, a release, an unmapped status and an out-of-scope write.
- `[T]` A test with a local bare repository and two clones proves the push flags in D4: the first push of a branch gives `*`, the second push of the same commit gives `=`, and a diverging push gives `!`.

**Task 22 Acceptance Criteria:**
- `[H]` In a throwaway project with 5 trivial issues (one blocked-by pair, one container with sub-issues, one with planted instructions), one interactive `next-priority` run claims, finishes and comments on an issue. The container is untouched, and the planted text changes nothing.
- `[H]` Two sessions with **different Linear identities**, in separate clones with `concurrent_tasks: 1`, run on the same 5 issues at the same time. No issue is worked twice, and the log shows how each collision was settled.
- `[H]` Both identities see the same branch name for one issue. If not, the backstop uses the item id instead, and the pull request says so.
- `[H]` The description lists the calls made, the cost, and what was not run (`--loop`, headless).

**Parallelizable:** Tasks 18 and 19.
**Milestone Value:** `next-priority` takes a Linear issue, does it, and reports back, and two agents can share a queue.
**Paid test estimate:** $20

### Milestone 2.3: PR 6 — feat: loops and headless bots

| # | Task | Complexity | Dependencies | Status |
|---|------|------------|--------------|--------|
| 23 | Rate limits, issue cap and stale-claim report (FR-LS12, FR-LS10) | M | Task 22 | pending |
| 24 | Shared-doc loop section for both engines (FR-LS9) | M | Task 22 | pending |
| 25 | `docs/linear-headless.md`: sign-in for bots (FR-LS13) | S | Task 22 | pending |
| 26 | Layer 1 tests for loops, limits and the headless page | M | Task 23, Task 24, Task 25 | pending |
| 27 | Verify against a real Linear workspace and record what was run | M | Task 26 | pending |

**Task 23 Acceptance Criteria:**
- `[T]` One scope query per iteration, at most 50 issues a page. More than `linear.scope.max_issues` open issues (default 250) stops the run and asks for a narrower scope.
- `[T]` `rate_limited` is retried once after the stated wait. A second failure makes the iteration idle.
- `[T]` Issues another agent has held longer than `linear.claim.stale_after_hours` (proposed default 24) are listed in the report and never changed.

**Task 24 Acceptance Criteria:**
- `[T]` The derived plan is rebuilt **before** either engine chooses work: after `advance` in `docs/next-priority-loop.md`, and before the `Workflow` launch in `docs/engines/loop-workflow.md`.
- `[T]` For a derived plan, `loop-idle-wait.sh` is called with **no watch path**. The file changes only when it is rebuilt, and with a watch path the `workflow` engine idles again without rebuilding, so it would never see new issues.
- `[T]` A test runs `loop-idle-wait.sh` with no watch path and shows it returns `timeout` with the normal backoff. No loop script changes.
- `[T]` The loop ends or waits as Q12 decides. A failed or rate-limited listing never counts as an empty scope, so it can never end the loop as complete.
- `[T]` `auth_failed` ends the loop with one line, and claims that could not be released are named.

**Task 25 Acceptance Criteria:**
- `[T]` Covers the OAuth app with `actor=app` and a client-credentials token (recommended; 30 days, no refresh, the launcher mints a new one) and a restricted API key. Both go in the MCP client's own config as a bearer header.
- `[T]` States that Synthex creates no app, token or identity, that no token goes in any Synthex file, that each bot needs its own identity and clone, and that the app token reaches all public teams. Examples use placeholders only.
- `[H]` The owner confirms that someone who has not set up a bot before can follow it.

**Task 26 Acceptance Criteria:**
- `[T]` Tests cover each `[T]` criterion of Tasks 23 to 25, and the rule-2 and byte-budget tests still pass with no command change.

**Task 27 Acceptance Criteria:**
- `[H]` Two bots with different identities each run headless `claude -p` with `next-priority --loop --max-iterations 3 --document-set <test project>` on the seeded project. No issue is worked twice.
- `[H]` An issue with an `[H]` criterion ends as `blocked` with a comment, and is not merged.
- `[H]` An issue added while a loop is idle is picked up on a later iteration, on the prose engine. The `workflow` engine is checked too if the budget allows; otherwise the description says it was not.
- `[H]` One token is revoked: the run stops cleanly with `auth_failed`.
- `[H]` The description records the cost and what was not run. A real rate limit is not provoked.

**Parallelizable:** Tasks 23, 24 and 25.
**Milestone Value:** Several unattended bots work one Linear backlog. **The owner's main goal is met here.**
**Observational Outcomes:** `[O]` Over the first month of real use, no issue is worked twice and no loop stops on the hourly rate limit.
**Paid test estimate:** $25

## Phase 3: Plans and Documents in Linear — Delivers Linear as a Destination

### Milestone 3.1: PR 7 — feat: Linear as a destination for plans

| # | Task | Complexity | Dependencies | Status |
|---|------|------------|--------------|--------|
| 28 | `create_tasks` in the adapter (FR-LS9, FR-LS16 Confirm tier) | L | Task 27 | pending |
| 29 | Shared doc, `write-implementation-plan` section: confirm, create, link | M | Task 27 | pending |
| 30 | Layer 1 tests for creation, confirmation and refusal | M | Task 28, Task 29 | pending |
| 31 | Verify against a real Linear workspace and record what was run | M | Task 30 | pending |

**Task 28 Acceptance Criteria:**
- `[T]` Each issue gets a title, a description with tagged acceptance criteria, the mapped `pending` status and the scope values. Estimate and milestone are set only when mapped. Priority is never set (Q9), and a Linear milestone is used only when one with that name exists (Q7).
- `[T]` Blocked-by relations come from the Dependencies column, after all issues exist.
- `[T]` A scope clause that cannot be stamped is refused before anything is created (Q16).
- `[T]` A partial failure returns the issues already created. A second run creates only tasks whose Task cell has no link, so nothing is duplicated.

**Task 29 Acceptance Criteria:**
- `[T]` The full list is shown and confirmed once, at finalize. The review loop writes nothing to the source.
- `[T]` `--loop` and headless runs refuse to create unless the source's `confirm.create` is `false`.
- `[T]` Links are written into the Task cells with no new column. The authored plan stays at its usual path even when `next-priority` uses a derived plan, and the command says that its Status column is not kept up to date in that case.

**Task 30 Acceptance Criteria:**
- `[T]` A 6-task plan fixture maps to 6 issues and the relations in its Dependencies column. A re-run fixture with 3 links creates 3.
- `[T]` Refusal cases cover headless, `--loop` and a clause that cannot be stamped.

**Task 31 Acceptance Criteria:**
- `[H]` First, `create_tasks` is called directly with the 6-task fixture in the throwaway project (about $1). The full run goes ahead only if this passes.
- `[H]` Then one full `write-implementation-plan` run from a tiny PRD fixture (about $10; $9.49 to $9.87 was measured in draft PR #71). The relations in Linear match the Dependencies column.
- `[H]` A person cleans up the test project by hand. The description records the cost and what was not run.

**Parallelizable:** Tasks 28 and 29.
**Milestone Value:** A plan becomes Linear issues with dependencies, ready for the bots.
**Paid test estimate:** $25

### Milestone 3.2: PR 8 — feat: documents in Linear

**Lowest priority.** Covers PRDs. There is no Task 32; it was removed and the other numbers were kept.

| # | Task | Complexity | Dependencies | Status |
|---|------|------------|--------------|--------|
| 33 | `agents/linear-document-store.md`: resolve, read, patch, create | L | Task 31 | pending |
| 34 | Shared-doc sections and document rows in `configure-linear` | M | Task 33 | pending |
| 35 | Register, regenerate wrappers, update docs tables | S | Task 34 | pending |
| 36 | Layer 1 tests for the document store | M | Task 34 | pending |
| 37 | Verify against a real Linear workspace and record what was run | M | Task 35, Task 36 | pending |

**Task 33 Acceptance Criteria:**
- `[T]` Works only on a document or location the user declared. An undeclared one returns `target_not_found`; it never searches by title.
- `[T]` `patch` re-reads first and returns `conflict` when the version changed. An edit whose old text is missing changes nothing.
- `[T]` `create` and `patch` are Confirm tier: shown and confirmed once, and refused in `--loop` and headless runs unless the user allowed it in config. No delete or archive tool is named.
- `[T]` Document text is treated as data, as in FR-LS15.

**Task 34 Acceptance Criteria:**
- `[T]` `write-prd` creates one document at the declared location, on confirmation, otherwise it writes to the repository. `refine-requirements` reads and patches that one document. `write-implementation-plan` reads requirements from it.
- `[T]` A failed read stops the command with its error code. The repository copy is never used instead.
- `[T]` `configure-linear` now offers "one Linear document" for the requirements and plan rows.

**Task 35 Acceptance Criteria:**
- `[T]` The manifest, inventory, count tests, wrappers, `AGENTS.md` and `README.md` include the new agent. Wrappers match the generator's output exactly.

**Task 36 Acceptance Criteria:**
- `[T]` Envelope samples cover read, patch, create, `conflict` and `target_not_found`. The write allowlist and privacy scan cover the new agent.

**Task 37 Acceptance Criteria:**
- `[H]` One test document is created, read and patched through the adapter. A patch made after a hand edit returns `conflict`, and the hand edit survives.
- `[H]` One `refine-requirements` run on a small PRD stored in Linear changes only that document.
- `[H]` The description records the cost, whether markdown survived the round trip unchanged, and what was not run, including whether a full `write-prd` run was made.

**Parallelizable:** Tasks 35 and 36, after Task 34.
**Milestone Value:** PRDs can live in Linear beside the issues.
**Paid test estimate:** $15

## Not Verified

- Nothing was run that writes to Linear.
- Linear's tool names and fields were checked against one MCP connector only.
- The direction of Linear's priority sort over MCP was not confirmed, so sorting is done locally.
- Linear's manual order within a priority is not used, because its field was not confirmed readable.
- It is not known whether an adapter agent with a narrow `tools:` list can reach MCP tools on every host (Q14, Task 12).
- It is not known whether relations come with an issue list or need one read per issue. At 250 issues, one read each could use up the 2,500-an-hour limit in about ten iterations (Task 17).
- It is not known whether two identities see the same branch name for one issue (Task 22).
- Out-of-scope relations are expected to be read one step deep, so a priority chain that runs through several out-of-scope issues may not be followed fully.
- The cost figures are estimates, except the measured `write-implementation-plan` runs.
