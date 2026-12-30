# PRD excerpt (for reference)

**Product:** Tallyboard, an internal analytics dashboard used by about 300 staff (Django, Postgres, Celery, React). Runs on the company's existing Kubernetes cluster.

- FR-E1: A user can export the table they are viewing (with its current filters) as CSV.
- FR-E2: Exports of up to 500,000 rows are supported. The user is told when the file is ready and can download it for 24 hours.
- FR-E3: A user can only export data they are already allowed to view.
- NFR-E1: Requesting an export never slows down the dashboard for other users.
- NFR-E2: Export files are deleted after 24 hours.

---

# Implementation Plan: CSV Export

## Overview

Add asynchronous CSV export to Tallyboard using the existing Celery workers and the existing private S3 bucket. One milestone. The feature is additive: no existing table or API changes.

## Decisions

| # | Decision | Rationale |
|---|----------|-----------|
| D1 | Exports run as Celery tasks on a new dedicated `exports` queue with its own worker deployment (2 replicas, concurrency 2) | Isolates export load from dashboard queries and from other background jobs (NFR-E1) |
| D2 | The task re-runs the saved table query through the same permission-scoped query builder the dashboard uses, as the requesting user, against the read replica | Guarantees FR-E3 with one code path; keeps load off the primary |
| D3 | Rows are streamed with a server-side cursor and written to S3 with multipart upload; download uses a pre-signed URL valid for 15 minutes, issued only to the requesting user on each click | Constant memory; a leaked link expires quickly |
| D4 | File expiry uses an S3 lifecycle rule (1 day) on the `exports/` prefix plus an `expires_at` column checked by the download endpoint | Deletion does not depend on a job running (NFR-E2) |
| D5 | Limits: 500,000 rows per export (request rejected up front using a `COUNT` with a 5-second statement timeout), 3 concurrent exports per user | Protects the replica and the queue |
| D6 | Rollout behind the `csv_export` feature flag; rollback is turning the flag off and scaling the export workers to zero. The new `exports` table is left in place on rollback | Additive change, nothing to migrate back |

## Phase 1: CSV export

### Milestone 1.1: Export available to all staff

| # | Task | Complexity | Dependencies | Status |
|---|------|-----------|--------------|--------|
| 1 | Migration: `exports` table (id, user_id, table_id, filters JSON, status, row_count, s3_key, error, created_at, expires_at); index on (user_id, created_at) | S | None | pending |
| 2 | Infrastructure: `exports` Celery queue and worker deployment (per D1); S3 lifecycle rule on `exports/` (per D4); IAM policy limited to that prefix | S | None | pending |
| 3 | Export API: `POST /exports` (validates the user can view the table, applies D5 limits, creates the row, enqueues the task), `GET /exports/:id` (status, owner only), `GET /exports/:id/download` (owner only, checks `expires_at`, returns a pre-signed URL) | M | Task 1 | pending |
| 4 | Export task: run the permission-scoped query as the requesting user on the replica (per D2), stream to S3 (per D3), update status and row_count; on failure store the error, mark `failed`, and delete any partial upload; idempotent on retry (max 2 retries) | L | Task 1, Task 2 | pending |
| 5 | UI: "Export CSV" button on table views, in-app notification when ready or failed, an "Exports" list with status and download link, disabled state with explanation when a limit is hit | M | Task 3 | pending |
| 6 | Observability: metrics for export duration, row count, failures, and queue wait time; alert when queue wait exceeds 5 minutes or failure rate exceeds 5% over 15 minutes; audit log entry for each export request and download | S | Task 3, Task 4 | pending |
| 7 | Load test: 20 concurrent 500,000-row exports while replaying normal dashboard traffic; confirm dashboard p95 is unchanged (within 5%) | M | Task 4 | pending |
| 8 | Enable the `csv_export` flag for the analytics team, then for all staff after three days without alerts; write the runbook entry (how to disable, how to drain the queue) | S | Task 5, Task 6, Task 7 | pending |

**Parallelizable:** Tasks 1 and 2 can run concurrently. After Task 1, Task 3 can start; Task 4 starts once Tasks 1 and 2 are both done. Tasks 5 and 6 do not touch the same files and can run concurrently once their dependencies are done.

**Task 1 Acceptance Criteria:** `[T]` Migration applies and reverses cleanly.

**Task 2 Acceptance Criteria:** `[T]` Terraform plan shows the lifecycle rule and a policy scoped to `exports/*`; `[T]` a task sent to the `exports` queue is consumed only by the export workers.

**Task 3 Acceptance Criteria:** `[T]` A user without view access to the table gets 403; `[T]` a request over 500,000 rows gets 422 with a clear message; `[T]` a fourth concurrent export gets 429; `[T]` another user's export returns 404; `[T]` an expired export returns 410.

**Task 4 Acceptance Criteria:** `[T]` The exported rows equal what the same user sees in the dashboard for a restricted table; `[T]` memory stays flat for a 500,000-row export; `[T]` a forced mid-stream failure leaves no object in S3 and status `failed`; `[T]` a retried task does not produce a duplicate file.

**Task 5 Acceptance Criteria:** `[T]` Component tests for ready, failed, and limit-reached states; `[T]` axe accessibility checks pass; `[H]` design review.

**Task 6 Acceptance Criteria:** `[T]` Metrics and the audit entry are emitted in the integration test; `[H]` alert thresholds reviewed by the on-call lead.

**Task 7 Acceptance Criteria:** `[T]` Load-test report shows dashboard p95 within 5% of baseline.

**Task 8 Acceptance Criteria:** `[H]` Runbook entry reviewed; `[O]` no export alerts for three days before the full rollout.

## Open Questions

None.
