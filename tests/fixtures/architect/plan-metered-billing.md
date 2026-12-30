# PRD excerpt (for reference)

**Product:** Stratus, an API platform with 4,200 paying customers, all currently on flat monthly plans billed in advance. API gateways run in `us-east-1` and `eu-central-1`. Stack: Go gateways, Kafka, Postgres, a Rails billing service.

- FR-M1: Every API call is metered as a usage event carrying customer, SKU, quantity, and timestamp.
- FR-M2: Each customer is invoiced on their billing anniversary day, with the period boundary taken in the customer's own time zone.
- FR-M3: Customers see month-to-date usage in the dashboard, no more than 5 minutes stale.
- FR-M4: Support can issue a usage correction (credit or adjustment) against any invoice for up to 90 days after it was issued.
- FR-M5: Existing customers move from flat plans to metered billing at their next renewal date. No customer is billed twice for, or skipped for, any period.
- NFR-M1: Peak load is 12,000 API calls per second. No usage event may be lost, and a duplicated event must never be billed twice.
- NFR-M2: Invoices are reproducible: regenerating the invoice for a closed period always yields the same total.
- NFR-M3: Metering adds at most 2 ms to p99 API latency, and API availability must not depend on the billing pipeline being up.
- NFR-M4: Raw usage events are retained for 13 months to support disputes.
- NFR-M5: Usage and billing data for EU customers is stored and processed only in the EU.
- Constraint C1: Tax is calculated by the external TaxHub service, which allows at most 50 requests per second for our account.

---

# Implementation Plan: Metered Billing

## Overview

Move Stratus from flat monthly plans to usage-based billing. Three milestones: capture usage, rate and invoice it, then migrate customers.

## Decisions

| # | Decision | Rationale |
|---|----------|-----------|
| D1 | One metering pipeline (Kafka cluster, consumers, and the `metering` Postgres database) in `us-east-1` serves the gateways of both regions | One pipeline is far simpler to operate than two |
| D2 | Usage event schema: `{customer_id, sku, quantity, occurred_at}` in Avro, registered in the schema registry | Small, stable contract |
| D3 | Kafka topic `usage.events`, 24 partitions keyed by `customer_id`, replication factor 3, retention 7 days | Sized for peak with headroom; 7 days covers consumer outages |
| D4 | Consumers insert events into a `usage_staging` table; an hourly rollup job sums staging rows into `usage_hourly (customer_id, sku, hour, quantity)` and then deletes the staged rows it processed | Keeps the hot table small; hourly grain is enough for invoicing |
| D5 | Events are accepted up to 48 hours late (by `occurred_at`) and rolled into the hour they occurred in | Gateways buffer during network partitions |
| D6 | Billing periods are calendar months in UTC. The invoice run starts at 00:10 UTC on the 1st and bills the previous month | One run, simple to reason about and to schedule around Finance |
| D7 | The invoice generator multiplies each SKU's summed usage by that SKU's row in the `prices` table | Single source of truth for pricing |
| D8 | Invoice run uses 200 parallel workers, one invoice per worker at a time, to finish all customers within the first hour | Finance wants invoices out early on the 1st |

## Phase 1: Metered billing

### Milestone 1.1: Capture usage

| # | Task | Complexity | Dependencies | Status |
|---|------|-----------|--------------|--------|
| 1 | Provision the Kafka cluster, schema registry, and `metering` Postgres database with Terraform (per D1, D3) | M | None | pending |
| 2 | Register the usage event schema (per D2) and publish a Go client library for producing it | S | None | pending |
| 3 | Gateway metering middleware: after the upstream responds, publish the usage event to Kafka with `acks=all` and wait for the acknowledgement before returning the response to the caller; if the publish fails, return 503 so that no unmetered call is ever served | M | Task 1, Task 2 | pending |
| 4 | Staging consumer: consume `usage.events`, validate each event against the schema, insert into `usage_staging`; events that fail validation are logged at WARN and skipped; commit offsets after each batch insert | M | Task 1, Task 2 | pending |
| 5 | Hourly rollup job (per D4, D5): sum `usage_staging` into `usage_hourly` with an upsert that adds to the existing quantity, then delete the processed staging rows | M | Task 4 | pending |
| 6 | Pipeline dashboards and alerts: consumer lag, rollup duration, staging table size, publish error rate at the gateways | S | Task 5 | pending |
| 7 | Load test the capture path at 15,000 events per second for one hour; confirm no consumer lag growth | M | Task 3, Task 4 | pending |

**Parallelizable:** Tasks 1 and 2 can run concurrently. Tasks 5 and 6 can run concurrently.

**Task 1 Acceptance Criteria:** `[T]` Terraform plan shows a 3-broker cluster across three AZs, the topic settings of D3, and an encrypted Postgres instance with daily backups.

**Task 2 Acceptance Criteria:** `[T]` The client library round-trips an event through the registry; `[T]` an incompatible schema change is rejected by the registry.

**Task 3 Acceptance Criteria:** `[T]` Every proxied call produces exactly one publish attempt; `[T]` when Kafka is unreachable the gateway returns 503; `[T]` benchmark shows the middleware's own CPU overhead is under 0.2 ms per request.

**Task 4 Acceptance Criteria:** `[T]` Valid events land in `usage_staging`; `[T]` a malformed event does not stop the consumer; `[T]` after a consumer crash mid-batch, the batch is re-consumed and inserted on restart.

**Task 5 Acceptance Criteria:** `[T]` Staged rows are reflected in `usage_hourly` after the job runs; `[T]` an event with `occurred_at` 30 hours ago is added to the correct past hour; `[T]` staging rows are removed after a successful rollup.

**Task 6 Acceptance Criteria:** `[H]` Dashboards and alert thresholds reviewed by the on-call lead.

**Task 7 Acceptance Criteria:** `[T]` Load-test report shows steady consumer lag under 10 seconds at 15,000 events per second.

### Milestone 1.2: Rate and invoice

| # | Task | Complexity | Dependencies | Status |
|---|------|-----------|--------------|--------|
| 8 | Usage API for the dashboard: month-to-date usage per SKU for the signed-in customer, read from `usage_hourly` | S | Task 5 | pending |
| 9 | Dashboard usage page: month-to-date chart and per-SKU table, with loading, empty, and error states | M | Task 8 | pending |
| 10 | Invoice generator (per D6, D7): for each customer, sum `usage_hourly` for the period, price it, create invoice and invoice lines | L | Task 5, Task 18 | pending |
| 11 | Tax: for each invoice line, call TaxHub for the tax amount and store it on the line; retry transient errors three times | M | Task 10 | pending |
| 12 | Invoice run orchestration (per D8): monthly cron, 200 workers, per-customer status tracking, resumable after a crash without creating duplicate invoices | M | Task 10, Task 11 | pending |
| 13 | Invoice PDF and email delivery through the existing document service | S | Task 10 | pending |
| 14 | Payment collection: charge the customer's saved payment method for the invoice total through the existing payments service; dunning emails on failure at days 3, 7, and 14 | M | Task 12 | pending |
| 15 | Finance export: nightly export of invoices and payments to the general ledger in the existing format | S | Task 12 | pending |
| 16 | Billing run dashboard for Finance: progress, failures, totals by SKU, with a control to retry failed customers | S | Task 12 | pending |

**Parallelizable:** Tasks 8 and 10 can run concurrently; Tasks 13, 15, and 16 can run concurrently once Task 12 is done.

**Task 8 Acceptance Criteria:** `[T]` The API returns the sum of `usage_hourly` for the current month; `[T]` a customer can never read another customer's usage.

**Task 9 Acceptance Criteria:** `[T]` Component tests cover loading, empty, and error states; `[T]` axe accessibility checks pass; `[H]` design review.

**Task 10 Acceptance Criteria:** `[T]` For a fixture customer, invoice lines equal usage multiplied by price for each SKU; `[T]` a customer with zero usage gets no invoice.

**Task 11 Acceptance Criteria:** `[T]` Tax is stored per line; `[T]` a TaxHub 5xx is retried and then marks the invoice as failed.

**Task 12 Acceptance Criteria:** `[T]` A run killed halfway and restarted produces exactly one invoice per customer; `[T]` a full run over 4,200 fixture customers completes in under 60 minutes against a stubbed TaxHub.

**Task 13 Acceptance Criteria:** `[T]` The PDF total equals the invoice total; `[H]` layout approved by Finance.

**Task 14 Acceptance Criteria:** `[T]` A successful charge marks the invoice paid; `[T]` a failed charge schedules the dunning sequence.

**Task 15 Acceptance Criteria:** `[T]` Export file validates against the ledger import schema.

**Task 16 Acceptance Criteria:** `[H]` Reviewed by the Finance lead.

### Milestone 1.3: Pricing and migration

| # | Task | Complexity | Dependencies | Status |
|---|------|-----------|--------------|--------|
| 17 | Pricing admin screen: Finance can view and edit the price per SKU; edits take effect immediately | S | Task 18 | pending |
| 18 | `prices` table (`sku`, `unit_price`, `currency`, `updated_at`) seeded with the launch price list | S | None | pending |
| 19 | Plan migration script: on the cutover date, switch every customer's `billing_mode` from `flat` to `metered` in one transaction | S | Task 12 | pending |
| 20 | Customer communications: announcement email 30 days before cutover, in-app banner, updated pricing page | S | None | pending |
| 21 | Cutover runbook and go/no-go checklist; rollback is setting `billing_mode` back to `flat` for all customers | S | Task 19 | pending |
| 22 | Support tooling: read-only view of a customer's usage by hour and their invoices, for answering billing questions | S | Task 10 | pending |

**Task 17 Acceptance Criteria:** `[T]` An edit is visible to the invoice generator on its next read; `[T]` only users with the Finance role can edit.

**Task 18 Acceptance Criteria:** `[T]` Migration applies and reverses cleanly; `[T]` every launch SKU has a price.

**Task 19 Acceptance Criteria:** `[T]` After the script runs, no customer remains in `flat` mode; `[T]` the script is idempotent.

**Task 20 Acceptance Criteria:** `[H]` Copy approved by Marketing and Legal.

**Task 21 Acceptance Criteria:** `[H]` Runbook reviewed by the on-call lead and Finance.

**Task 22 Acceptance Criteria:** `[T]` Support role can view but not modify usage and invoices.

## Open Questions

| # | Question | Owner |
|---|----------|-------|
| Q1 | Do we show estimated cost, or only quantities, on the dashboard usage page? | Product |
