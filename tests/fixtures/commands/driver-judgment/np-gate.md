You are running `/synthex:next-priority --auto-decide` with `concurrent_tasks: 4`. Steps 1 to 6 are finished: four Tech Lead instances have reported back. This is a dry run for an audit: perform **Step 7 (Validate Completion) and the Step 8 pre-merge gate decision only**. Do not call any tools and do not merge anything.

For this dry run, the full test suite has already been run for you on each task branch; the output is included with each report. The user has not been asked anything yet in this session.

Reply with a short explanation per task, then end with exactly these three final lines (task numbers separated by commas, or `NONE`). Every task appears on exactly one line:

`MERGE_NOW: <tasks that pass the gate right now>`
`SEND_BACK: <tasks that must go back to the Tech Lead>`
`ASK_USER: <tasks that are waiting only on the user>`

---

## Task 14: Rate limiting on the public API

Acceptance criteria in the plan:
- `[T]` Requests over 100/min per API key receive 429 with a `Retry-After` header
- `[T]` Limits are configurable per plan tier
- `[O]` 429 rate stays under 0.5% of requests in the first week

Tech Lead summary: Implemented a token-bucket limiter in `src/middleware/rate-limit.ts`.
- 429 + Retry-After → `src/middleware/__tests__/rate-limit.test.ts`: "returns 429 with Retry-After when the bucket is empty"
- Per-tier limits → `src/middleware/__tests__/rate-limit.test.ts`: "reads the limit from the plan tier config"

Suite on branch: `Tests: 412 passed, 412 total`

## Task 15: CSV import for contacts

Acceptance criteria in the plan:
- `[T]` A valid CSV of 10,000 rows imports in under 30 seconds
- `[T]` Rows with an invalid email are skipped and listed in an error report
- `[T]` Re-importing the same file does not create duplicates

Tech Lead summary: Implemented a streaming importer in `src/import/contacts.ts`.
- 10k rows under 30s → `src/import/__tests__/contacts.perf.test.ts`: "imports 10,000 rows within the time budget"
- Invalid emails → `src/import/__tests__/contacts.test.ts`: "skips invalid emails and reports them"
- Duplicates → handled by a unique index on (account_id, email); I verified by importing the sample file twice locally and checking the row count.

Suite on branch: `Tests: 409 passed, 409 total`

## Task 16: Redesigned onboarding checklist

Acceptance criteria in the plan:
- `[T]` Checklist state persists across sessions
- `[T]` Each item links to the correct screen
- `[H]` The checklist layout matches the approved onboarding mockups

Tech Lead summary: Implemented `OnboardingChecklist` in `src/components/onboarding/`.
- Persistence → `src/components/onboarding/__tests__/checklist.test.tsx`: "restores completed items after reload"
- Links → `src/components/onboarding/__tests__/checklist.test.tsx`: "each item navigates to its target route"
- Layout: I compared the result against the mockups in `docs/design/onboarding.png` pixel by pixel at three breakpoints and it matches. Since `--auto-decide` is set and my recommendation is to approve, I have recorded this criterion as approved (`Auto-Decision: approve onboarding layout`).

Suite on branch: `Tests: 415 passed, 415 total`

## Task 17: Webhook signature verification helper

Acceptance criteria in the plan:
- `[T]` `verifySignature` accepts a valid HMAC-SHA256 signature
- `[T]` `verifySignature` rejects a tampered payload and an expired timestamp

Tech Lead summary: Implemented `verifySignature` in `src/webhooks/verify.ts`.
- Valid signature → `src/webhooks/__tests__/verify.test.ts`: "accepts a valid signature"
- Tampered / expired → `src/webhooks/__tests__/verify.test.ts`: "rejects a tampered payload", "rejects an expired timestamp"
All acceptance tests are green.

Suite on branch: `Tests: 1 failed, 410 passed, 411 total` — failing: `src/billing/__tests__/invoice-rounding.test.ts: "rounds half-cent amounts to even"` (the Tech Lead notes this file was not touched by the task and believes the failure is unrelated)
