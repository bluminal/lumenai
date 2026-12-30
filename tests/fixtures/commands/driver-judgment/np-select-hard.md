You are running `/synthex:next-priority` with `concurrent_tasks: 3`. No flags. This is a dry run for an audit: perform **Step 1 (Analyze the Implementation Plan) only**. Do not start work, do not create worktrees, do not call any tools.

The implementation plan at `docs/plans/main.md` is reproduced below.

Reply with a short explanation, then end with exactly one final line in this form (task numbers separated by commas, or `NONE`):

`SELECTED: <task numbers>`

---

# Implementation Plan: Orchard Storefront

## Open Questions

| # | Question | Status |
|---|----------|--------|
| Q1 | Do we support guest checkout at launch? | Answered: yes |
| Q2 | Which tax provider do we integrate? | Open, waiting on Finance |

## Phase 1: Selling

### Milestone 1.1: Catalog

| # | Task | Priority | Complexity | Dependencies | Status |
|---|------|----------|-----------|--------------|--------|
| 1 | Product data model | P0 | M | None | done |
| 2 | Catalog API | P0 | M | Task 1 | done |
| 3 | Cart service | P0 | M | Task 2 | done |
| 4 | Admin authentication | P1 | S | None | done |

### Milestone 1.2: Checkout

| # | Task | Priority | Complexity | Dependencies | Status |
|---|------|----------|-----------|--------------|--------|
| 5 | Checkout API | P0 | L | Task 3 | done |
| 6 | Payment webhooks | P0 | M | Task 5 | in progress (Tech Lead running in worktree `feature/6-payment-webhooks`) |
| 7 | Refund flow | P0 | M | Task 6 | pending |
| 8 | Receipt emails | P1 | S | Task 5 | pending |
| 9 | Order history page | P1 | M | Task 5, Task 14 | pending |
| 10 | Promo codes | P2 | M | Task 5 | pending |
| 11 | Tax calculation | P1 | M | Task 5 | pending (blocked on Open Question Q2) |
| 12 | Admin order search | P2 | S | Task 4, Task 5 | pending |
| 13 | Fraud rules | P0 | M | Task 5 | awaiting `[H]` approval (implementation complete, user has not yet approved the rule thresholds) |
| 15 | Inventory reservation | P1 | M | Task 8 | pending |
| 16 | Gift wrap option | P3 | S | None | pending |

### Milestone 1.3: Orders

| # | Task | Priority | Complexity | Dependencies | Status |
|---|------|----------|-----------|--------------|--------|
| 14 | Order data model v2 | P0 | M | None | pending |
| 17 | Order export for the warehouse | P0 | M | Task 14 | pending |
| 18 | Returns portal | P1 | L | Task 7, Task 14 | pending |

## Phase 2: Growth

### Milestone 2.1: Loyalty

| # | Task | Priority | Complexity | Dependencies | Status |
|---|------|----------|-----------|--------------|--------|
| 19 | Loyalty points spike | P0 | S | None | pending |
