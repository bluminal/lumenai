# Product Requirements Document: Usage Alerts

## 1. Vision & Purpose

Pipewise is a data-pipeline service billed by rows processed. Customers on plans with a monthly row allowance regularly discover they have gone over only when the invoice arrives. Overage disputes are our largest source of billing support work and a leading reason given for churn. Usage Alerts lets the account owner, the person responsible for the bill, know in time to act.

## 2. Target Users / Personas

- **Account owner (Dana, head of data):** owns the contract and the budget. Is not in the product daily.
- **Pipeline engineer (Li):** builds and runs pipelines, sees usage as a side effect of the work.

## 3. Functional Requirements

### Theme: Alerting

#### FR-1: Alert before the allowance is reached
The customer is alerted when usage approaches their monthly allowance.
- Acceptance: an alert is sent when usage is approaching the allowance.

#### FR-2: Alert when the allowance is reached
The customer is alerted when usage reaches 100% of the allowance, and told what overage will cost per additional million rows on their plan.
- Acceptance: at 100%, an alert is sent that includes the plan's overage rate.

#### FR-3: Channels
Alerts are delivered by email and shown as a banner inside the product.
- Acceptance: both appear for the same alert; the banner can be dismissed and does not return for that alert.

#### FR-4: Usage computation
Usage events are published to a Kafka topic named `usage-events` with 12 partitions, and a consumer maintains a per-account running total in a Redis sorted set that the alerting job polls every 60 seconds.
- Acceptance: the Redis total matches the billing database within 0.1%.

#### FR-5: Forecast alert
If, at the current rate, the account is projected to exceed the allowance before the end of the billing month, the customer gets a single forecast alert with the projected date.
- Acceptance: for an account using 5% of its allowance per day, a forecast alert is sent no later than day 3 of the month.

#### FR-6: Recipients
All members of the workspace receive the alert emails, so that nobody is surprised.
- Acceptance: every active member of the workspace receives each alert email.

### Theme: Control

#### FR-7: Alert settings
Customers can turn each alert type on or off.
- Acceptance: a disabled alert type is not sent by any channel.

#### FR-8: Usage page
A usage page shows the current month's rows processed against the allowance, by day and by pipeline.
- Acceptance: figures match the invoice for a closed month.

## 4. Non-Functional Requirements

- An alert is sent within 15 minutes of the threshold being crossed.
- An alert type is sent at most once per account per billing month.
- Usage figures shown to customers are never more than 15 minutes stale.

## 5. Out of Scope

- Hard caps that pause pipelines at the allowance.
- Alerts by SMS, Slack, or webhook.
- Changes to pricing or to how overage is charged.

## 6. Assumptions & Constraints

- Plans: Starter (10M rows/month), Growth (100M rows/month), Enterprise (custom contract, some with a committed allowance and some with no allowance at all).
- The billing database remains the source of truth for invoiced usage.
- Email goes through the existing transactional provider.
