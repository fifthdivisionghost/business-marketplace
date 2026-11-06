# M2 review package

M2 is scoped to the private Starter seller workflow on `feat/m2-seller-listings`, based on `main` at `4411c96`. Human review is pending. M3 has not started.

## Implementation and data boundaries

- [Schema](../../prisma/schema.prisma) and [additive migration](../../prisma/migrations/20261106000000_m2_listings/migration.sql) add `BusinessListing`, `ListingConfidentialDetail`, `ListingReview`, `TeaserRiskReview` and `ListingPublicTeaser`. The immutable UUID is separate from seller identity. The runtime role cannot update the listing ID, owner or fictional marker, or update/delete review history. Exact financial amounts are integer rupees, constrained by the database.
- [Listing service](../../src/server/listings/service.ts) writes current candidate bands independently of the private record. The public lookup reads a publication snapshot joined to listing visibility and review decision. Its JSON has exactly ID, status, category, region, asking-price band, revenue band, fixed summary and fictional label. Suppressed fields are null. Public reads have no confidential-table join.
- The owner endpoint explicitly selects private details only for a verified, active session with the current seller role and matching ownership. It returns the latest rejection reason to the seller. Administrators review candidate teaser data and the approved suppression result through their own projection. Reviewer notes and customer data stay outside the public projection. [HTTP entry point](../../src/app/api/listings/%5Baction%5D/route.ts)
- All writes use validated JSON, the M1 Origin/Fetch Metadata/CSRF guard, and the M1 PostgreSQL write lock. Lifecycle changes, audit events, revision changes and public snapshot removal/creation commit together. The lock serializes listing writes with application account moderation. Revision checks reject stale edits and decisions. The transaction retains rejection history but stores only the current confidential detail.
- Administrator reads and writes require M1's loopback restriction, current ADMIN role and session-bound MFA proof. A non-owner administrator must attest to the checklist, document residual risk and suppress fields or reject unsafe combinations. Approval and publication are separate actions. Edit, suspend, archive and marking sold withdraw the public snapshot. Current seller suspension or role removal also hides it.
- The [workspace](../../src/app/listings/workspace.tsx) loads confidential data on demand after authorization. It keeps it in browser memory and uses no browser persistence. Initial HTML, metadata and hydration contain only the page shell. API and page responses use no-store. The error body is generic and request payloads are excluded from application logs. The seed provides a labeled fictional draft for local development.

The [transition table](../PLAN.md#m2--starter-seller-listings) records the lifecycle decisions where SPEC 1.1 leaves details open. Private data fields are kept separate from public category, broad region and bands. Private attachments are deferred to M5a/M5b. Reviewers can suppress category, region or revenue, while an asking-price band remains mandatory. An unusual combination can still reveal a business to someone with outside knowledge. M3 requires the broader endpoint and dated human re-identification review. The shared write lock and unpaginated private workspace collections are intended for the private preview.

## Test-first evidence

With the three M1 migrations applied, `npm test -- tests/integration/auth.test.ts -t 'M2 listings'` reached the running Next.js server over real HTTP after sign-in through PostgreSQL and Mailpit. The M1 baseline returned 404 for unauthenticated creation (expected 401), authorized creation (expected 201) and a forged-origin mutation (expected 403). The run reported **3 failed, 14 filtered out**. A first sandboxed invocation hit loopback EPERM before any test ran. That setup failure is excluded from the red evidence. The first targeted run after implementation reported **3 passed, 14 filtered out**.

The [integration suite](../../tests/integration/auth.test.ts) adds five M2 scenarios. It exercises direct HTTP cross-owner and buyer attacks, injected status and verification fields, all nine CSRF-protected mutations, revoked roles and suspended users with their old cookie, first-factor-only administrator denial, real TOTP enrollment and session rotation, self-review denial, publication and revision races, rejection, archived/suspended/sold visibility, private field markers, and a real browser seller workflow. The fixed public-field allowlist and suppression checks verify behavior without relying on mocked route authorization.

## Verification environment and commands

Node 26.8.1, npm 11.19.0, Docker 29.9.2, Compose 5.6.1 and the committed exact dependency pins. The Compose project used the repository's existing digest-pinned PostgreSQL and Mailpit images. Test database and mail endpoints bound to loopback on ports 25432, 21025 and 28025. Integration commands inherited temporary local application/operator URLs targeting `marketplace_m1_test`, SMTP host/port and `M1_MAILPIT_URL=http://127.0.0.1:28025`. No repository environment configuration changed.

| Command | Observed result |
| --- | --- |
| `docker compose -p marketplace-m2 up -d --wait` | PostgreSQL and Mailpit healthy |
| `npm run db:generate` | Pinned Prisma 7.10.1 client generated |
| `npm run db:migrate` | Applied M2 over all three M1 migrations. Separate empty database accepted all four migrations |
| `npm run db:status` | Four migrations up to date in both databases |
| `node node_modules/prisma/build/index.js migrate diff --from-config-datasource --to-schema prisma/schema.prisma --exit-code` | No difference detected in both databases |
| `npm run db:seed` twice | Both calls completed |
| `npm run lint` and `npm run typecheck` | Exit 0, zero warnings and zero TypeScript errors |
| `NEXT_TELEMETRY_DISABLED=1 npm run build` after moving the old `.next` directory aside | Exit 0, Next.js 16.4.5 compiled and reported the listing routes as dynamic |
| `npm audit --json` | Exit 0, zero advisories reported for the unchanged dependency tree |
| `npm audit signatures` | Exit 0, 338 registry signatures and 135 attestations verified |

The first full development run reported 20 passed and three browser launch failures because the pinned Chromium shell was missing. The three affected cases were the two M1 Chromium regressions and the new M2 workspace case. See the final rerun below.

`PLAYWRIGHT_BROWSERS_PATH=/tmp/bm-m2-playwright node node_modules/@playwright/test/cli.js install chromium --only-shell` installed the pinned Chromium headless shell 156.0.8078.4 (build 1248). The next development run passed 22 cases and exposed a populated textarea label issue. Explicit field labels and hydration gating resolved it. The first production run passed 22 cases and exposed invalid synthetic secure-cookie injection in the workspace test. The workspace test now signs in through the actual HTTP and Mailpit flow and lets the browser receive its session cookie.

| Final suite | Observed result |
| --- | --- |
| `PLAYWRIGHT_BROWSERS_PATH=/tmp/bm-m2-playwright npm test` | **23 passed across 3 files**, including 5 M2 scenarios, 15 M1 integration/regression scenarios and 3 unit tests |
| `PLAYWRIGHT_BROWSERS_PATH=/tmp/bm-m2-playwright M1_TEST_PRODUCTION=1 npm test` | **23 passed across 3 files** against the fresh build, with the same coverage and zero skipped |
| `git diff --check` and baseline acceptance-ID comparison | No whitespace errors. All 99 IDs preserved in order |

The CSRF inventory covers `create`, `edit`, `submit`, `approve`, `reject`, `publish`, `suspend`, `archive` and `sold`. Each denies a forged Origin, cross-site Fetch Metadata and missing CSRF header. GET on each action is nonmutating. M3 discovery, public filtering, human re-identification review and later milestone integrations were outside this verification.

The private draft PR contains the milestone diff, commit hash and changed files.

## M2 adversarial remediation

Independent review of `dbfad799` identified five issues. The following regression tests were added first in [the HTTP/PostgreSQL suite](../../tests/integration/auth.test.ts). The unchanged application ran with the original four migrations on disposable PostgreSQL 18.6 and Mailpit, using Node 26.8.1, npm 11.19.0 and the same pinned Chromium shell as the original review.

`npm test -- tests/integration/auth.test.ts -t 'M2 adversarial remediation'` reported **5 failed, 1 passed, 19 filtered out**. The revoked-cookie and HTML/RSC scenario already passed. The other five failures reached the behavior under test.

| Finding | Observed red behavior | Remediation and green evidence |
| --- | --- | --- |
| Shared-pool starvation | Ten advisory-lock waiters. M1 revocation returned HTTP 503 at 5,053 ms. Twelve authenticated and four anonymous listing writes returned 503. The burst completed at 15,083 ms. | Listing POST rejects requests without a session cookie before acquiring the lock and runs the final Better Auth lookup using the same PostgreSQL transaction. Both final suites observed ten waiters, twelve successful writes and four 401s. Revocation returned 200 at 158 ms in development and 106 ms in production mode. The test checks a five-second ceiling derived from the existing transaction acquisition limit, then checks that the original target cookie is denied. |
| Stale draft withdrawal | A draft edit with its original version returned 200 after the same content revision was published. | PostgreSQL atomically checks expected revision, mutation version and current state. Every successful change advances the mutation version. The stale edit returns 409 and leaves the teaser live. Current-version withdrawal succeeds. Edit versus archive and publish versus archive each produce one success and one conflict. |
| Revenue period ambiguity | The reviewer received a band without any reporting-period semantics. | The owner and reviewer use controlled periods. A reported full-year amount can appear with an annual label. Monthly and other partial amounts yield null public band and period. There is no extrapolation. |
| Historical review projection | The MFA history request returned 404 after withdrawal and edit. | The review transaction persists an immutable coarse candidate and effective projection. An eligible non-owner administrator can recover the decision, checklist and exact approved coarse values from the history route after an edit. The runtime role cannot update or delete the snapshot. |
| Stale public marker | The public route returned 200 when the current listing revision was advanced past its teaser. | One parameterized database query checks listing state, current revision, review decision, completed risk review, immutable snapshot and seller eligibility. The public endpoint returns 404 for both a mismatched historical marker and a missing risk review. |

The additive [migration](../../prisma/migrations/20261106010000_m2_review_hardening/migration.sql) applied over the populated red-test database. It reset two approved listings and one published listing to draft, wrote three reset audit records, removed all old publication markers and retained all six legacy period descriptions privately. It preserves old review records. Exact candidate snapshots can only be guaranteed for reviews created after this change. Older free-text periods are classified as legacy until the seller supplies a controlled period.

| Final command | Observed result |
| --- | --- |
| `npm run db:generate` | Pinned Prisma 7.10.1 client generated |
| `npm run db:migrate` and `npm run db:status` | Upgrade from four applied migrations succeeded on populated data. Separate empty database accepted all five migrations. Both databases up to date |
| `node node_modules/prisma/build/index.js migrate diff --from-config-datasource --to-schema prisma/schema.prisma --exit-code` | No drift on either database |
| `npm test -- tests/integration/auth.test.ts -t 'M2 adversarial remediation\|M2 listings'` | 11 passed and 14 filtered out |
| `npm test -- --disableConsoleIntercept` | **29 passed across 3 files**, including 11 M2 cases, 15 M1 integration/regression cases and 3 unit tests |
| `npm run lint` and `npm run typecheck` | Exit 0 |
| `NEXT_TELEMETRY_DISABLED=1 npm run build` after moving aside `.next` | Exit 0. Fresh Next.js 16.4.5 build |
| `M1_TEST_PRODUCTION=1 npm test -- --disableConsoleIntercept` | **29 passed across 3 files**, zero skipped. Includes authenticated HTML and RSC marker checks |
| `npm audit --json` and `npm audit signatures` | Zero reported advisories. Verified 338 registry signatures and 135 attestations |
| `git diff --check` and baseline acceptance-ID comparison | Clean. All 99 IDs preserved in order |

The integration commands used the existing Compose configuration in a disposable project named `marketplace-m2-rem`, with private loopback endpoints on ports 25432, 21025 and 28025 and `PLAYWRIGHT_BROWSERS_PATH=/tmp/bm-m2-playwright`. No persistent repository environment configuration changed. Local burst timings verify the specific pool regression. Production capacity and M3 re-identification evidence remain open. Human review of the private draft remains pending. M3 has not started.

## Second security remediation

The second review concerned forged-cookie admission, loss of legacy public projections and contradictory snapshots. The regression tests were added before these fixes.

- The forged-cookie test held the PostgreSQL advisory lock externally, sent ten forged-cookie listing POSTs and issued M1 revocation. On the previous implementation the caller received revocation after 6,026 ms, failing the existing five-second ceiling. The restricted runtime role also successfully inserted a MONTHLY candidate with an ANNUAL public band, failing the expected database rejection.
- The populated-upgrade regression applied the old migrations around a published fixture with suppressed category and region. The public marker disappeared and no historical archive existed, failing the preservation assertion.

The installed Better Auth 1.7.18 session endpoint calls `ctx.getSignedCookie(ctx.context.authCookies.sessionToken.name, ctx.context.secret)` before its database lookup. Its pinned Better Call context implements parsing and cryptographic verification. The application now invokes that same supported context API from a server-only endpoint with no session middleware. The generic HTTP auth router does not expose that endpoint. Cookie authenticity is admission evidence only. Current DB session, suspension, role and MFA checks still execute inside the transaction.

Listing admission also limits each Node process to four concurrent listing transactions against the existing ten-connection pool. Up to 24 requests may wait outside PostgreSQL for at most four seconds. Overflow or expiry fails with 503. This reserves connection capacity for M1 even when a caller replays an authentic signed cookie. It is a capacity safeguard for the private preview. The M7 distributed abuse limiter remains due.

A new migration named `20261106005000_preserve_legacy_publication` intentionally sorts before the existing destructive migration. Pending upgrades capture surviving teaser projections first, including null suppressed values. Prisma also applied this newly added migration successfully to the test database where the later hardening migration was already recorded. It can capture only rows still present at that point. Previously deleted sole copies cannot be recovered without a backup. Candidate values and historical reporting periods remain explicitly unknown. The archive is labeled `LEGACY_PUBLIC_PROJECTION`, grants the runtime role SELECT only, and never authorizes publication.

The later `20261106020000_snapshot_integrity` migration marks existing decisions ineligible for new publication and resets active approvals to draft with audit events. New decisions default to eligible. A database trigger rejects attaching snapshots to old decisions, while the runtime role cannot update that eligibility. A check constraint enforces that any public annual revenue comes from an annual candidate. It is installed NOT VALID to retain potentially contradictory historical evidence, but applies to new inserts and updates. Public queries independently check eligibility and period consistency, so historical contradictions remain inaccessible. Fresh review and publication continue through the existing workflow.

Final evidence on the disposable loopback Compose project `bm-second` used the same pinned Node, npm, PostgreSQL, Mailpit and Chromium versions as the earlier remediation.

| Command or regression | Observed result |
| --- | --- |
| `npm test -- --disableConsoleIntercept` | 32 passed across 4 files, zero skipped |
| `M1_TEST_PRODUCTION=1 npm test -- --disableConsoleIntercept` | 32 passed across 4 files, zero skipped |
| Forged-cookie burst with external advisory lock | Revocation HTTP 200 after 13 ms in development and 19 ms in production mode; all ten forged requests denied |
| Authentic-cookie contention | Five lock waiters including revocation; twelve listing writes succeeded, four anonymous requests denied; revocation completed at 95 ms development and 42 ms production mode |
| Restricted runtime role | Contradictory snapshot rejected; retroactive snapshot on ineligible decision rejected; eligibility update rejected; legacy archive update and delete rejected |
| Populated upgrade | Original suppressed public projection preserved exactly, unknown candidate/period fields remain null, old publication marker removed |
| `npm run db:migrate`, `npm run db:status` | Seven migrations applied successfully on both an existing five-migration database and an empty database |
| `prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --exit-code` | No drift on either database |
| `npm run lint`, `npm run typecheck` | Exit 0 |
| `NEXT_TELEMETRY_DISABLED=1 npm run build` with previous build directory moved aside | Fresh build succeeded |
| `npm audit --json` | Zero reported vulnerabilities |
| Acceptance comparison | All 99 permanent IDs retained in order |

Earlier migration files and the dependency pins remain byte-identical. Human review is pending. M3 has not started.


## Follow-up hardening (pending independent test execution)

- `20261106005900_legacy_publication_bridge` is an additive bridge before the existing destructive migration. It locks the live teaser table while backfilling the immutable legacy archive, then installs an owner-defined INSERT/UPDATE/DELETE capture trigger. Publications committed after the initial archive but before withdrawal are captured; transaction-held table locks serialize capture with concurrent writes. Old applied migrations remain byte-identical. If both earlier migrations already ran and the only historical row was destroyed, no SQL-only recovery is possible without backups.
- `20261106021000_snapshot_review_enforcement` adds a new NOT VALID constraint that enforces equality of candidate and public revenue bands for newly written rows. It replaces the review-eligibility trigger function with a `public.`-qualified table reference and a restricted search path. The public teaser query independently rejects mismatched bands.
- Integration regressions now cover a publication created between archive and reset migrations, malicious temporary-table shadowing of review eligibility, and unequal candidate/public revenue bands. The repository Node engine pin is aligned with `.node-version` at 26.13.0.
- **Execution status:** Changes were authored via the GitHub connector and have **not** been executed against PostgreSQL, test runner, lint or production build in this session. The branch remains a draft pending local test evidence and independent review.

- Final source review added `20261106022000_end_legacy_publication_bridge` to remove the temporary legacy-capture trigger after the destructive migrations. The populated upgrade regression now asserts the trigger is absent afterward, preventing future newly published listings from being mislabeled as legacy history. The Node 26.13.0 pin is synchronized in `package.json`, `package-lock.json` and README. These follow-up changes are **not included** in the previous 33/33 execution evidence and require a fresh migration/test run.
