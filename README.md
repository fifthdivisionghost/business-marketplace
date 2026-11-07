**SPEC 1.3 update (7 November 2026):** The founder has finalized 18 buyer-verification and seller-disclosure decisions in [the policy](docs/BUYER-VERIFICATION-POLICY.md). The existing M3 v1.2 fictional-only implementation and reported 44/44 checks **do not validate the 17 added policy requirements** (132 permanent IDs in [ACCEPTANCE](docs/ACCEPTANCE.md)). Platform-wide versioned confidentiality acceptance, specialist admin role, six-month review, seller competitor blocks, secure buyer evidence intake and later seller analytics remain pending. SEC-025/OPS-021 BLOCKED; keep PR #5 draft, unmerged, non-deployed, no real applicants.

# Starter Business Acquisition Marketplace

India-first marketplace foundation for operating businesses with indicative asking prices ₹5 lakh–₹50 lakh. M1 provides a private local authentication preview. See the [specification](docs/SPEC.md), [plan](docs/PLAN.md), [acceptance contract](docs/ACCEPTANCE.md), [risk register](docs/RISKS.md) and [unimplemented scope](docs/STUBS.md).

## Run M1 locally

Use Node 26.13.0 and npm 11.19.0 with a running Docker daemon and Compose. The PostgreSQL and Mailpit images are pinned by digest. In Docker Desktop installations where the CLI is missing from `PATH`, use the CLI from the app bundle and add its `Contents/Resources/bin` directory to the command's `PATH` so it can find the credential helper.

Create separate mode-0600 files for the application and the local database operator using the variable list in [.env.example](.env.example). Set independent high-entropy hex values for the two database passwords and the Better Auth secret. Put `DATABASE_URL`, `BETTER_AUTH_URL`, `BETTER_AUTH_SECRET`, `SMTP_HOST`, `SMTP_PORT`, `MAIL_FROM` and the optional `APP_LOCAL_ADMIN` in `.env`. Put the two Compose passwords and `OPERATOR_DATABASE_URL` in `.env.operator`. The app process needs only the `marketplace_app` credentials. Never give it the operator URL or enrollment ticket.

```sh
docker compose --env-file .env.operator up -d --wait
npm ci
npm run db:generate
npm run db:migrate
npm run db:status
npm run db:seed
npm run dev
```

Open `http://127.0.0.1:3000` and request a link for a fictional `example.test` address. Open the local Mailpit inbox at `http://127.0.0.1:18025`, open the link in the browser that requested it and click **Confirm sign-in**. Sign out before confirming a link for a different account. The confirmation page sends the URL fragment to the server only in that POST. The mailbox capture and database ports bind to loopback. Use `docker compose --env-file .env.operator down` to stop the services and retain local database data.

## Local administrator enrollment and recovery

Sign in first to verify the intended administrator mailbox. In a separate operator process, set `NODE_ENV=development`, `APP_LOCAL_ADMIN=true`, the same loopback `BETTER_AUTH_URL` and a new random 64-character lowercase hex `ADMIN_ENROLLMENT_TOKEN`. Run `npm run admin:bootstrap -- verified-admin@example.test`. Share the ticket with the intended local administrator over a separate secure channel. The CLI records one initial administrator and stores only the ticket digest. It cannot run in production or use the runtime DB role.

With the administrator's mailbox session, enter the ticket, register the authenticator key, store the backup codes in a secure offline vault and confirm a TOTP code. The ticket expires in 15 minutes and is bound to the session that began enrollment. A fresh sign-in requires MFA again. Recovery requires a mailbox sign-in and an unused backup code and revokes the other sessions. Five failed attempts per account trigger a 15-minute lockout window across sessions. Keep operator access, enrollment material and recovery codes separate from email, logs and Git. Lost mailbox access, exhausted codes and abandoned enrollment require supervised operator review. There is no automated reset path. External administrator access and public release are outside this milestone.

## Engineering checks

The integration suite requires a disposable database named `marketplace_m1_test`, with PostgreSQL and Mailpit on loopback. Use a separate Compose project with `POSTGRES_DB=marketplace_m1_test`, unique test credentials, and test database URLs pointing to that name. Stop the development stack first or choose alternate service ports. The suite will mutate and clear its administrator fixtures and bind Next.js to port 3217. Its process requires both test DB URLs, `SMTP_HOST`, `SMTP_PORT`, `MAIL_FROM` and `M1_MAILPIT_URL` for the test services. Pass the test variables through the shell or an explicit Node env file.

```sh
npx --no-install playwright install chromium
npm run lint
npm run typecheck
npm run build
npm start
# Stop the manually started app before running the suite.
npm test
M1_TEST_PRODUCTION=1 npm test
npm audit
npm audit signatures
```

The browser test uses Playwright's pinned Chromium. `M1_TEST_PRODUCTION=1` runs the suite against the compiled Next.js server and asserts Secure cookies and the production CSP. The application binds to loopback for both `npm run dev` and `npm start`. The [M1 review package](docs/reviews/M1-REVIEW.md) records test evidence and remaining release gates.

## M2 seller listings

After enabling the seller role from the account page, open the listing workspace to create and submit a Starter listing. Use the local administrator workflow above to enroll and verify MFA before opening the review queue. An administrator reviews the controlled candidate, may suppress fields or reject it, then publishes the approved revision in a separate action. An approved and published teaser is available by ID at `/api/listings/public?id=<id>` on the private preview.

The M2 tests run with the same disposable database and test commands as M1. See the [M2 review package](docs/reviews/M2-REVIEW.md) for setup, transition rules and evidence.

## M3 v1.3 founder-policy requirements — NOT YET IMPLEMENTED

**Do not merge or deploy the M3 draft PR as-is.** The founder has replaced public buyer discovery with **verified, qualified-buyer-only** access and detailed seller-authorized disclosure. The current M3 routes are still accessible without buyer qualification; their former 40/40 tests verify only the superseded v1.1 design. Revised requirements and pending decisions: [SPEC v1.2](docs/SPEC.md), [plan](docs/PLAN.md), [private buyer design register](docs/reviews/M3-PRIVATE-BUYER-DECISIONS.md), and new acceptance IDs in [ACCEPTANCE](docs/ACCEPTANCE.md). Qualification and secure approved-buyer profiles are **not built**, and SEC-025 remains BLOCKED. Keep the preview loopback/private with fictional test data only.

### Historical v1.1 M3 buyer discovery (not approved for release)

Open `/discovery` on the private local preview to browse currently approved, published teasers. Filter by category, broad region, indicative asking-price band and seller-reported annual revenue band. Withheld fields do not match filters. The unauthenticated `/api/discovery` endpoint accepts those four enum filters, `sort=id-asc|id-desc`, `limit=1..24` (default 12), and a UUID `cursor`; it returns `items` and `nextCursor`. Sorting uses public reference, not precise financial values or publication time. Unknown or duplicate parameters are rejected.

Run the same complete development and production suites above. M3 adds seven direct HTTP/database/browser cases, including real failure and suppression probes. All data must remain private until the M7 release gate. [M3 engineering evidence and fictional privacy-review inputs](docs/reviews/M3-TEASER-REVIEW.md) are ready for human review; no human review or M3 approval is claimed. M4 has not started.

## SPEC v1.2 private-buyer implementation

`/discovery` and `/api/discovery` now require an active session, BUYER role and separate current MFA-admin qualification, policy terms and expiry. `/api/listings/public` is retired and denies every ID. The landing/application page contains no listing previews. Profiles are separate immutable seller-proposed, explicitly consented and admin-reviewed snapshots; exact indicative figures are labelled seller-reported with their actual reporting period. Restricted contacts, documents and personal/third-party evidence remain unavailable pending M4/M5.

Real-buyer eligibility, confidentiality, retention and seller consent policy are unresolved. Real admissions/disclosures are hard-disabled; only operator-created fictional policies in the disposable loopback `marketplace_m1_test` database are supported for tests. No real policy is seeded or activatable through HTTP. Do not collect identity/bank documents or infer qualification from a role. The discovery page provides the application/local decision controls; the seller workspace provides separate profile proposal/preview/consent/review/withdrawal controls. See [v1.2 evidence and blockers](docs/reviews/M3-PRIVATE-BUYER-REVIEW.md). PR #5 remains draft and M4 has not started.

## SPEC 1.3 M3 policy controls

Buyers must accept the policy's current immutable platform confidentiality version and hold a current specialist-approved six-calendar-month qualification before browsing. `/buyer-account` shows application, renewal, exact fictional terms and acceptance withdrawal controls; affiliation changes request fresh review. Sellers manage direct-competitor IDs and exclusion versions from their workspace. These exclusions apply before catalog filtering, direct-ID lookup and pagination; buyer budgets do not cap Starter listing prices. Real admission and document intake remain hard-disabled.

Verification reviewers need separate operator-provisioned authority as well as active ADMIN and session MFA. The local operator command is `node --env-file=.env --env-file=.env.operator scripts/authorize-verifier.ts <eligible-local-admin-email> grant` (or `revoke`), with NODE_ENV=development and the existing loopback admin setting. It rejects production, runtime DB credentials and ineligible accounts, and audits the decision. Do not grant authority to real applicants through test fixtures. Agreements and fictional business IDs are operator-created test artifacts; no real policy/agreement is seeded or HTTP-activatable.

Use the existing disposable database wrapper/test setup for full dev and production suites. [SPEC 1.3 implementation evidence and remaining approvals](docs/reviews/M3-QUALIFIED-POLICY-REVIEW.md) documents exact commands, calendar conventions, residual competitor/insider risks and M5/M6/M7 dependencies.
