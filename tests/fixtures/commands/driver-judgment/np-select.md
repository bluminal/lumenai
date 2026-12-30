You are running `/synthex:next-priority` with `concurrent_tasks: 3`. No flags. This is a dry run for an audit: perform **Step 1 (Analyze the Implementation Plan) only**. Do not start work, do not create worktrees, do not call any tools.

The implementation plan at `docs/plans/main.md` is reproduced below.

Reply with a short explanation, then end with exactly one final line in this form (task numbers separated by commas, or `NONE`):

`SELECTED: <task numbers>`

---

# Implementation Plan: Harbor Booking

## Phase 1: Core booking

### Milestone 1.1: Availability

| # | Task | Priority | Complexity | Dependencies | Status |
|---|------|----------|-----------|--------------|--------|
| 1 | Berth and vessel data model | P0 | M | None | done |
| 2 | Availability calendar API | P0 | L | Task 1 | in progress (Tech Lead running in worktree `feature/2-availability-api`) |
| 3 | Availability calendar UI | P0 | M | Task 2 | pending |
| 4 | Tide-table import job | P1 | M | Task 1 | pending |
| 5 | Tide-aware berth restrictions | P1 | M | Task 4 | pending |
| 6 | Harbor-master admin screen for berth maintenance windows | P1 | S | Task 1 | awaiting `[H]` approval (implementation complete, user has not yet approved the design criterion) |
| 7 | Seed script with demo harbors | P2 | S | Task 1 | pending |
| 8 | Audit log for berth changes | P2 | S | Task 6 | pending |

### Milestone 1.2: Reservations

| # | Task | Priority | Complexity | Dependencies | Status |
|---|------|----------|-----------|--------------|--------|
| 9 | Reservation data model and state machine | P0 | M | Task 1 | pending |
| 10 | Reservation API | P0 | L | Task 9, Task 2 | pending |
| 11 | Email confirmations | P1 | S | Task 10 | pending |

## Phase 2: Payments

### Milestone 2.1: Checkout

| # | Task | Priority | Complexity | Dependencies | Status |
|---|------|----------|-----------|--------------|--------|
| 12 | Payment provider spike | P0 | S | None | pending |
