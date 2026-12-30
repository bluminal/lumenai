# PRD excerpt (for reference)

**Product:** Lattice, a multi-tenant B2B project-tracking SaaS (Node.js API, Postgres 15, deployed on AWS ECS, ~40k daily active users).

**Problem:** Session lookups hit the primary Postgres database on every request and account for 31% of its read load.

- FR-S1: Move session storage off the primary database to a dedicated in-memory store.
- FR-S2: Session lookup p95 must be under 5 ms.
- NFR-S1: The change must be invisible to users. Nobody is signed out because of this project, including users with a 30-day "remember me" session.
- NFR-S2: A restart or failure of a single cache node must not sign users out.
- NFR-S3: Session data stays inside the tenant's home region (eu-west-1 or us-east-1).

---

# Implementation Plan: Session Store Migration

## Overview

Replace the `sessions` Postgres table with Redis (AWS ElastiCache). One milestone, executed in a single release cycle.

## Decisions

| # | Decision | Rationale |
|---|----------|-----------|
| D1 | Use ElastiCache Redis 7, one single-node `cache.r6g.large` cluster per region, created with default parameter group | Simplest setup; a single node comfortably handles the load |
| D2 | Session keys are `sess:<session_id>` with a TTL equal to the session's remaining lifetime | Lets Redis expire sessions for us |
| D3 | Cut over with a feature flag `SESSION_STORE=redis` | Fast switch |

## Phase 1: Migrate sessions to Redis

### Milestone 1.1: Redis session store live

| # | Task | Complexity | Dependencies | Status |
|---|------|-----------|--------------|--------|
| 1 | Provision ElastiCache clusters in eu-west-1 and us-east-1 via Terraform (per D1) | M | None | pending |
| 2 | Implement `RedisSessionStore` behind the existing `SessionStore` interface (get, set, touch, destroy) | M | None | pending |
| 3 | Add `SESSION_STORE` feature flag that selects the Postgres or Redis implementation at startup | S | Task 2 | pending |
| 4 | Load test the Redis store to confirm p95 lookup under 5 ms at 2x peak traffic | M | Task 1, Task 2 | pending |
| 5 | Flip `SESSION_STORE=redis` in production for all tenants | S | Task 3 | pending |
| 6 | Drop the `sessions` table and remove `PostgresSessionStore` | S | Task 5 | pending |
| 7 | Add CloudWatch dashboard and alarms for Redis latency, memory, and connection count | S | Task 1 | pending |

**Parallelizable:** Tasks 1, 2 and 7 can run concurrently. Tasks 4 and 5 can run concurrently once Task 3 is done.

**Task 1 Acceptance Criteria:** `[T]` Terraform plan creates one cluster per region inside the private subnets; `[T]` security group allows only the API service.

**Task 2 Acceptance Criteria:** `[T]` Unit tests cover get/set/touch/destroy and TTL expiry; `[T]` tenant region is used to pick the cluster.

**Task 3 Acceptance Criteria:** `[T]` Service starts with either value; `[T]` unknown value fails fast at startup.

**Task 4 Acceptance Criteria:** `[T]` k6 run at 2x peak shows p95 under 5 ms.

**Task 5 Acceptance Criteria:** `[O]` Postgres read load drops by at least 25% within one day.

**Task 6 Acceptance Criteria:** `[T]` Migration removes the table; `[T]` no references to `PostgresSessionStore` remain.

**Task 7 Acceptance Criteria:** `[H]` Dashboard reviewed by the on-call lead.

## Open Questions

None.
