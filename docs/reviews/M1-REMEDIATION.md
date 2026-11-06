# M1 security remediation for draft PR #3

The independent review used PR head `d12aefd391dbf18a3c5913280017afde1285eb01`. Review the remediation with `git diff d12aefd..HEAD`. This package records engineering evidence for human review at the M1 gate. M2 has not started.

| Finding | Root cause and change | Regression coverage |
| --- | --- | --- |
| High — pre-MFA session elevation | Routine TOTP and recovery attached proof to the original session. The MFA service now validates a replacement cookie and confirms the original DB row is gone before creating proof. Initial enrollment keeps Better Auth’s built-in rotation. Routine TOTP and recovery use a private server-only Better Auth plugin endpoint. Factor consumption, rotation, proof, audit and recovery revocation share the database transaction. | Concurrent TOTP and recovery calls produce one winner for the same factor. The winner’s original cookie fails protected reads and mutations and the replacement grants admin access. |
| Medium — magic-link browser binding | Issuance now stores a digest of the token, a digest of a random browser cookie, canonical email and expiry. The cookie is HttpOnly and SameSite=Lax, with a Secure host-only prefix in production. Redemption checks intent and active account before consuming it. An active session for a different account requires explicit sign-out before switching. | Two independent Chromium contexts exercise foreign intent rejection, preservation of the victim’s account, account switching protection, successful redemption in the originating browser and concurrent and sequential replay denial. |
| Medium — TOTP replay | One last-code slot allowed A, B, A. A unique per-account digest ledger retains each accepted code through the full 90-second window for the pinned verifier’s 30-second period and adjacent steps. Digest creation is keyed, and verification and recording are serialized in PostgreSQL. | A is accepted at enrollment, immediate reuse is rejected, B is accepted once across concurrent requests, and A remains rejected. |
| Medium — outstanding sign-in links | Global sign-out, administrative revocation and suspension invalidate outstanding intents by canonical email in the same transaction as session deletion and audit. Recovery also revokes other intents. Issuance and redemption use the same lock. An earlier link has no usable authorization after revocation commits, even if mail delivery finishes afterward. | Pre-issued links fail after global sign-out, administrative revocation and suspension. Concurrent sign-out and redemption leave no usable session or intent. |

Implementation locations are [Better Auth configuration and private rotation](../../src/server/auth.ts), [MFA verification](../../src/server/mfa.ts), [intent issuance and redemption](../../src/server/sign-in.ts), [auth route](../../src/app/api/auth/%5Baction%5D/route.ts), [confirmation UI](../../src/app/confirm/page.tsx) and [integration tests](../../tests/integration/auth.test.ts). The rotation uses the documented plugin API, the installed `better-auth/cookies` export and the same session adapter primitives as the pinned TOTP plugin. Magic links still use Better Auth’s hashed token and single-use verifier. [Better Auth plugin documentation](https://better-auth.com/docs/concepts/plugins#endpoints) · [Magic-link options](https://better-auth.com/docs/plugins/magic-link#configuration-options)

The additive [remediation migration](../../prisma/migrations/20261105010000_m1_auth_remediation/migration.sql) installs both tables with restricted runtime grants, carries forward live last-code digests and deletes existing administrator sessions and their attached proofs. Legacy magic links lack a browser-bound intent and must be requested again. The runtime uses a single transaction lock for local authentication ordering. Production operator activation, email and public abuse controls remain outside the private preview. Plan a coordinated upgrade with the old server stopped so it cannot serve requests against the new schema.

## Test-first evidence

The red run used the unchanged application and original migration, with new regression assertions against Next.js, PostgreSQL and Mailpit. It ran `node --env-file="$m1_env" node_modules/vitest/vitest.mjs run -t 'global sign-out invalidates|foreign browser|operator bootstrap,'` with the pinned Chromium available. It reported **3 failing tests with 8 failed assertions, 14 skipped**. Observed failures included HTTP 200 on foreign-browser redemption, pre-revocation links accepted after global sign-out and administrative revocation, A accepted again after B, and original TOTP/recovery cookies authorizing admin access without replacement cookies. No setup failure was counted as red evidence.

The final two-browser fixture signs in through the app. An intermediate production run failed when Chromium rejected the fixture’s manual injection of a Secure-prefixed cookie. No security assertion was removed to resolve that fixture error.

## Final verification

The isolated Compose project `marketplace-pr3-remediation` ran PostgreSQL 18.6 and Mailpit 1.33.0 on loopback. The final runs used a mode-0600 temporary environment file and the pinned Chromium 1248 artifact.

| Command | Observed result |
| --- | --- |
| `npm run db:generate` | Prisma Client 7.10.1 generated. |
| `node --env-file="$m1_env" node_modules/prisma/build/index.js migrate deploy` | Applied the additive remediation migration to the database used for the red tests. |
| `node --env-file="$m1_env" node_modules/prisma/build/index.js migrate diff --from-config-datasource --to-schema prisma/schema.prisma --exit-code` | No difference detected. |
| `npm run lint` and `npm run typecheck` | Both exited 0. |
| `NEXT_TELEMETRY_DISABLED=1 npm run build` | Production compile and build-time TypeScript checks passed. |
| `node --env-file="$m1_env" node_modules/vitest/vitest.mjs run` | **17 passed**, including 14 real integration cases and 3 unit tests. |
| `M1_TEST_PRODUCTION=1 node --env-file="$m1_env" node_modules/vitest/vitest.mjs run` | **17 passed**, including the two-browser, CSRF, session revocation and administrator MFA cases against the compiled server. |
| `npm --registry=https://registry.npmjs.org/ audit` and `npm --registry=https://registry.npmjs.org/ audit signatures` | Zero known vulnerabilities reported. 338 verified registry signatures and 135 verified attestations. |

All 99 acceptance IDs are preserved. Human M1 review is pending.

## Legacy TOTP upgrade follow-up

The independent review of `b13a376` reproduced an upgrade replay. Legacy verification accepted A and B but kept only B, so the earlier migration could not remember A while it was still valid. GitHub reported zero deployment records, the repository documents disposable loopback deployments, and the local Docker inventory had no containers or volumes before testing. No persistent use was found in those records. They cannot establish that every copy of the published migration was disposable, so migration history stays intact.

The [additive guard](../../prisma/migrations/20261105020000_m1_totp_upgrade_guard/migration.sql) takes the existing auth transaction lock, revokes administrator sessions, and on databases with a verified factor blocks TOTP proof writes for 90 seconds using the database clock. The cutoff covers the pinned verifier's full validity window of three 30-second steps. A rejected proof write rolls back the MFA transaction before it can return a replacement cookie. Clean installations have no existing factor and incur no delay. Stop old application processes before upgrading, as for the earlier schema change. Recovery still follows its existing controls.

The [upgrade regression](../../tests/integration/totp-upgrade.test.ts) uses an isolated database on the disposable PostgreSQL instance. It verifies A and B with the pinned Better Auth verifier, writes the legacy last-code state, applies the checked-in migrations, then exercises the application route with a fresh first-factor session. It checks that A is still cryptographically valid, the replay returns 503 with no cookie, no MFA proof is persisted, and the first-factor session still receives 403 on the admin route.

Commands below use the disposable Compose project `pr3-totp-upgrade`, its temporary environment file (`$m1_env`), and the pinned local Chromium via `PLAYWRIGHT_BROWSERS_PATH` for browser tests.

| Command | Observed result |
| --- | --- |
| `node --env-file="$m1_env" node_modules/vitest/vitest.mjs run tests/integration/totp-upgrade.test.ts --no-cache` before the fix | 1 failed. Replay returned HTTP 200 instead of 503. |
| `node --env-file="$m1_env" node_modules/prisma/build/index.js migrate deploy` | All three migrations applied to a clean database. |
| `node --env-file="$m1_env" node_modules/prisma/build/index.js migrate diff --from-config-datasource --to-schema prisma/schema.prisma --exit-code` | No difference detected. |
| `node --env-file="$m1_env" node_modules/vitest/vitest.mjs run --no-cache` | 18 passed across three files. |
| `NEXT_TELEMETRY_DISABLED=1 npm run build` and `M1_TEST_PRODUCTION=1 node --env-file="$m1_env" node_modules/vitest/vitest.mjs run --no-cache` | Fresh production build passed. All 18 tests passed, including the production HTTP auth suite and direct route upgrade regression. |
| `npm run lint` and `node node_modules/typescript/bin/tsc --noEmit --incremental false` | Both exited 0. |
| `npm audit --cache /private/tmp/pr3-totp-audit-cache` | Zero reported vulnerabilities. |

SEC-008 and OPS-002 retain their original IDs. All 99 IDs are preserved. Final approval requires independent verification of the upgrade fix on the updated PR head and explicit human M1 approval. M2 has not started.
