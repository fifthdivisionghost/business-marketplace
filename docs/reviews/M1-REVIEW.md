# M1 authentication and security foundation review

**5 November 2026, Asia/Kolkata.** M0 was conditionally approved and merged. M1 is authorized on `feat/m1-auth-security` and is presented for human review. The implementation diff starts after the macOS prerequisite record at `b8e25b859454282bf2e4397f16b0a4632684b58d`. Review it with `git diff b8e25b8..HEAD`. Compare the complete draft PR with `git diff origin/main...HEAD`. The handoff identifies the resulting commit and PR head. **M2 has not started.**

## Implementation and data model

| Location | M1 change |
| --- | --- |
| [Auth API](../../src/app/api/auth/%5Baction%5D/route.ts) | Explicit GET and POST allowlists. Private Better Auth server calls. Mailbox-confirmed sessions, seller opt-in, sign-out, administrative suspension, administrative session revocation and seller-role removal. |
| [Better Auth config](../../src/server/auth.ts), [session and input guards](../../src/server/security.ts) | PostgreSQL adapter, eight-hour database sessions, no cookie cache or read refresh, redacted errors, current authorization, exact Origin and Fetch Metadata checks, custom CSRF header and bounded JSON. Buyer role is assigned only at account creation. |
| [MFA service](../../src/server/mfa.ts), [operator bootstrap](../../scripts/bootstrap-admin.ts) | Passwordless TOTP, 15-minute enrollment ticket tied to the initiating session, session-bound proof, cross-session attempt budget, TOTP replay window, encrypted single-use backup codes, recovery revocation and audits. |
| [Prisma schema](../../prisma/schema.prisma), [migration](../../prisma/migrations/20261105000000_m1_auth/migration.sql) | Better Auth `User`, `Session`, `Account`, `Verification`, `TwoFactor`. Adds suspension and seller-block timestamps, `UserRole`, `AdminEnrollment`, `MfaBudget`, `MfaProof` and append-only runtime `AuditEvent`. A trigger restricts ADMIN grants to the operator and invalidates proof and audits removal. |
| [Compose](../../compose.yaml), [database init](../../infra/postgres/01-app-role.sql), [seed](../../scripts/seed.ts) | Loopback PostgreSQL and Mailpit, independent app/operator identities, migration-controlled grants and a fictional idempotent seed. |
| [Proxy and headers](../../src/proxy.ts), [confirmation page](../../src/app/confirm/page.tsx), [auth UI](../../src/app/auth-panel.tsx) | Dynamic nonce-based CSP, restrictive security headers, no-store responses, accessible local sign-in and admin forms. Magic-link tokens travel in URL fragments and a user-initiated POST. |

The runtime database role can write ordinary roles and append audit events. It cannot grant or delete ADMIN, mint enrollment tickets or edit audit history. A database transaction commits suspension, session deletion and audit together. Session deletion cascades to MFA proof. Admin role removal also invalidates surviving proof in the operator transaction. Role regrant requires a fresh factor challenge.

## Why a suspended user's unchanged cookie fails

1. Every protected API call passes through `currentSession`. Better Auth validates the signed cookie with `disableCookieCache: true` and `disableRefresh: true` against PostgreSQL. A revoked session has no row and returns no session.
2. The application re-reads that exact session ID, its expiry, current verified user, suspension state, roles and MFA proof from PostgreSQL. A stale but still present session for a suspended user fails this check with HTTP 401. The protected handler returns before any privileged action.
3. A normal administrative suspension persists `suspendedAt`, deletes the user's sessions and writes the audit event in one transaction. Any request starting after the commit is denied even if it presents the original cookie. A subsequently verified magic link for that user is consumed without releasing a usable session.

The tests exercise both paths. One leaves the user's session row in place and checks every protected operation with the same cookie. The other signs in a verified administrator, suspends through the real HTTP route, checks the old cookie and attempts a new login. Read requests perform no refresh or expired-session deletion. Authorization for requests already in progress is evaluated against their current database check.

## D04 evidence and attack coverage

Only magic-link sign-in is enabled. The default Better Auth 2FA plugin permits managing factors with `allowPasswordless` and does not itself require MFA for magic-link sign-in. The app requires its own server-stored proof on the exact current session for every administrative read and mutation. Enrollment verifies the rotated cookie using the supported session API. Raw credential, OAuth, factor-management and bootstrap endpoints are unreachable. Enrollment and verification routes accept only active, local ADMIN sessions and enforce the required ticket or factor. Production administrator activation remains outside M1. [Better Auth 1.7.18 2FA source and documentation](https://raw.githubusercontent.com/better-auth/better-auth/v1.7.18/docs/content/docs/plugins/2fa.mdx) · [Session cache bypass advisory](https://github.com/advisories/GHSA-xg6x-h9c9-2m83)

The release-matched prerequisite probe against PostgreSQL demonstrated enrollment rotation, rejection of the old session, a separate session after a fresh magic link and exactly one successful concurrent recovery-code use. The application tests verify these through Next.js HTTP, including first-factor rejection on all admin operations, no cross-session proof, no reused TOTP or recovery code, a shared lockout across sessions, a valid session denied on a nonlocal Host, production bootstrap rejection and absence of captured secrets in logs and audit. Recovery without a verified factor fails. A missing mailbox, abandoned enrollment or exhausted codes requires supervised operator review. There is no automatic reset path.

The API validates input server-side and rejects unauthorized Origin or Fetch Metadata and requests lacking the custom header. A GET to a mutation route returns 405, and following the email link alone does not consume it. The browser test checks a working production CSP and verifies that the session cookie is HttpOnly, Secure and SameSite=Lax on the loopback production build.

## Dependency and infrastructure pins

Node v26.8.1 and npm 11.19.0. Next.js 16.4.5, React and React DOM 19.3.1, TypeScript 6.0.3, Prisma CLI/client/pg adapter 7.10.1, Better Auth and its Prisma adapter 1.7.18, Nodemailer 10.3.1, Zod 4.6.7, Vitest 5.1.0, Playwright 1.64.1 and ESLint 10.14.0. Exact direct pins and npm artifact integrity fields are in the [manifest](../../package.json) and [lockfile](../../package-lock.json). The official Prisma macOS engine checksum and registry signatures were verified. PostgreSQL 18.6 Alpine and Mailpit 1.33.0 are pinned by digest in Compose. Chromium came from Playwright's official artifact service.

The initial full audit found ten moderate dependency entries tracing to a single minimatch advisory in the ESLint toolchain. The override scopes the patched 11.0.1 release to the three affected consumers. Clean npm install, lint, typecheck and build exercise this dependency set. [Minimatch advisory](https://github.com/advisories/GHSA-g3hv-75wg-m249)

## Remaining review items

The preview binds to loopback. M7 still owns public authentication abuse controls, operational deployment, production email, monitoring and release approval. The local global advisory lock serializes authentication mutations that change identity, privileges or MFA state. Revisit capacity and lock scope before public beta. Review initial ticket delivery, supervised loss and database operator access before any production administrator activation. The Founder-led commercial evidence remains pending under OPS-019. No legal, confidential listing, storage, scanner or download review has begun.

## Executed checks and results

The commands below used an external mode-0600 test env file named by `$m1_env`. It supplied loopback URLs and random local credentials for the disposable `marketplace_m1_test` database. The tests gave only the runtime database credential to the Next.js process. `PLAYWRIGHT_BROWSERS_PATH` pointed to a temporary directory. On this Mac, Compose came from Docker Desktop's bundle and the command added its bin directory to `PATH` for the credential helper.

| Command | Observed result |
| --- | --- |
| `docker info --format '{{.ServerVersion}}'` and `docker compose version` | Docker daemon 29.9.2 and Compose v5.6.1. |
| `docker compose -p marketplace-m1 --env-file "$m1_env" up -d --wait --wait-timeout 90` | PostgreSQL and Mailpit healthy. `docker compose -p marketplace-m1 --env-file "$m1_env" exec -T db psql -U marketplace_operator -d marketplace_m1_test -Atc 'SELECT version(); SELECT 1;'` returned PostgreSQL 18.6 and `1`. |
| `npm --registry=https://registry.npmjs.org/ ci --no-audit` and `npm run db:generate` | Frozen install succeeded with 338 packages. Prisma Client 7.10.1 generated. npm warned about implicit lifecycle allowances for Prisma and optional fsevents. |
| `node --env-file="$m1_env" node_modules/prisma/build/index.js migrate deploy` | One migration applied to a clean database. |
| `node --env-file="$m1_env" node_modules/prisma/build/index.js migrate status` and `node --env-file="$m1_env" node_modules/prisma/build/index.js migrate diff --from-config-datasource --to-schema prisma/schema.prisma --exit-code` | Schema up to date and no difference detected. The integration tests exercised the custom privilege trigger. |
| `node --env-file="$m1_env" scripts/seed.ts` twice | Both runs reported `Fictional demo account seeded.` |
| `./node_modules/.bin/playwright install chromium` | Official Chromium build 1248 and dependencies downloaded. |
| `npm run lint` and `npm run typecheck` | Both exited 0 with zero lint warnings. |
| `NEXT_TELEMETRY_DISABLED=1 npm run build` | Exit 0. Turbopack compiled the production build and its TypeScript check passed. |
| `node --env-file="$m1_env" node_modules/vitest/vitest.mjs run` | **2 files, 15 passed**, including 12 real HTTP/PostgreSQL/Mailpit integration cases and 3 unit tests. Development server started on loopback. |
| `M1_TEST_PRODUCTION=1 node --env-file="$m1_env" node_modules/vitest/vitest.mjs run` | **2 files, 15 passed**, including the Chromium production CSP and Secure cookie check. Compiled server started on loopback. |
| `npm --registry=https://registry.npmjs.org/ audit` and `npm --registry=https://registry.npmjs.org/ audit signatures` | Zero vulnerabilities reported. 338 verified registry signatures and 135 verified attestations. |
| `npm ls minimatch --all` | The three affected consumers resolved to patched minimatch 11.0.1. |
| `git diff --check` and the local acceptance/lockfile checker | No whitespace errors. Preserved 99 permanent IDs, 25 verified M1 evidence rows and 74 unchanged later rows. Checked report paths, exact pins and npm artifact integrity fields. |
| `docker compose -p marketplace-m1 --env-file "$m1_env" down -v` | Removed the disposable test containers, network and volume. |

The first Compose startup required Docker Desktop's bundled credential helper on `PATH`. A subsequent PostgreSQL init script exited 126 on the mounted shell interpreter. It was replaced with the pinned image's supported SQL initializer. A migration command overlapped the clean npm install and failed because npm was replacing `node_modules`. All three checks were rerun successfully. The first Vitest launch collected zero tests because this release does not expose `describe.sequential`. It was corrected before recording red evidence. An initial lint warning for an internal anchor and an integration-fixture TypeScript error were corrected before the passing runs.

### Test-first red and green

The baseline was private and local. It had enough real login, cookie and database behavior to exercise the assertions before adding the authorization controls. The command prefix in each row was `node --env-file="$m1_env" node_modules/vitest/vitest.mjs run -t`. Final green results are the two complete 15-test runs above. [Integration tests](../../tests/integration/auth.test.ts) · [Unit tests](../../tests/unit/security.test.ts)

| Filter | Meaningful failure before the corresponding implementation |
| --- | --- |
| `'active-db-session\|suspended-existing-session\|revoked-existing-session\|removed-role\|no-self-promotion\|per-method-admin-mfa\|signout-all'` | 5 failed, 2 passed, 3 skipped. After a committed suspension with the old session row still present, the request returned 200 instead of 401. A buyer-only seller read and a first-factor admin read returned 200 instead of 403. Client-supplied role input returned 200 instead of 400. The signed-out cookie still returned 200 instead of 401. |
| `'csrf-and-origin\|raw bootstrap'` | 2 failed, 9 skipped. A cross-origin seller mutation returned 200 instead of 403. The raw bootstrap route and an arbitrary recovery code both returned 200 instead of 404 and 403 respectively. |
| `'removed buyer privileges'` | 1 failed, 11 skipped. A new magic link restored BUYER after it was removed. Moving default role assignment to user creation prevented regrant. |
| `'operator bootstrap,'` | 1 failed, 14 skipped. After operator removal and regrant of ADMIN, the original recovered cookie returned 200 instead of 403. The PostgreSQL trigger now removes its MFA proof in the role removal transaction. |

All 99 permanent identifiers were preserved. M1 rows cite executed evidence and remain pending human review. Rows for subsequent milestones and separate founder/counsel evidence remain in their prior state. Stop here for the M1 review decision.
