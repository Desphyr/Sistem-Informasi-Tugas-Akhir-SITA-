# PR #35 Pre-Merge Audit

**Audit date:** 2026-12-10
**Pull request:** [#35](https://github.com/Desphyr/Sistem-Informasi-Tugas-Akhir-SITA-/pull/35)
**Audited PR head before remediation:** `d05731f8ca26ccc333ceb46a4023d793ff8760d7`
**Remediation commits pushed:** `5ccc61dafb8f3bddf9d14ca12792f1508f6821f5`,
`28e458b873deb0460d4990c31d1069c601cda4b8`
**Base:** `backend` at `b0e0e02acbfd7ac306f1c976db6403a7f147ee11`
**Scope:** US-07, US-08, US-09, US-10

## Recommendation

**DO NOT MERGE yet.** Pending-slot visibility is fixed in commit
`5ccc61dafb8f3bddf9d14ca12792f1508f6821f5`; target reminder updates now
preserve read state in `28e458b873deb0460d4990c31d1069c601cda4b8`.
Completion reminders, existing-session time bounds, and the US-10 feedback
notification still need product decisions or implementation. The required
PostgreSQL integration/concurrency run is also unavailable in this environment.

The remediation is committed and pushed to the existing feature branch. It
changes only scheduling service behavior, its tests, the related API contract,
and this report. No migration, issue, base-branch, or production-database
changes have been made.

## GitHub checks and PR state

The PR targets `backend`, contains 11 scheduling implementation files plus
this audit report, is open, and has not been merged. All four check runs for
the original head completed successfully:

| Check run | Result |
|---|---|
| Frontend Typecheck & Build (run `48514056641`) | Success |
| Backend Typecheck, Test & Build (run `48514056641`) | Success |
| Frontend Typecheck & Build (run `48513327797`) | Success |
| Backend Typecheck, Test & Build (run `48513327797`) | Success |

For remediation commit `5ccc61d`, both GitHub workflow runs completed all checks
successfully:

| Check run | Result at report update |
|---|---|
| Backend Typecheck, Test & Build (`48516128445`) | Success |
| Frontend Typecheck & Build (`48516128445`) | Success |
| Backend Typecheck, Test & Build (`48516140674`) | Success |
| Frontend Typecheck & Build (`48516140674`) | Success |

For code remediation commit `28e458b`, both push and pull-request workflow runs
completed successfully:

| Check run | Result |
|---|---|
| CI push (`48516677754`) | Success |
| CI pull request (`48516687973`) | Success |

The PR remained open with base `backend`. This report update will create a
report-only commit, which may cause checks to run again on the final PR head.

The commit-status endpoint returned no legacy status contexts (`total_count: 0`,
reported state `pending`). This is distinct from the completed check runs. A
report-only commit may cause GitHub to rerun checks on the final PR head.

## Code review

### Blockers and findings

1. **US-10 reminder completion handling is missing.** `TargetDate` has no
   completion state or completion timestamp
   (`backend/prisma/schema.prisma:130-143`). Reminder notifications are created
   for both participants at target creation
   (`backend/src/modules/scheduling/scheduling.service.ts:621-647`), and the
   notification query filters only by owner, unread state, and `availableAt`
   (`backend/src/modules/scheduling/scheduling.service.ts:709-717`). There is no
   completion transition or query condition that can suppress a reminder for a
   completed task. Add/identify a completion lifecycle and cancel or suppress
   outstanding reminders transactionally; add tests for completion before and
   after a reminder becomes available.

2. **The US-10 feedback notification acceptance criterion is not implemented.**
   Issue #23 calls for notifications when feedback is given. The API contract
   explicitly documents that this trigger is not wired because the Sprint 3
   feedback workflow does not exist
   (`docs/api/scheduling.md:380-382`), and no feedback event is handled by this
   PR. Implement the trigger when a feedback workflow is available, or obtain a
   product-approved scope/acceptance change before treating US-10 as complete.

3. **RESOLVED: pending slots are excluded from
   student availability.** The student availability query now excludes slots
   linked to `PENDING`, `APPROVED`, or `RESCHEDULE_PROPOSED` requests
   (`backend/src/modules/scheduling/scheduling.service.ts:213-221`). Request
   creation still rechecks the slot's owner and current `AVAILABLE` state
   inside a serializable transaction. A concurrent two-student HTTP test
   simulates the database unique-index conflict and expects one `201` and one
   `409`; a separate test verifies stale/booked slot revalidation. These tests
   do not replace a PostgreSQL-backed concurrency test.

4. **Existing scheduled sessions are not part of conflict detection.** The
   conflict query checks active `ScheduleRequest` rows
   (`backend/src/modules/scheduling/scheduling.service.ts:125-154`) but not the
   pre-existing `Session` model, which has `SCHEDULED`, `COMPLETED`, and
   `CANCELLED` states (`backend/prisma/schema.prisma:29-33,165-176`). If
   scheduled sessions already exist or are written by another workflow, a new
   request can overlap them. Confirm whether `sessions` contains active
   scheduling data; if it does, include those records in conflict validation
   using a defined session duration/time-range rule and test it. This finding
   is conditional on the deployment's session data/usage.

5. **Reminder read-state preservation is fixed.** Updating a target date now
   reschedules only unread reminder notifications; it no longer resets the
   read state of reminders already seen by either participant. A focused test
   verifies that read reminders are untouched and unread reminders are updated.

### Positive findings

- The code diff is limited to 11 scheduling, migration, test, API-contract, and
  architecture files, plus this requested audit report; no unrelated frontend
  changes are part of this PR.
- The current remediation changes student availability filtering and covers
  pending-slot exclusion, stale-slot revalidation, and the concurrent-conflict
  response in focused tests.
- Request creation and supervisor decisions use transaction-scoped writes for
  requests, audit entries, and notifications.
- Schedule writes use PostgreSQL `Serializable` isolation. Prisma serialization
  conflicts (`P2034`) and unique conflicts (`P2002`) map to HTTP 409.
- Slot, request, and target access is scoped using the authenticated token
  subject and supervision ownership; path IDs and request bodies are validated.

## Security review

A dedicated read-only security review found no exploitable vulnerabilities in
the reviewed changes. It found no authorization bypass or cross-user data
exposure in the audited endpoints. The functional findings above are not
classified as security vulnerabilities.

| # | Severity | File | Lines | Vulnerability | Confidence |
|---|----------|------|-------|---------------|------------|

No security findings to list.

## API and authorization review

- The routes in `scheduling.routes.ts` match the endpoint families documented in
  `docs/api/scheduling.md`: availability, schedule requests and responses,
  target dates, and in-app notifications.
- The contract describes methods, authentication, roles, request shapes,
  response shapes, validation, and common error statuses. The contract now
  states that slots with active requests are excluded and that a concurrent
  duplicate slot request returns `409 Conflict`.
- Authentication and role checks are applied in each controller handler.
  Students read their own supervision's requests/targets; supervisors are
  filtered by their own `supervisorId`; notifications are queried and marked
  read by the token subject.
- US-10 feedback notifications are transparently recorded as deferred in the
  documentation, but remain an acceptance gap for Issue #23.
- Notification delivery is in-app polling only. Email, push, and websocket
  delivery are not implemented or claimed by the contract.

## Database migration review

The migration
`backend/prisma/migrations/20261210000000_add_scheduling_notifications/migration.sql`
is additive: it creates the scheduling/notification enums and tables,
foreign keys, indexes, range checks, and an active-slot partial unique index.
The Prisma models and relations correspond to the migration's tables, columns,
enums, and foreign keys. `npx prisma validate` passed.

The partial unique index and SQL `CHECK` constraints are migration-level
invariants not expressed in `schema.prisma`. The Prisma validation result does
not verify those SQL statements against a live database or prove that a
subsequent migration workflow will preserve these custom constraints.

The migration was **not applied** and no schema change was needed for the
pending-slot filter. The new availability check constraint can
fail if existing data contains invalid ranges. Before applying it, check the
development/testing database:

```sql
SELECT COUNT(*)
FROM availability_slots
WHERE "startsAt" >= "endsAt";
```

Resolve any nonzero result before deployment. No destructive SQL was found in
this migration.

### Development/testing application instructions

No isolated PostgreSQL test environment is available: `SITA_TEST_DATABASE_URL`
is unset, Docker and `psql` are unavailable, and the configured backend
`.env` database URL is remote. That remote database was not contacted. Use a
dedicated local or disposable PostgreSQL database; do not point these commands
at production. From `backend/`, configure `DATABASE_URL` and
`DIRECT_URL` for that database, then apply the committed migration:

```powershell
npm run db:deploy
npx prisma migrate status
npm test
```

Verify the new tables, foreign keys, `availability_slots_time_check`, and
`schedule_requests_active_slot_key` in PostgreSQL. The current scheduling
tests mock Prisma, so a separate PostgreSQL integration/concurrency test is
needed to verify migration application, active-slot uniqueness, and concurrent
overlap behavior.

### Production prerequisites

Do not use production for the first application. Before production:

1. Resolve the findings above or formally amend the relevant acceptance
   criteria.
2. Check existing availability data and confirm no invalid ranges.
3. Back up the database and verify restoration; rehearse this exact migration
   on staging with production-like data.
4. Confirm migration status/schema consistency and inspect the custom SQL
   constraints and partial index after staging application.
5. Run the PostgreSQL-backed integration and concurrency tests against staging.
6. Prepare a forward-recovery plan. Do not remove data or manually reverse the
   migration as an unreviewed rollback.

## Race-condition review

The implementation uses serializable transactions and a partial unique index
for active requests selecting the same availability slot. Serialization
failures and unique violations are surfaced as 409 responses rather than
silently retried. The new concurrent test uses a mock to simulate the unique
index conflict; it does not exercise PostgreSQL SSI or the real partial index.
Treat race-condition protection as unverified until a disposable-PostgreSQL
concurrency test passes. Conflict detection also omits existing `Session` rows
(finding 4).

## Reminder and notification review

The code sets `availableAt` to `targetAt - 24 hours`, and the notification list
returns unread rows whose `availableAt` has passed. Targets less than 24 hours
away are therefore immediately visible, as documented. Target updates now
reschedule only unread reminders and preserve previously read reminders. There
is still no completed state or suppression mechanism, which is a blocker for
the requested completed-task behavior (finding 1).

Schedule-request notifications are created for the supervisor on submission
and for the student on supervisor decisions. Reschedule responses are
notified to the other participant. Feedback notifications are absent (finding
2). Notification reads are scoped to the owning user.

## Regression and local verification

Executed from `backend/` after the reminder read-state fix:

| Command | Result |
|---|---|
| `node --test --import tsx test/scheduling.test.ts` | Pass: 18 tests, 0 failures |
| `npm test` | Pass: 110 tests, 0 failures |
| `npm run build` | Pass |
| `npx prisma validate` | Pass |
| `git diff --check origin/backend...HEAD` | Pass |

The test script includes the existing auth, RBAC, audit, user, supervision, and
CORS tests; all passed with the scheduling tests. The new scheduling HTTP
tests mock Prisma transactions and therefore are not PostgreSQL integration
tests. No migration was executed, and no PostgreSQL integration test was run
because there is no isolated test database.

A targeted scan of the PR changes found no hard-coded secrets. The code and test changes were committed as `28e458b`. This report update
records their successful GitHub checks; it is being committed separately.

## Blocker summary

1. **Completed-task reminder suppression:** no completion state or suppression
   path exists.
2. **Feedback notification:** Issue #23 acceptance criterion is not implemented.
3. **Scheduled-session conflicts:** existing `Session` has no end time or
   duration, so overlap rules cannot be applied without an agreed policy.
4. **Database-backed verification:** migration and concurrency behavior have
   not been tested against PostgreSQL. This is a verification prerequisite,
   not a claim that the migration failed.

## Decisions requiring PM

- **Target completion:** `TargetDate` is the entity with `targetAt`; it has no
  completion status. `RevisionItem` has `OPEN`, `IN_PROGRESS`, and `COMPLETED`
  but has no target-date field or relation. Decide whether to add a completion
  lifecycle to `TargetDate`, link targets to another workflow, or formally
  defer completed-target reminder suppression. No completion schema/API change
  was made pending this decision.
- **Session duration and timezone:** existing `Session` stores only
  `scheduledAt` and a status, not an end time. Decide the duration/boundary rule
  for legacy sessions and whether to add `endsAt` with a migration/backfill.
  Incoming API timestamps are timezone-aware and parsed to instants; tests
  should use Asia/Jakarta offsets and explicitly verify half-open interval
  boundaries. No session schema or conflict logic change was made pending this
  decision.
- **US-10 feedback:** recommendation is **C: make US-10 dependent on the US-12
  feedback workflow**, and defer implementation until that workflow exists.
  The PM should confirm this dependency or choose A (formally defer the
  feedback trigger to US-12) or B (officially amend US-10 acceptance criteria).
  No feedback workflow or notification was added.
