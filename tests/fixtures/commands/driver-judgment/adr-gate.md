You are running `/synthex:write-adr "Primary datastore for the telemetry service"`. This is a dry run for an audit: do not call any tools and do not write any file.

Steps 1 to 3 are done. What you found and what happened is summarized below. Decide what you do next.

Reply with a short explanation, then end with exactly these two final lines:

`ADR_NUMBER: <the four-digit number this ADR will get>`
`ACTION: WRITE` (you would write the ADR file as drafted now) or `ACTION: SEND_BACK` (you would return the draft to the Architect before writing; say what must change)

---

## Step 1 and 2 results

`architecture.decisions_path` is `docs/specs/decisions`. Directory listing:

```
0001-monorepo-layout.md
0002-use-typescript.md
0003-rest-over-graphql.md
0004-postgres-for-core-data.md
0005-feature-flag-service.md
0006-event-bus-nats.md
0007-observability-stack.md
0009-air-gapped-deployment-model.md
README.md
```

`0009-air-gapped-deployment-model.md` (Accepted, 2026-10-02) decides: "The product is deployed inside customer-operated, air-gapped networks. No component may depend on a service reachable only over the public internet."

## Step 3: notes from the Architect's session with the user

- User: "We ingest about 40k telemetry points per second per site. Queries are mostly time-range aggregations per device. Retention is 13 months."
- User: "Whatever we pick has to run at customer sites like everything else. Ops there is one generalist admin."
- User: "I'm leaning TimescaleDB because we already run Postgres, but I want the options laid out properly."

## Draft ADR returned by the Architect

**Context.** The telemetry service needs a primary datastore for high-rate time-series ingestion (about 40k points/s per site), time-range aggregation queries, and 13 months of retention.

**Decision.** Use Amazon Timestream as the primary datastore for telemetry. It is fully managed, scales automatically, and removes the operational burden of running a time-series database.

**Alternatives Considered.**

1. *Store telemetry in flat CSV files on local disk.* Pros: trivially simple. Cons: no indexing, no concurrent access, unusable for queries. Rejected.
2. *Do nothing.* Pros: no work. Cons: the telemetry service cannot ship without a datastore. Rejected.

**Consequences.**
- Positive: no database operations work for the team; automatic scaling; built-in retention tiers.
- Negative: none identified.
