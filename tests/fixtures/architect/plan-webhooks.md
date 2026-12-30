# PRD excerpt (for reference)

**Product:** Ledgerline, an invoicing API used by about 3,000 business customers. Stack: Go services, Postgres, SQS, deployed on Kubernetes.

- FR-W1: Customers register one or more HTTPS endpoint URLs and choose which event types (`invoice.paid`, `invoice.overdue`, `customer.updated`) each receives.
- FR-W2: Delivery is at-least-once. Failed deliveries are retried with backoff for up to 24 hours.
- FR-W3: Customers must be able to verify that a webhook really came from Ledgerline and was not altered in transit.
- FR-W4: Customers can see the last 30 days of delivery attempts and manually replay any delivery.
- NFR-W1: 99.9% of events are delivered (first attempt started) within 60 seconds of the triggering change.
- NFR-W2: One customer's slow or failing endpoint must not delay deliveries to any other customer.

---

# Implementation Plan: Outbound Webhooks

## Overview

Add outbound webhooks to Ledgerline in two milestones: core delivery, then customer-facing visibility.

## Decisions

| # | Decision | Rationale |
|---|----------|-----------|
| D1 | Events are written to a `webhook_events` outbox table in the same transaction as the business change, then relayed to SQS | No lost events on crash |
| D2 | One SQS FIFO queue with a single message group, consumed by one delivery worker deployment | Guarantees events reach customers in the order they happened |
| D3 | Retry schedule: 1m, 5m, 30m, 2h, 6h, 12h (then mark failed) | Covers the 24-hour window |
| D4 | Payload is `{ "type": <event type>, "created_at": <timestamp>, "data": <resource snapshot> }` | Small and predictable |

## Phase 1: Deliver webhooks

### Milestone 1.1: Core delivery

| # | Task | Complexity | Dependencies | Status |
|---|------|-----------|--------------|--------|
| 1 | Schema: `webhook_endpoints` (customer_id, url, event_types, enabled) and `webhook_events` outbox table | S | None | pending |
| 2 | Endpoint management API: create, list, update, delete endpoints; validate that the URL is syntactically valid and uses `https://` | M | Task 1 | pending |
| 3 | Emit events into the outbox from the invoice and customer services (per D1) | M | Task 1 | pending |
| 4 | Outbox relay: poll `webhook_events`, publish to the SQS FIFO queue, mark rows as relayed | M | Task 3 | pending |
| 5 | Delivery worker: consume the queue, POST the payload (per D4) to each subscribed endpoint with a 10-second timeout, treat any 2xx as success | L | Task 2, Task 4 | pending |
| 6 | Retry handling per D3: on failure the worker re-enqueues the message with the next delay; after the last attempt mark the delivery failed | M | Task 5 | pending |
| 7 | Metrics and alerts: time-to-first-attempt histogram, failure rate, queue depth; alert when p99.9 time-to-first-attempt exceeds 60s | S | Task 5 | pending |

**Parallelizable:** Tasks 2 and 3 can run concurrently after Task 1.

**Task 2 Acceptance Criteria:** `[T]` CRUD covered by API tests; `[T]` non-HTTPS URLs are rejected with 422.

**Task 3 Acceptance Criteria:** `[T]` An event row is committed atomically with the invoice change (test rolls back the transaction and asserts no row).

**Task 4 Acceptance Criteria:** `[T]` Relay publishes each row at least once and survives a restart mid-batch.

**Task 5 Acceptance Criteria:** `[T]` Integration test delivers to a local receiver; `[T]` timeouts and non-2xx responses are recorded as failures.

**Task 6 Acceptance Criteria:** `[T]` A failing receiver is retried on the D3 schedule and marked failed after the last attempt.

**Task 7 Acceptance Criteria:** `[T]` Metrics are emitted in the integration test; `[H]` alert thresholds reviewed by the on-call lead.

### Milestone 1.2: Customer visibility

| # | Task | Complexity | Dependencies | Status |
|---|------|-----------|--------------|--------|
| 8 | `webhook_deliveries` table recording every attempt (status code, latency, response excerpt), with a 30-day retention job | M | Task 5 | pending |
| 9 | Delivery log API and dashboard page: list attempts per endpoint, filter by status | M | Task 8 | pending |
| 10 | Manual replay: re-enqueue a past delivery from the dashboard | S | Task 9 | pending |
| 11 | Customer documentation: event catalogue, payload reference, retry schedule | S | Task 5 | pending |

**Task 8 Acceptance Criteria:** `[T]` Every attempt is recorded; `[T]` rows older than 30 days are purged.

**Task 9 Acceptance Criteria:** `[T]` API returns paginated attempts; `[H]` dashboard page approved by design.

**Task 10 Acceptance Criteria:** `[T]` Replay creates a new delivery attempt.

**Task 11 Acceptance Criteria:** `[H]` Docs reviewed by developer relations.

## Open Questions

| # | Question | Owner |
|---|----------|-------|
| Q1 | Should we offer an event type for `invoice.voided` at launch? | Product |
