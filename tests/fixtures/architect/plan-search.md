# PRD excerpt (for reference)

**Product:** Quillbase, a team knowledge base (Rails API, Postgres, React). 1,200 customer workspaces and about 2.1 million existing documents.

- FR-Q1: Full-text search across document titles and bodies, with typo tolerance and highlighted snippets.
- FR-Q2: A user only ever sees results for documents they currently have permission to read. Access is granted per document to users and groups and can be revoked at any time.
- FR-Q3: Search covers every document in the workspace from the day the feature launches.
- FR-Q4: When a document is deleted, or a workspace invokes its right to erasure, the content is no longer findable or retrievable through search within 15 minutes.
- NFR-Q1: Search p95 under 300 ms.
- NFR-Q2: New and edited documents are searchable within 10 seconds.

---

# Implementation Plan: Document Search

## Overview

Add full-text search backed by a managed OpenSearch domain, kept in sync from Postgres.

## Decisions

| # | Decision | Rationale |
|---|----------|-----------|
| D1 | Managed OpenSearch, one index per workspace-size tier, three data nodes across AZs | Operationally simple, meets the latency target |
| D2 | Each indexed document stores `title`, `body`, `workspace_id`, and `allowed_principal_ids` (the user and group IDs that can read it, copied from the ACL tables at index time). Queries filter on `allowed_principal_ids` | Filtering inside the engine keeps pagination and counts correct |
| D3 | Sync via a transactional outbox: document saves write a `search_outbox` row; a Sidekiq worker reads the outbox and upserts into OpenSearch | Reliable, no dual-write race |
| D4 | Ship behind a per-workspace feature flag; rollback is turning the flag off | Low-risk rollout |

## Phase 1: Search

### Milestone 1.1: Indexing pipeline

| # | Task | Complexity | Dependencies | Status |
|---|------|-----------|--------------|--------|
| 1 | Provision the OpenSearch domain with Terraform (per D1), private networking, encryption at rest, snapshots enabled | M | None | pending |
| 2 | Define the index mapping and analyzers (per D2), including typo-tolerant analysis and highlight settings | M | None | pending |
| 3 | Add `search_outbox` table; write an outbox row in the same transaction from the `Document` `after_create` and `after_update` callbacks | M | None | pending |
| 4 | Indexing worker: read outbox rows, load the document and its current ACL, upsert into OpenSearch, mark the row processed; retry with backoff | L | Task 1, Task 2, Task 3 | pending |
| 5 | Lag metric (outbox row age) with an alert at 10 seconds; dead-letter handling for rows that fail five times | S | Task 4 | pending |

**Parallelizable:** Tasks 1, 2 and 3 can run concurrently.

**Task 1 Acceptance Criteria:** `[T]` Terraform plan shows a three-node domain in private subnets with encryption enabled.

**Task 2 Acceptance Criteria:** `[T]` Mapping test: a query with one typo matches; highlights are returned.

**Task 3 Acceptance Criteria:** `[T]` Creating or updating a document inserts exactly one outbox row in the same transaction.

**Task 4 Acceptance Criteria:** `[T]` A saved document is searchable within 10 seconds in the integration environment; `[T]` a failed upsert is retried.

**Task 5 Acceptance Criteria:** `[T]` Alert fires when the oldest unprocessed row is older than 10 seconds.

### Milestone 1.2: Search API and UI

| # | Task | Complexity | Dependencies | Status |
|---|------|-----------|--------------|--------|
| 6 | Search API `GET /search?q=`: build the query with the `workspace_id` and `allowed_principal_ids` filters for the current user and their groups; paginate | M | Task 4 | pending |
| 7 | Search UI: search box, results list with highlighted snippets, empty and error states, keyboard navigation | M | Task 6 | pending |
| 8 | Performance test at 3x expected query volume; tune shards and caches until p95 is under 300 ms | M | Task 6 | pending |
| 9 | Per-workspace feature flag and staged rollout: internal workspace, 5%, 50%, 100% | S | Task 7 | pending |

**Task 6 Acceptance Criteria:** `[T]` A user without access to a document never receives it in results (API test with two users); `[T]` cross-workspace queries return nothing.

**Task 7 Acceptance Criteria:** `[T]` Component tests for empty, loading and error states; `[H]` design review; `[T]` axe accessibility checks pass.

**Task 8 Acceptance Criteria:** `[T]` k6 report shows p95 under 300 ms at 3x volume.

**Task 9 Acceptance Criteria:** `[T]` Flag off hides the UI and the API returns 404; `[O]` search adoption tracked per workspace.

## Open Questions

None.
