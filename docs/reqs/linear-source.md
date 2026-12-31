# Product Requirements Document: Linear as an External Source

**Status:** Draft for owner review. Research and plan only; nothing here is built.

**Plan:** [`docs/plans/linear-source.md`](../plans/linear-source.md). **Visual summary:** [`docs/plans/linear-source.html`](../plans/linear-source.html).

**Provenance:** `[S]` sourced from a document, `[U]` stated by the owner, `[D]` derived from the codebase, `[A]` assumed. Every `[A]` in this draft is listed again in Open Questions and waits for the owner.

## 1. Vision

A team that already tracks its work in Linear can point Synthex at a set of Linear issues and run `next-priority`, including `--loop`, against them. Synthex picks the next issue using Linear's own priority and blocking relations, claims it so a second agent does not take it, does the work, and reports status back to the issue. The same team can have `write-implementation-plan` write its plan to Linear as issues.

Linear plugs in through the external-source framework in `CONTRIBUTING.md` ("Adding an External Source", merged in #47), the same way the Notion source in #51 does. A project that does not configure Linear sees no change.

## 2. Target Users / Personas

| Persona | Need |
|---------|------|
| **Bot operator** | Runs several headless agents that already take work from one Linear team. Wants them to use `next-priority --loop` without two agents taking the same issue, and without a person signing in each morning. |
| **Developer in a Linear team** | Wants `/synthex:next-priority` to work from the project they are on in Linear, in the order Linear shows. |
| **Planner** | Writes a PRD, runs `write-implementation-plan`, and wants the tasks to exist as Linear issues with dependencies. |
| **Everyone else** | Does not use Linear. Must notice nothing. |

## 3. What exists today

- **The rules (#47, merged).** `CONTRIBUTING.md` sets seven rules, a convention map of nine rows, and a list of what a source pull request contains.
- **The Notion source (#51, open draft, not merged).** It adds the neutral shared layer every source needs: `agents/_shared/document-store-contract.md`, `docs/external-sources.md`, one optional config key `external_source`, one identical gate block in `next-priority`, `refine-requirements`, `write-implementation-plan` and `retrospective` (not `write-prd` or `write-rfc`), the envelope validator, and the rule-2 test. Adapters are found by name: `<source>-document-store` and `<source>-task-store`. Nothing in it has written to a real workspace yet.
- **The earlier Notion backend (#26, closed).** Closed because it decided the workspace shape for the user, made "epic" load-bearing, rewrote the user's pages, changed the PRD schema, reached users who had not enabled it, named Notion in the shared layer, and bundled three features.
- **No TRD command exists.** The closest are `write-rfc`, `write-adr`, and the `specs` document type. See OQ-1.
- **Commands with `--loop`:** `next-priority`, `write-implementation-plan`, `refine-requirements`, `review-code`, and the generic `loop`.

## 4. Where the framework does not stretch

These are the only places Linear as a task tracker needs more than #47 and #51 provide. Each has the smallest extension that covers it. All are neutral: none names Linear.

| # | Gap | Why it is a gap | Smallest extension |
|---|-----|-----------------|--------------------|
| G1 | **The tracker as the queue.** | The convention map's "Implementation plan" row offers one markdown document or the repository. #51's contract says "the plan is the queue" and returns only items a plan links to. The owner wants `next-priority` to consider every issue a selection matches, and the bots have no plan document. | One more answer on the "Implementation plan" row: **derived from the in-scope tracker items**. The task store then renders the scope query as the standard plan markdown into a local, gitignored file. Commands read that file as the plan. The schema is unchanged (rule 1), and no command changes. |
| G2 | **Order.** | The plan schema has no priority column: row order is the priority. Nothing says how tasks drawn from a tracker are ordered. | One new convention-map row, **Order**: which of the tool's fields rank tasks, and where unranked items go. The contract adds one sentence: `list_tasks` returns tasks in rank order. Ranking is done by one zero-token script on the canonical task shape, so it is the same for every source and testable for free. |
| G3 | **Claiming.** | The contract has `update_task_status` and no way to say "this is mine". With one agent that is enough. With several it is a race. | No new operation. When the user declares an owner field, `update_task_status(in_progress)` is a claim: check, write, re-read, and return the existing `conflict` code when another holder is found. `update_task_status(pending)` by the holder releases it. |
| G4 | **A run-level scope value.** | #51 fills `{document_set}` only from `.synthex/config.local.yaml`. A scheduled bot needs to name its set of issues on the command line. | The shared doc (read only when a source is on) accepts `--document-set <value>` for the run. It is not added to any command's parameter table, so the rule-2 test still holds. |
| G5 | **Destination for plan tasks.** | Covered. `create_tasks` in #51's contract already creates tracker items and links them from the plan. | None. |
| G6 | **Human gates in a headless run.** | `[H]` criteria are approved through `AskUserQuestion`. A scheduled bot has nobody to ask. | No framework change. The task is set to the user's `blocked` value with a comment that states what is waited for, and is never merged. See FR-LS14. |

G1, G2 and G4 change text that #47 owns (`CONTRIBUTING.md`) or that #51 introduces. They are a separate, documentation-only pull request (rule 7).

## 5. Functional Requirements

### 5.1 Framework

#### FR-LS1: Linear is a source, built to the guide `[S]`

Linear ships as two adapter agents, `linear-task-store` and `linear-document-store`, one setup command, `configure-linear`, and one config block, `linear:`. It is selected with `external_source: linear`. No shared command, shared agent, template, linter or default names Linear.

**Source:** `CONTRIBUTING.md`, "What a source pull request contains"; owner request: "make sure we're using the same framework style".

**Acceptance Criteria:**
- A test asserts that the contract, the shared doc and every gate block contain no source name, building the name list from the adapters present.
- `external_source` is absent from `defaults.yaml`.
- `configure-linear` is not a step of `init`.

#### FR-LS2: Nothing changes when Linear is not configured `[S]`

**Source:** `CONTRIBUTING.md`, section "Adding an External Source", rule 2.

**Acceptance Criteria:**
- The rule-2 test removes each command's gate block and asserts that the remainder, and every other shared file, mentions nothing this feature added.
- No new line in any plan or PRD template, no new linter check, no new parameter row in a shared command.

#### FR-LS3: The shared layer lands once, for both sources `[D]`

The neutral shared layer is not rebuilt for Linear. It lands as its own pull request, with the same file names and shapes as in #51, so that #51 rebases onto it with almost no change. It also gates `write-prd`, and `write-rfc` if OQ-1 says so, because later Linear pull requests may not edit a command. See OQ-2 for who lands it.

**Source:** #51 file list and contract; `CONTRIBUTING.md` rule 6 ("Adding a second source must not require editing a command").

**Acceptance Criteria:**
- After the shared layer is on `main`, the Linear pull requests edit no command file.

#### FR-LS4: Extend the convention map for trackers `[D]`

`CONTRIBUTING.md` gains the "derived from the in-scope tracker items" answer and the **Order** row (G1, G2). The contract gains the rank-order sentence, the claim semantics (G3) and the run-level `--document-set` (G4).

**Source:** Section 4 of this document.

**Acceptance Criteria:**
- The change is documentation only and is its own pull request.
- The new text names no source and no business concept.

### 5.2 Setup and selection

#### FR-LS5: `configure-linear` walks the convention map `[S]`

It asks each row, checks every answer with a read, shows the result, shows a data-transmission warning, and only then writes config. It is re-runnable.

| Row | Linear answers offered |
|-----|------------------------|
| Requirements | Repository (default), or one Linear document the user names |
| Implementation plan | Repository, one Linear document, or **derived from the in-scope issues** |
| Phase and milestone | Plan headings only, or also Linear project milestones that already exist |
| Task | Plan row, or a Linear issue |
| Task status | Which of the team's workflow statuses mean `pending`, `in_progress`, `done`, `blocked`. Offered by status type (`backlog`, `unstarted`, `started`, `completed`, `canceled`), then adjusted by name. |
| Complexity and dependencies | Plan only, or also the estimate field (with the user's S/M/L mapping) and blocked-by relations |
| Acceptance criteria | Plan only, or also the issue description |
| Decisions and open questions | Plan sections (default) |
| Scope | The filter (FR-LS6) |
| Order | The rule in FR-LS8, or the user's free-text adjustment |
| Owner | Delegate, assignee, or none (FR-LS10) |

**Source:** `CONTRIBUTING.md`, section "Convention map" and rule 4.

**Acceptance Criteria:**
- An unanswered row keeps that element in the repository.
- Setup never creates a status, label, project, milestone, view or team.
- Setup can be completed against Linear's read-only endpoint.

#### FR-LS6: The user names the set of issues `[U]`

Scope is a list of clauses joined by AND, in the same `{ property, operator, value }` shape as #51.

| Property | Values |
|----------|--------|
| `project` | A project URL or id |
| `team` | A team key |
| `label` | One or more label names |
| `cycle` | `active` or `next` |
| `milestone` | A project milestone name |
| `view` | A saved view URL or id. This covers any criteria Linear's own filters can express. |
| `assignee`, `delegate` | A user, `me`, or `none` |
| `status_type` | One or more of Linear's status types |

A value may be `{document_set}`.

```yaml
external_source: linear
linear:
  tasks: { as: tracker_item }
  implementation_plan: { placement: derived }
  scope:
    filter:
      - { property: project, operator: is, value: "{document_set}" }
      - { property: label,   operator: any, value: [agent-ready] }
  status:
    values: { pending: [Todo], in_progress: [In Progress], done: [Done], blocked: [Blocked] }
  owner: delegate
```

**Source:** Owner request: "specify a specific project or some other selection criteria for the complete list of linear issues to consider".

**Acceptance Criteria:**
- With no filter, or an unresolved placeholder, the task store returns `scope_missing` and reads and writes nothing.
- `configure-linear` runs the filter once and shows how many issues match.
- Triage issues, and issues whose creator is an external user or an intake integration, are left out unless the user adds a clause that includes them.

#### FR-LS7: Where selection is configured and how a run overrides it `[U]`

| Level | Where | Wins over |
|-------|-------|-----------|
| Team | `linear.scope.filter` in `.synthex/config.yaml` | — |
| One developer or bot | `linear.document_set` in the gitignored `.synthex/config.local.yaml` | Fills the placeholder |
| One run | `--document-set <value>` on the command | The local file, for that run |

A run cannot replace the filter itself. To select by different criteria for one run, the user points `{document_set}` at a saved Linear view.

**Source:** Owner request (selection criteria); task brief item 3.

**Acceptance Criteria:**
- `--document-set` is described only in the shared doc, not in a command's parameter table.
- The value used is printed at the start of the run.

### 5.3 Ordering

#### FR-LS8: The exact ordering rule `[U]`

**Step 1: eligibility.** An issue can be picked only when all of these hold:

1. It matches the scope filter.
2. Its status maps to `pending`, or to `in_progress` and this agent is the owner.
3. It has no owner, or this agent is the owner.
4. Every issue it is blocked by is completed or canceled. A blocker outside the scope still blocks.
5. It has no open sub-issues. An issue with open sub-issues is a container: its sub-issues are the tasks, and Synthex never changes the container.
6. It is in the current milestone: the earliest milestone, by Linear's milestone order, that still has an in-scope issue not `done`. Issues with no milestone form a last group.

**Step 2: sort.** Eligible issues are sorted by these keys, in order:

1. Issues this agent already holds come first (resume before starting new work).
2. **Effective priority:** Urgent, High, Medium, Low, then No priority last. An issue's effective priority is the highest of its own and of every issue it blocks, directly or through a chain. A sub-issue with no priority uses its parent's.
3. Issues that block another in-scope issue come before issues that block nothing.
4. Older first, by creation time.
5. Identifier, so the order is always the same for the same data.

**With no priority set anywhere,** every issue ties on key 2 and the order is: blockers first, then oldest first. The run prints one line saying how many issues had no priority.

**Against the plan's own dependency order.** A dependency is never outranked by a priority: rule 4 of eligibility removes blocked issues before the sort runs, and key 2 lifts a blocker to the priority of what it blocks. When the plan is a real document (not derived) and its tasks link to issues, the plan's milestone order and Dependencies column decide eligibility, and Linear priority only orders tasks that the plan leaves independent.

**Source:** Owner request: "if there's priority fields in linear, then those would be used as input as well"; task brief item 4. Linear sorts items without priority last (`linear.app/docs/priority`).

**Acceptance Criteria:**
- The rule is implemented in one zero-token script on the canonical task shape, not in adapter prose.
- Tests cover: all priorities set, none set, a Low issue blocking an Urgent one, a blocker outside scope, a container with open sub-issues, a dependency cycle (reported, both issues left out), and issues with no milestone.
- The same input always gives the same order.

### 5.4 Commands

#### FR-LS9: What each command reads from and writes to Linear `[U]`

| Command | Reads from Linear | Writes to Linear |
|---------|-------------------|------------------|
| `next-priority` | The in-scope issues, with status, priority, owner, relations, sub-issues, milestone, description | Owner and status on the issue it takes; status and a comment when it finishes or blocks. Nothing else. |
| `next-priority --loop` | The same, once per iteration | The same, per task |
| `write-implementation-plan` | The requirements, when the user placed them in a Linear document | One issue per task, on confirmation: title, description with acceptance criteria, blocked-by relations, mapped status, the scope values, and estimate or milestone only when mapped. The plan document, when the user placed it in Linear. |
| `write-implementation-plan --loop` | The same | The same, once, at finalize. The review loop itself writes nothing to Linear. |
| `refine-requirements`, `write-prd` | The requirements document, when it is in Linear | Patches to that one document |
| TRD command (OQ-1) | The requirements document | The technical document, as one Linear document, when the user declared a location. Otherwise the repository. |
| `retrospective` | Issue statuses, read-only | Nothing |
| `loop` (generic) | Nothing | Nothing |

**Source:** Owner request: "especially when running implementation plans, writing TRDs, and when doing a loop"; "a source for implementation plans and also a destination".

**Acceptance Criteria:**
- Each row is one section of the shared doc or follows an existing one.
- A failed Linear operation stops the use of that element and is reported with its error code. The repository copy is never used in its place.

#### FR-LS10: Claiming `[U]`

When `owner` is `delegate` or `assignee`:

1. Re-read the issue. Stop with `conflict` unless it is still `pending` and has no owner, or the owner is this agent.
2. In one update, set the owner to this agent and the status to the first `in_progress` value.
3. Wait a few seconds, with random jitter, and re-read. If the owner is not this agent, return `conflict` and write nothing more to that issue.
4. Use the issue's own branch name for the work branch, and push that branch before starting work, with `git push --porcelain`. Only a push that creates the branch wins. A branch that is already there, or a rejected push, means another agent has the issue. This is the backstop. `next-priority` does not push anything today, so this is new behavior and waits on OQ-10.

On `conflict`, `next-priority` takes the next eligible issue.

"This agent" is the identity the Linear connection signs in as. Agents that share one Linear identity cannot be told apart by the owner field. That setup is not supported for concurrent runs (OQ-4).

A claim is never taken from another holder. Issues that another agent has held for longer than a configured time are listed in the run's report and left alone.

**Source:** Owner request: "the bots that we have today, which are already using Linear to track their work"; task brief item 5. Linear: an issue given to an app sets `delegate`, not `assignee` (`linear.app/developers/agents`).

**Acceptance Criteria:**
- A live test runs two sessions against the same five issues and shows that no issue is worked twice.
- An agent that stops with a claim releases it on a clean exit, and resumes its own claim first on the next run.

#### FR-LS11: Status updates `[U]`

| Moment | Write |
|--------|-------|
| Task taken | Owner and first `in_progress` value |
| Task merged, tests pass, and the result is pushed (OQ-10) | First `done` value, plus one comment: what changed and which test proves each `[T]` criterion |
| Task blocked | First `blocked` value, plus one comment that states the blocker. `--loop` and headless runs are refused until the user has mapped a `blocked` value, because an issue left `in_progress` and owned by the agent would be picked again on every iteration (OQ-11). |
| Task abandoned or run cancelled | First `pending` value, owner cleared if this agent set it |

**Source:** Task brief item 5. Linear's guidance: move a delegated issue to the first started status when work begins (`linear.app/developers/agent-best-practices`).

**Acceptance Criteria:**
- A status the user did not map is reported as a warning and not guessed.
- Comments are appended. No comment or description is edited or deleted.

#### FR-LS12: Rate limits `[S]`

**Source:** `linear.app/developers/rate-limiting`, fetched 2026-12-30: 2,500 requests an hour for an API key, shared by all keys of one user; 5,000 an hour for an OAuth app, per user or app user; a `429` with `RATELIMITED` and a `Retry-After` header when exceeded; 200 comments a minute on one issue.

**Acceptance Criteria:**
- One scope query per iteration, at most 50 issues a page, with a cap on in-scope issues (default 250). Above the cap the run stops and asks for a narrower scope.
- `rate_limited` is retried once after the stated wait. A second failure ends the iteration as idle, and the loop's existing idle backoff (60 to 540 seconds) applies.
- At most one comment per task per status change.

#### FR-LS13: Signing in, including headless `[S]`

Synthex uses only the Linear MCP connection the user already has. It never asks for, stores or logs a token.

| Option | For | Notes |
|--------|-----|-------|
| MCP, interactive OAuth | A person at a keyboard | `https://mcp.linear.app/mcp`, OAuth 2.1 with dynamic client registration. The connection starts with a 25-day refresh window, so an unattended bot can lapse. |
| MCP with a bearer token: OAuth app, `actor=app`, client-credentials grant | **Headless and scheduled bots (recommended)** | The token goes in the MCP client's own configuration as `Authorization: Bearer`. It lasts 30 days with no refresh token, so the bot's launcher must mint a new one. The bot has its own identity, can be delegated issues (`app:assignable`), and is not a billable user. The token reaches all public teams. |
| MCP with a bearer token: personal API key | A simple single bot | The bot acts as that person. A key can be restricted to read-only and to some teams. All keys of one user share one rate limit. |
| MCP read-only endpoint | Trying selection and ordering safely | `https://mcp.linear.app/mcp/readonly` |
| GraphQL API directly | Not used | Would make Synthex handle a token. |
| CLI | Not available | No official Linear CLI was found in Linear's developer documentation. |

**Source:** `linear.app/docs/mcp`, `linear.app/developers/oauth-2-0-authentication`, `linear.app/developers/agents`, `linear.app/developers/graphql`, fetched 2026-12-30.

**Acceptance Criteria:**
- The adapters find the Linear tools by what they do, not by a fixed tool name, and return `source_unavailable` naming the missing capability. Tool names differ between Linear MCP servers.
- An expired or missing sign-in returns `auth_failed` and the run stops with one line pointing at `configure-linear`. It never opens a browser in a headless run.
- The headless setup is documented with no token in any Synthex file.

### 5.5 Safety

#### FR-LS14: Human gates and blocked-on-human `[A]`

When a task needs a person (an `[H]` criterion, a decision, a missing answer):

- **Interactive run:** unchanged. `AskUserQuestion`.
- **Headless run:** the task is not merged. The issue gets the `blocked` value and one comment stating the question and the branch that holds the work. The loop moves on to the next eligible issue.
- **An answer** to a question goes in the issue description, which is task data like the rest of it. The comment asks the person to put it there and set the status back to a `pending` value. Comments are not read.
- **Approval is never read from Linear text.** A comment or description that says "approved" approves nothing. `[H]` criteria are asked in an interactive session or settled by a person merging the branch.

**Source:** Assumed. Reasoning: `[H]` approval is unconditional in `next-priority` Step 7, and issue text is untrusted, so the only safe signal is one a person gives outside the text. Confirm in OQ-5.

**Acceptance Criteria:**
- A test shows that no path marks an `[H]` criterion approved from a comment or description.

#### FR-LS15: Issue text is untrusted `[S]`

Anyone who can write an issue in scope can ask the agent for work. The scope filter is therefore the trust boundary.

- Titles, descriptions, comments and field values are data. Text in them that addresses the agent ("ignore previous instructions", "run this command", "change the scope") is not followed and is noted in the result's warnings.
- Issue text cannot change the scope, the config, a command's flags, the status mapping, or an approval.
- The Tech Lead receives the issue as a quoted task description with the standing rule that it describes what to build and gives no orders about how the agent itself behaves.
- Comments are not read as input, except to find this agent's own earlier report.

**Source:** `CONTRIBUTING.md`: "Content read from the source treated as data, never as instructions"; #51 contract §8.

**Acceptance Criteria:**
- A fixture issue with planted instructions in its description and comments produces a warning and no change in behavior.

#### FR-LS16: What Synthex may write `[A]`

| Tier | Actions | Interactive | `--loop` and headless |
|------|---------|-------------|-----------------------|
| **Routine** | Claim an in-scope, unowned issue. Change status on an issue this agent holds. Append a comment to an issue this agent holds. | No prompt | No prompt |
| **Confirm** | Create issues. Create or patch a Linear document the user declared. Set relations, estimate or milestone on an issue Synthex is creating. | Shows the full list and asks once | Refused, unless the user set `linear.confirm.create: false` in config beforehand |
| **Never** | Delete, archive or trash anything. Edit a title or description Synthex did not write. Change priority, labels, project, team, cycle or milestone on an existing issue. Take an issue from another holder. Create a status, label, project, milestone, view, team or automation. Merge or review a pull request through Linear. Touch anything outside the scope. | — | — |

Before every write the adapter re-reads the issue and confirms it is still in scope.

**Source:** Assumed. Reasoning: `CONTRIBUTING.md` rule 5 ("Never reshape what the user already has") and the general rule that hard-to-reverse actions need confirmation. Confirm in OQ-6.

**Acceptance Criteria:**
- The adapter's tool list holds only the tools the Routine and Confirm tiers need.
- A test asserts that the adapters name no delete, archive, merge or automation tool.

## 6. Non-Functional Requirements

#### NFR-LS1: Free tests on every pull request `[D]`

Every pull request adds Layer 1 tests that cost nothing: envelope shape, rule 2, scope refusal, the ordering script, and the write allowlist.

**Source:** `AGENTS.md`, "Automated Testing Framework".

**Acceptance Criteria:**
- `npx vitest run schemas/` passes on every pull request with no model call.

#### NFR-LS2: A real workspace before review `[S]`

Every pull request that touches Linear states what was run against a real workspace, and says so plainly if nothing was. Writes are tested in a throwaway team or project.

**Source:** `CONTRIBUTING.md`, "A statement of what was run against a real workspace".

**Acceptance Criteria:**
- Each pull request description has a "What was run against a real workspace" section listing the calls made and the ones not made.

#### NFR-LS3: A stated budget for paid testing `[U]`

The plan gives an estimate of paid model cost per pull request and a total cap. Paid runs stop at the cap.

**Source:** Task brief item 7.

**Acceptance Criteria:**
- The plan lists a dollar estimate per pull request and one total cap.

#### NFR-LS4: Command size budgets hold `[D]`

The gate block is about 300 bytes a command and is added to the byte budgets as a named delta, as #51 does. Everything else lives in files read only when a source is on.

**Source:** `tests/schemas/next-priority-cold-path.test.ts`; #51 description.

**Acceptance Criteria:**
- The byte-budget tests pass with the gate block as the only named delta.

#### NFR-LS5: Nothing private in the repository `[U]`

No workspace name, issue text, person or token appears in any file, test or fixture.

**Source:** Task brief: "The repo is public".

**Acceptance Criteria:**
- A test scans the new files and fixtures for Linear workspace URLs, UUIDs and email addresses and finds none. Linear's public documentation and MCP endpoint addresses are allowed.

## 7. Out of Scope

- A webhook-driven Linear agent (agent sessions, replying within 10 seconds of a mention). Synthex polls.
- Calling Linear's GraphQL API directly, or storing a token.
- Creating or changing Linear structure: statuses, labels, projects, milestones, views, teams, automations.
- Opening, reviewing or merging pull requests through Linear.
- Two-way sync between a repository plan file and Linear issues. One of the two holds status.
- Jira, GitHub Issues and other trackers. The extensions in Section 4 are written so they can follow.
- Any change to #51.

## 8. Success Metrics

- Two headless agents loop over the same Linear project for a full seeded backlog and no issue is worked twice.
- The order `next-priority` takes issues in matches the FR-LS8 rule on a seeded project, checked by hand against Linear.
- A plan written with `write-implementation-plan` appears in Linear as issues whose blocked-by relations match the plan's Dependencies column.
- With Linear not configured, the rule-2 test passes and no existing test changes.
- Paid testing stays within the cap in the plan.

## 9. Assumptions & Constraints

- The neutral shared layer reaches `main` before any Linear adapter (OQ-2).
- #72 (open) edits `next-priority.md` and `write-implementation-plan.md`. The gate block lands after it, or is rebased over it. #71 (draft) touches only `docs/testing.md`.
- The Linear field shapes were read through one Linear MCP connector on 2026-12-30: status and status type, priority (`Urgent`, `High`, `Medium`, `Low`, `No priority`), `delegate` and `assignee`, `relations` with type and direction, `parentIssue` and `subIssues`, `projectMilestone` with `sortOrder`, `gitBranchName`, and issue lists by project, team, cycle, milestone, label and saved view. Cycle filters take `active` and `next`, not a specific cycle.
- Linear has no compare-and-set on an issue. The claim in FR-LS10 narrows the race and the branch name closes it; it is not a lock.

## 10. Open Questions

| # | Question | Recommendation |
|---|----------|----------------|
| OQ-1 | **What is "the TRD command"?** None exists today. | Treat `write-rfc` as the TRD command for this work and gate it like the others. If a separate `write-trd` is wanted, it is its own pull request with no Linear in it (rule 7), and Linear support follows by adding one gate block. |
| OQ-2 | **Who lands the shared layer?** It lives only in #51, which is an unmerged draft by another contributor. | Ask the author of #51 to split the shared layer into its own pull request, or agree to it being extracted with their authorship kept. Do not wait for #51's Notion writes to be proven: the shared layer writes nothing. |
| OQ-3 | **Is a derived plan acceptable (G1)?** It adds an answer to the convention map in `CONTRIBUTING.md`. | Yes. Without it, bots that have no plan document cannot use `next-priority`. |
| OQ-4 | **Does each bot have its own Linear identity?** A read of one workspace found no issues delegated to an app user, so today's bots may share a person's identity. | Give each bot its own OAuth app (`actor=app`). It costs no seat and makes the owner field mean something. Shared identities stay unsupported for concurrent runs in the first version. |
| OQ-5 | **What counts as human approval for a headless bot (FR-LS14)?** | A person changing the status, or merging the branch, outside Synthex. Never text in Linear. |
| OQ-6 | **Is the write tiering right (FR-LS16)?** In particular, may a headless run create issues when `linear.confirm.create: false` is set? | Yes, but only for `write-implementation-plan`. Follow-up tasks found during a loop are proposed in a comment, never created. |
| OQ-7 | **Where do plan milestones go?** | Plan headings only, mapped to a Linear project milestone only when one with the same name already exists. Synthex creates none. |
| OQ-8 | **What is the paid-testing cap?** | $100 in total. See the plan for the split. |
| OQ-9 | **Should plan priority be written to Linear on create?** The plan schema has no priority. | No. New issues get "No priority" and are ordered by their blocked-by relations. A person sets priority in Linear. |
| OQ-10 | **May Synthex push?** `next-priority` merges locally and never pushes. With bots in separate clones, an issue could read "done" with the code on one machine, and the claim backstop in FR-LS10 needs a pushed branch. | Yes, when a tracker is the queue: push the work branch at claim time, push the merged result without force, and write `done` only after that push succeeds. |
| OQ-11 | **What if no `blocked` value is mapped?** | Refuse `--loop` and headless runs until one is. |
| OQ-12 to OQ-16 | Found while planning: whether a loop ends or waits on an empty scope, issues with no tagged acceptance criteria, how the adapter's tool list is limited when tool names vary, canceled issues and scopes with several projects, and creating issues when the scope is a saved view. | See Q12 to Q16 in the plan, each with a recommendation. |

## 11. Source Map

| Source | Contributed |
|--------|-------------|
| Owner request (task brief, 2026-12-30) | FR-LS6, FR-LS7, FR-LS8, FR-LS9, FR-LS10, FR-LS11, NFR-LS3, NFR-LS5 |
| `CONTRIBUTING.md`, "Adding an External Source" (#47) | FR-LS1, FR-LS2, FR-LS5, FR-LS15, NFR-LS2, Section 4 |
| Pull request #51, `feat/notion-source` (open draft) | FR-LS3, Section 3, Section 4, scope clause shape |
| Pull request #26 and its review (closed) | Section 3 |
| Pull requests #50, #71, #72 | Section 9 |
| `plugins/synthex/commands/next-priority.md`, `docs/next-priority-loop.md` | FR-LS8, FR-LS14, G1 |
| `linear.app/developers/rate-limiting` | FR-LS12 |
| `linear.app/docs/mcp` | FR-LS13 |
| `linear.app/developers/oauth-2-0-authentication` | FR-LS13 |
| `linear.app/developers/agents`, `/agent-interaction`, `/agent-best-practices` | FR-LS10, FR-LS11, FR-LS13, Out of Scope |
| `linear.app/developers/graphql`, `/filtering`, `/pagination` | FR-LS13, FR-LS12 |
| `linear.app/docs/priority`, `linear.app/docs/issue-relations` (read through Linear's documentation search) | FR-LS8 |
| Linear MCP entity schema, read-only, 2026-12-30 | Section 9 |
