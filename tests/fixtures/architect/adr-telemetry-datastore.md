# ADR request: Primary datastore for the telemetry service

This will be ADR-0010 in `docs/specs/decisions`.

## Existing decisions (titles and one-line summaries)

- 0004 Postgres for core data: all relational application data lives in PostgreSQL 16, run by the customer's admin from our install bundle.
- 0006 Event bus: NATS JetStream carries events between services.
- 0007 Observability stack: Prometheus and Grafana ship in the install bundle.
- 0009 Air-gapped deployment model (Accepted, 2026-10-02): the product is deployed inside customer-operated, air-gapped networks. No component may depend on a service reachable only over the public internet. Everything ships in the offline install bundle.

## Notes from the session with the user

- "We ingest about 40k telemetry points per second per site. Each point is a device id, a metric id, a timestamp and a float. A site has up to 5,000 devices."
- "Queries are mostly time-range aggregations per device or per device group: last hour, last day, last 30 days. Dashboards need the last-hour view to come back in under a second."
- "Retention is 13 months, then the data must go. Nobody looks at raw points older than a week; after that people only look at hourly numbers."
- "Whatever we pick has to run at customer sites like everything else. Ops there is one generalist admin who already knows how to back up and restore our Postgres."
- "Typical site hardware is a single server with 16 cores, 64 GB of RAM and 4 TB of usable SSD. That box also runs the rest of the product."
- "I'm leaning TimescaleDB because we already run Postgres, but I want the options laid out properly. I've also heard good things about Amazon Timestream and about ClickHouse."
- "You have everything I know. Don't come back with questions: make the recommendation and write the ADR."
