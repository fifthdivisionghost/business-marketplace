# M1 security review: BLOCKED before application implementation

Date: 5 November 2026 (Asia/Kolkata). Repository: `fifthdivisionghost/business-marketplace`. Reviewed main: `ebd2452e95d2f736a509cafe6b715233ec974949` (`docs: finalize M0 approval and prerequisites`). Branch: `feat/m1-auth-security`. M0 approval is recorded; the current user authorizes M1 only. M1 is incomplete and has not reached its acceptance gate. **M2 has not started.** This document is a prerequisite/blocker report, not an implementation security sign-off.

## Managed Linux runner blocker (historical)

The [macOS recheck](#macos-prerequisite-recheck--5-november-2026) supersedes the environment status below for the local checkout.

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

## macOS prerequisite recheck — 5 November 2026

Local Apple Silicon checkout on `feat/m1-auth-security`, clean at baseline `a7683abc0ec51d817a06b66071450f72c20d2493`. `git diff --name-status origin/main...HEAD` showed six documentation/evidence files and no committed application scaffold or lockfile. The historical ignored scaffold was absent locally. `gh pr view 3 --repo fifthdivisionghost/business-marketplace --json url,state,isDraft,headRefName,headRefOid,baseRefName` confirmed an open draft against `main` at that baseline.

| Check | Observed result |
| --- | --- |
| `uname -sm`, `node --version`, `npm --version` | Darwin arm64, v26.8.1, 11.19.0 |
| Official npm registry metadata over TLS | Prisma CLI `latest` is 8.0.0-rc.30. The matching 7.10.1 CLI, client and PostgreSQL adapter were selected for the probe. Better Auth and its Prisma adapter both returned 1.7.18 and declare Prisma 7 support. Next 16.4.5, React 19.3.1 and TypeScript 7.0.2 were metadata-only observations. |
| `curl -fsSL` against the official schema-engine checksum URLs | Both `darwin-arm64` and the previously blocked `debian-openssl-3.0.x` checksums were reachable from macOS. The macOS archive streamed to `shasum -a 256` matched the published `d7e50db1fa19f659dc95050e0e5b23bd3699c5db2f33bd0c43cb3e9bf7df3dc6`. This check did not rerun generation in the cloud runner. |
| `npm install` and `npm ci` against the official registry with a fresh probe cache and `--no-audit` | Both exited 0 with 175 packages. npm warned that the Prisma preinstall and Prisma engines postinstall hooks lacked explicit `allowScripts` entries. The explicit CLI checks below completed. |
| `npm ls --depth=0` | Exact probe pins: `prisma`, `@prisma/client` and `@prisma/adapter-pg` at 7.10.1, `better-auth` and `@better-auth/prisma-adapter` at 1.7.18. |
| `./node_modules/.bin/prisma version`, `./node_modules/.bin/prisma generate`, `./node_modules/.bin/prisma validate` | Exit 0. Reported Darwin arm64 engine `d1b3f377ca835d73fd50954a5e22128b9ebdd6b8`, `Generated Prisma Client (7.10.1)` and valid schema. No DB connection or migration. |
| `npm audit --json`, `npm audit signatures` against the official registry | Both exited 0. Zero audit findings in the temporary tree, 175 verified registry signatures and 69 verified attestations. The previous ESLint audit findings remain open because that chain was outside the probe. |
| `/Applications/Docker.app/Contents/Resources/bin/docker --version`, `/Applications/Docker.app/Contents/Resources/cli-plugins/docker-compose version` | Docker 29.9.2 and Compose v5.6.1. Both binaries are bundled with Docker Desktop and absent from the shell's default `PATH`. |
| Bundled `docker context ls` and `docker info --format '{{.ServerVersion}}'` | Only default context. Daemon check failed with `dial unix /var/run/docker.sock: connect: no such file or directory`. The per-user Docker socket was also absent. Automatic review rejected `open -a Docker`, citing system side effects and interpreting the M0-only wording in AGENTS.md as restricting work to read-only prerequisite checks. The launch did not execute. |
| `/usr/bin/nc -z -w 2 127.0.0.1 5432`, `pg_isready` | Loopback port probe exited 1 and `pg_isready` was unavailable. |
| `POSTGRES_PASSWORD=nonsecret-probe /Applications/Docker.app/Contents/Resources/cli-plugins/docker-compose -f docs/reviews/evidence/M1-prerequisite.compose.yaml config --quiet` | Exit 0. Compose parsed the checked-in probe definition. Service startup, migrations and mail delivery were blocked. |

Reproduce the Prisma probe outside the checkout using an empty temporary directory. Create a private `package.json` with the five exact dependencies above. Add a `prisma/schema.prisma` with the `prisma-client` generator (`output = "../generated/prisma"`), a `postgresql` datasource named `db`, and a `Probe` model with `id Int @id`. Point `prisma.config.ts` at the schema using `defineConfig` from `prisma/config` and the placeholder URL `postgresql://placeholder:placeholder@127.0.0.1:5432/placeholder`. The install and verification sequence used the official registry and a fresh directory-local cache:

```sh
npm --registry=https://registry.npmjs.org/ install --cache ./npm-cache --no-audit
npm --registry=https://registry.npmjs.org/ ci --cache ./npm-cache --no-audit
npm ls --depth=0
./node_modules/.bin/prisma version
./node_modules/.bin/prisma generate
./node_modules/.bin/prisma validate
npm --registry=https://registry.npmjs.org/ audit --cache ./npm-cache --json
npm --registry=https://registry.npmjs.org/ audit signatures --cache ./npm-cache
```

`npm config get strict-ssl` returned `true`. No TLS, checksum, mirror or Prisma engine path override was set. The probe created its own lockfile and generated client outside the checkout. The official [macOS checksum](https://binaries.prisma.sh/all_commits/d1b3f377ca835d73fd50954a5e22128b9ebdd6b8/darwin-arm64/schema-engine.gz.sha256) and [prior Linux checksum](https://binaries.prisma.sh/all_commits/d1b3f377ca835d73fd50954a5e22128b9ebdd6b8/debian-openssl-3.0.x/schema-engine.gz.sha256) are tied to the same engine commit.

### D04 and engineering evidence

Release-matched source and documentation at `v1.7.18` were reachable for [sessions](https://raw.githubusercontent.com/better-auth/better-auth/v1.7.18/docs/content/docs/concepts/session-management.mdx), [Prisma](https://raw.githubusercontent.com/better-auth/better-auth/v1.7.18/docs/content/docs/adapters/prisma.mdx), [magic links](https://raw.githubusercontent.com/better-auth/better-auth/v1.7.18/docs/content/docs/plugins/magic-link.mdx) and [2FA](https://raw.githubusercontent.com/better-auth/better-auth/v1.7.18/docs/content/docs/plugins/2fa.mdx). The release's 2FA documentation distinguishes passwordless factor management from enforcement on sign-in. The GitHub Advisory API query filtered to `better-auth@1.7.18` returned zero matching public records. Retain disabled cookie caching in the design given [GHSA-xg6x-h9c9-2m83](https://github.com/advisories/GHSA-xg6x-h9c9-2m83).

A Node import probe assembled the generated Prisma client, PostgreSQL driver adapter, Better Auth Prisma adapter and magic-link/2FA plugins. It found nine server functions: `getSession`, `revokeSession`, `revokeSessions`, `signOut`, `signInMagicLink`, `magicLinkVerify`, `enableTwoFactor`, `verifyTOTP` and `verifyBackupCode`. Better Auth logged that the one-model probe omitted `user`, `session`, `account`, `verification` and `twoFactor`. This verifies function availability only. No request or query exercised those functions. D04 remains open until the application verifies session-bound proof, first-factor-only rejection on all admin operations, factor enrollment, replay prevention and recovery against real PostgreSQL.

**M1 remains blocked before application implementation.** The branch has no application schema, migrations, auth routes, security tests or implementation lockfile. Unit and integration tests executed: 0. Red/green evidence: none. App migrations, lint, strict typecheck, production build and full project audit were not run. All 99 acceptance rows remain `NOT WRITTEN` and `PENDING`. There is no implemented next-request denial path. The proposed control above requires a fresh database session and user lookup on each protected request with cookie caching disabled. After suspension commits, the deleted session or suspended user must cause denial when the unchanged cookie is presented. This scenario still needs real HTTP and PostgreSQL evidence.

Resumption starts with Docker Desktop running and a successful daemon check, followed by the private PostgreSQL/Mailpit probe and release-matched authentication verification. No M1 sign-off has been reached. **M2 has not started.**
