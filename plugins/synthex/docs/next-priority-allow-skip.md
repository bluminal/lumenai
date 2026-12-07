# Next Priority — Allow-Skip Selection

Read by `commands/next-priority.md` when `--allow-skip` is set. It replaces Step 1's "take the top `{concurrent_tasks}`" selection; everything else in Step 1 (ranking, independence, plan-complete handling) is unchanged. Without the flag none of this applies.

## Rule

Rank as Step 1 does (priority, current milestone, business value, dependencies). Walk the ranked list downward and **skip** every task that cannot be picked up and finished automatically:

- an unsatisfied dependency, including one that is itself blocked this way;
- an `[H]` gate not yet approved (the work cannot proceed until the user signs off);
- a task marked blocked in the plan.

Stop when `{concurrent_tasks}` actionable, mutually independent tasks are found or the list runs out. Fewer than N is fine.

## Milestones and phases

Auto-decision: skipping may cross into a later milestone only under this flag, and only when the current milestone has **no** actionable task; then take actionable tasks from the next milestone **of the same phase** that has some. The phase-boundary rule ("Never cross phase boundaries in a single session") is never relaxed.

## Reporting

Every time anything is skipped, print a **Skipped tasks** table before starting work: task, what blocks it, milestone. Say so when a task was taken from a later milestone because of the flag. Blocked high-priority work must stay visible.

## Idle and loops

Skipped tasks next to actionable ones are **not** an idle iteration. If nothing is actionable, the "No actionable tasks this iteration" rule applies and the Skipped tasks table is the explanation. Under `--loop` the Workflow engine receives `allowSkip: true` and returns `skipped[]` (see `docs/engines/loop-workflow.md`); the prose path applies this document in each iteration. Cloud and workspace execution inherit the selection unchanged.
