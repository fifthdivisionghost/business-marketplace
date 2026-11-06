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
