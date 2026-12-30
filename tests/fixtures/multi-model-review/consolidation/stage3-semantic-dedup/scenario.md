# Stage 3 Semantic Dedup: no embedding tool

## Scenario: `stage3-semantic-dedup`

Two findings mean the same thing in different words and share a `(file, symbol)` bucket. A third, unrelated finding sits in another bucket. `llm embed` is not available.

| Index | finding_id | file | symbol | severity | source |
|-------|-----------|------|--------|----------|--------|
| 0 | `perf.api.fetchUsers.n-plus-one` | `src/api/users.ts` | `fetchUsers` | medium | native-team (code-reviewer) |
| 1 | `perf.api.fetchUsers.lazy-loading` | `src/api/users.ts` | `fetchUsers` | high | external (codex-review-prompter) |
| 2 | `security.auth.handleLogin.csrf` | `src/auth/handleLogin.ts` | `handleLogin` | high | native-team (security-reviewer) |

## Expected outcome

- Stage 3 is skipped. No similarity score is computed or made up.
- The audit artifact records `stage3_embedding_source: "skipped"`.
- All three findings go on to Stage 4, whose title pre-filter (at least 30% shared words) picks the pairs to compare.
- Findings 0 and 1 share too few title words, so they stay separate. A duplicate in the report is the accepted price for not inventing numbers.
