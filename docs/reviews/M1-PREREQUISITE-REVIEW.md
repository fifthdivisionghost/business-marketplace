# M1 security review: BLOCKED before application implementation

Date: 5 November 2026 (Asia/Kolkata). Repository: `fifthdivisionghost/business-marketplace`. Reviewed main: `ebd2452e95d2f736a509cafe6b715233ec974949` (`docs: finalize M0 approval and prerequisites`). Branch: `feat/m1-auth-security`. M0 approval is recorded; the current user authorizes M1 only. M1 is incomplete and has not reached its acceptance gate. **M2 has not started.** This document is a prerequisite/blocker report, not an implementation security sign-off.

## Blocking evidence and required next step

Prisma 7.10.1 client generation failed before any security test could execute:

```sh
DATABASE_URL=postgresql://placeholder:placeholder@127.0.0.1:5432/placeholder npx prisma generate
```

Observed exit 1:

```text
Loaded Prisma config from prisma.config.ts.
Error: Failed to fetch sha256 checksum at https://binaries.prisma.sh/all_commits/d1b3f377ca835d73fd50954a5e22128b9ebdd6b8/debian-openssl-3.0.x/schema-engine.gz.sha256 - 403 Forbidden
```

An independent Python `urllib.request.urlopen` with the same URL and normal TLS/proxy returned `URLError: <urlopen error Tunnel connection failed: 403 Forbidden>`. The installed `@prisma/engines` reports version 7.10.1 and engines-version `8.1.0-1.d1b3f377ca835d73fd50954a5e22128b9ebdd6b8`. The enforced network policy does not include `binaries.prisma.sh`. This is an observed download denial, not an assumption based only on the policy file.

The CLI suggested `PRISMA_ENGINES_CHECKSUM_IGNORE_MISSING`; it was not set. TLS, proxy routing and checksums were preserved. No environment configuration was modified. [AGENTS.md](../../AGENTS.md) says “essential inaccessible package/API checks or unavailable Docker are STOP blockers” and “Preserve TLS, signatures and artifact checksums.” [SPEC §2–3](../SPEC.md) also requires stopping when essential current package checks cannot be performed. This failure prevents the required installed Prisma/auth integration verification.

Required recovery is to permit the official `binaries.prisma.sh` binary and checksum endpoint through the supported environment configuration workflow, then rerun normal generation and migrations with verification enabled. Current user authorization to implement M1 does not waive the prerequisite. No workaround, alternative auth library, checksum exemption or completed D04 claim is offered.

## Reviewed files and implementation inventory

The committed changes are `docs/PLAN.md`, `docs/RISKS.md`, this report and its nonsecret evidence files. SPEC, AGENTS, STUBS, README, environment template and ACCEPTANCE remain unchanged.

| Security responsibility | Actual application file in this PR | Current state |
| --- | --- | --- |
| DB-backed sessions, session validation, sign-out/everywhere | None | Not implemented or tested |
| Effective buyer/seller/admin roles and server authorization | None | Not implemented or tested |
| Suspension and administrative revocation | None | Not implemented or tested |
| First-admin operator bootstrap | None | Not implemented or tested |
| Administrator MFA and per-session completion evidence | None | D04 OPEN; source-backed candidate only |
| Backup-code recovery, attempt limits, recovery audit | None | Not implemented or tested |
| CSRF, cookies, security headers and CSP | None | Not implemented or tested |
| PostgreSQL schema/migrations | None | No model changes or migrations committed |
| Local auth-email delivery | None | Only independent SMTP-capture prerequisite tested |

Planned paths in the permanent matrix are proposals, not existing implementations. There is no complete request path that presently rejects a suspended session. It would be misleading to name a file as enforcing that control.

An exploratory foundation/auth scaffold was started before the generator prerequisite completed. This did not follow the requested ordering. It was removed from the review branch and preserved only under ignored local `work/unverified-scaffold/`; it is not part of this commit and must not be treated as verified code. No application or lockfile is proposed for merge.

## Verified versions and verification limits

Registry requests used `https://registry.npmjs.org/<package>` with TLS verification. Highest stable versions were selected from metadata rather than blindly trusting `latest`. Prisma `latest` was 8.0.0-rc.30, which was rejected; the matching stable client/CLI/driver candidate was 7.10.1. Exact pins below were installed in the exploratory scaffold with lifecycle scripts disabled. Engine/peer declarations and installed MFA API declarations were inspected; build/runtime compatibility is **unverified**.

| Dependency | Exploratory installed version |
| --- | --- |
| Node / npm | 24.19.0 / 11.9.0 |
| next / eslint-config-next | 16.4.5 / 16.4.5 |
| react / react-dom | 19.3.1 / 19.3.1 |
| prisma / @prisma/client / @prisma/adapter-pg | 7.10.1 / 7.10.1 / 7.10.1 |
| better-auth / @better-auth/prisma-adapter | 1.7.17 / 1.7.17 |
| pg / @types/pg | 8.23.1 / 8.23.1 |
| nodemailer / @types/nodemailer | 10.3.1 / 8.0.2 |
| zod | 4.6.7 |
| typescript / tsx | 7.0.2 / 4.23.15 |
| vitest / @playwright/test | 5.1.0 / 1.64.1 |
| eslint | 10.14.0 |
| @types/node | 24.10.0 (Node 24 type candidate; registry latest was 26.6.6) |
| @types/react / @types/react-dom | 19.3.0 / 19.3.0 |

[Registry candidate evidence](evidence/M1-registry-candidates.json) includes engines, peers, artifact URLs and advertised integrity values. Metadata/integrity availability is not proof that release signatures or every lifecycle artifact were verified. No candidate dependency set is approved. Tailwind/shadcn and later-stage dependencies were not installed or selected before the STOP.

Better Auth declares Next 14/15/16, React 18/19 and Prisma 5/6/7 compatibility; Next's Node floor is 20.9.0, and Prisma 7.10.1 accepts Node >=24.0. Installed Next route-handler and headers guides in `node_modules/next/dist/docs/` were consulted. These compatibility declarations do not substitute for the required build and integration tests.

## D04 evidence and proposed architecture — still OPEN

The official Better Auth website returned CONNECT 403. The official repository's release-tagged documentation and implementation were accessible with HTTP 200 at:

`https://raw.githubusercontent.com/better-auth/better-auth/v1.7.17/`

Reviewed paths:

- `docs/content/docs/concepts/session-management.mdx`
- `docs/content/docs/concepts/hooks.mdx`
- `docs/content/docs/adapters/prisma.mdx`
- `docs/content/docs/plugins/2fa.mdx`
- `docs/content/docs/plugins/magic-link.mdx`
- `packages/better-auth/src/plugins/two-factor/index.ts`
- `packages/better-auth/src/plugins/two-factor/totp/index.ts`
- `packages/better-auth/src/plugins/two-factor/backup-codes/index.ts`
- `packages/better-auth/src/plugins/two-factor/verify-two-factor.ts`
- `packages/better-auth/src/plugins/two-factor/schema.ts`
- `packages/better-auth/src/plugins/magic-link/index.ts`

Installed `better-auth@1.7.17` declaration files expose `enableTwoFactor`, `verifyTOTP`, `verifyBackupCode` and `magicLinkVerify`. Source and docs agree that `allowPasswordless` permits factor management but does not enforce MFA for magic-link/OAuth sign-in. Magic-link-only login with an application-owned database MFA proof bound to each Session ID is a candidate design. A new first-factor session gets no proof. Every admin read/action must require the proof plus current role and unsuspended user state. Existing-session TOTP/backup verification are documented supported server APIs; no imaginary plugin challenge API is required by this proposal.

Important open controls:

- Existing-session verification does not use the plugin's sign-in attempt/lockout budget. A database-backed, atomic per-user MFA/recovery budget must cover all active sessions and instances.
- Enrollment can rotate sessions. A separate `MfaProof` table must bind the resulting verified session and never inherit privilege from copied session fields.
- Raw plugin enable/disable/URI/backup-code endpoints must not be exposed as an unrestricted catch-all. Secret retrieval, factor replacement and code regeneration require recent completed MFA. A first-factor session cannot replace an already verified authenticator.
- Backup-code source consumes codes through compare-and-swap; simultaneous replay still needs a real PostgreSQL test. Encrypt codes at rest, audit nonsecret events and revoke other sessions after recovery. No email-only/helpdesk recovery bypass.
- Only magic-link login is proposed; no password, OAuth, passkey, anonymous or trusted-device method should be enabled without its own denial tests. Production administrator access remains unavailable until all required controls work.
- The documented magic-link verifier is a mutating GET. A proposed confirmation page puts tokens in URL fragments and requires explicit same-origin CSRF-protected POST to call the server API. GET must not create a session. The proposal needs working HTTP/browser tests.

D04 is **not securely finalized**, and there is no evidence that supported APIs make it impossible. Required runtime verification is blocked by the toolchain. Do not close D04 or implement affected flows on the strength of static review alone.

## Next-request session denial — proposed, not proven

Set `session.cookieCache.enabled=false`; use no secondary storage or authorization cache. For each protected request, call documented `getSession` with `disableCookieCache:true`, then re-read current Session/User/UserRole state, expiry, suspension and per-session MFA proof. Suspension/revocation must delete sessions in the same transaction as their audit; role removal must remove current privileges and stale MFA proofs. Requests starting after that commit must deny using unchanged cookies. This defines ordering; it does not cancel already authorized work retroactively.

The mandatory login → access → suspend → unchanged-cookie retry test, equivalent revoked-session/removed-role cases and all admin route/MFA method cases have **not run**. Known advisory GHSA-xg6x-h9c9-2m83 remains relevant to the disabled-cache requirement. The prior M0 advisory review is historical evidence; it does not replace current full installed-tree review or real regressions.

## Local infrastructure evidence

Docker daemon was checked against `unix:///var/run/docker.sock` with inherited endpoint/context/TLS selectors cleared as instructed by the runtime skill. Client/server 28.4.0 and Compose 2.40.3 were available. Current environment has no configured production secrets or VPN.

Official source `https://raw.githubusercontent.com/docker-library/postgres/master/versions.json` reported stable PostgreSQL 18.6 and 19rc1. Official Mailpit v1.33.0 README was reachable. Images pulled with normal registry verification:

- `postgres:18.6-alpine@sha256:10a5c69a83035ab5239f5620d708520e8b28f5aa1f2b20143e6024532edadfb5`
- `axllent/mailpit:v1.33.0@sha256:9b3a463be15354c0f0eba91697d80e3e0d8a5623ef0e627cacc836bc17fd5231`

The initial 18.6 bookworm pull failed with `no space left on device` under vfs. The unused 18.1 bookworm image downloaded by this task was removed, and the smaller official 18.6 Alpine image succeeded. No unrelated images or containers were removed.

[Probe Compose file](evidence/M1-prerequisite.compose.yaml) uses ephemeral PostgreSQL data and loopback Mailpit ports. A task-local mode-0600 env file held a newly generated random password and was not committed. Exact executed commands:

```sh
docker --host=unix:///var/run/docker.sock compose -p m1-prerequisite-probe --env-file work/infra/local.env -f work/infra/compose.yaml up -d --wait --wait-timeout 40
docker --host=unix:///var/run/docker.sock compose -p m1-prerequisite-probe --env-file work/infra/local.env -f work/infra/compose.yaml exec -T db psql -U m1probe -d m1probe -Atc 'SELECT version(); SELECT 1;'
docker --host=unix:///var/run/docker.sock compose -p m1-prerequisite-probe --env-file work/infra/local.env -f work/infra/compose.yaml down -v
```

Compose reported both services healthy. SQL returned `PostgreSQL 18.6 on x86_64-pc-linux-musl` and `1`. Python `smtplib.SMTP('127.0.0.1',11025)` sent a nonsecret `EmailMessage` with subject `M1 prerequisite SMTP probe`; Python fetched `http://127.0.0.1:18025/api/v1/messages` and asserted the captured subject. Output: `PASS: real SMTP message captured by Mailpit HTTP API; no auth-mail claim`. Probe containers/network were removed successfully.

These probes establish service availability only. They do not pass OPS-002 (migrations/seeds absent) or OPS-003 (auth mail and no-token-log tests absent). Mailpit is a local testing tool, not a production email provider.

## Executed checks, audit and red/green evidence

| Command/check | Observed result | Security acceptance implication |
| --- | --- | --- |
| `git fetch origin main` / clean clone of intended repository | Main ebd2452 fetched; clean baseline | Correct merged approval documents inspected |
| `npm install --ignore-scripts` | Completed, 536 packages; peer-resolution warnings | Exploratory installation only; lifecycle verification deliberately incomplete |
| `npm ls --depth=0` | Exact candidates above; three extraneous optional artifacts | Not a clean frozen-lockfile installation |
| Prisma generation command above | Exit 1, official checksum download 403 | Mandatory STOP; not meaningful red evidence |
| `npm run typecheck` | Exit 1, TS2307 in temporary `src/server/db.ts`: generated Prisma client absent | Setup failure; not a security-test failure |
| `npm audit --json` | 10 moderate; zero high/critical/low/info | Findings unresolved; not a clean audit |
| Compose/SQL/SMTP probes | Successful observations above | Independent prerequisites only |
| Auth/security/integration test runner | 0 tests executed | No red or green security evidence |
| Lint / production build / frozen `npm ci` | Not run after STOP | BLOCKED/unverified, never PASS |

[Full exploratory audit response](evidence/M1-exploratory-npm-audit.json) identifies minimatch globparts-amplification denial of service, [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249), affected `>=7.0.0 <11.0.1`. Ten affected dependency entries propagate through the ESLint/typescript-eslint development tooling chain. This is not ten distinct root advisories. npm proposes major-version downgrades for some affected tools; those require compatibility review and were not applied. Remediation remains due before accepting an M1 lockfile. An absence of audit findings for an auth package is not proof of safety.

All 99 permanent acceptance requirements remain byte-for-byte unchanged: SEC 58, FUNC 22, OPS 19, all NOT WRITTEN/PENDING. No requirement was waived or reclassified as passing. Security-test setup failures were not repurposed as red evidence.

## Remaining risks and resumption requirements

R04 blocks verified toolchain operation. R02/D04, R01/R03 (next-request rejection/cache), R06 (bootstrap/recovery), R15 (CSRF/cookies/headers) and R19 (real auth delivery) remain unmitigated. R05 also includes the unresolved dev-tool audit findings and unproven install compatibility. No production readiness or permission to deploy is claimed.

After supported network recovery, re-check latest main and stable releases/advisories, perform checksum-verified Prisma generation, pin an accepted dependency set and run a clean frozen install. Finalize D04 against installed behavior before affected authentication implementation. Write security tests first against meaningful real HTTP/PostgreSQL boundaries; capture actual denied-behavior failures before adding the corresponding controls. Execute migrations, real mail auth, unchanged-cookie suspension/revocation/role-removal and all per-method MFA/recovery tests, lint, strict typecheck, production build and full audit. Update matrix statuses only with executed evidence, then present the full M1 STOP-gate review package. Do not proceed to M2.

Blocker-package validation: `git diff --check` exited 0. An executed Python checker confirmed baseline byte equality for AGENTS/SPEC/ACCEPTANCE/STUBS/README/environment-template, 99 unique unchanged IDs/statuses (58/22/19), valid report links, parseable evidence JSON and documentation-only scope. These checks do not satisfy any application security requirement. Commit and draft PR identifiers are reported in the accompanying handoff.
