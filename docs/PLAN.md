# Milestone plan and review history — SPEC 1.3 (historical M0/M1 sections retained)

Current gate: **M3 v1.3 founder policy decided (18 questions), implementation NOT VALIDATED against new policy, SEC-025/OPS-021 BLOCKED**. M3 v1.2 fictional-only engineering previously reported 44 tests passed in each environment; the new platform-terms, specialist-reviewer, six-month validity, competitor-exclusion and related policy controls are unimplemented/unverified. Real admissions remain disabled; PR #5 must stay draft/unmerged and M4 must not begin. M1 merged into main at `4411c96`. The M0 and M1 sections below retain their historical status.

Status: **M0 CONDITIONALLY APPROVED by the Founder on 5 November 2026 (Asia/Kolkata), subject to the explicit decisions and deadlines below. M1 NOT STARTED and NOT AUTHORIZED by this documentation task.** The Founder accepted the fresh prerequisite evidence from the latest M0 review, rejected E01, approved narrowed E01-R, retained D04 as a mandatory M1 design blocker and provisionally decided D05 subject to qualified legal review. This change records those decisions for PR review; it does not select storage, finalize admin authentication, implement policy or authorize application code. No environment configuration was changed or published.

Approval reference: Founder's explicit seven-point conditional M0 approval in this task on 5 November 2026, including the instruction to update PLAN/RISKS on a new branch and stop before M1. This is an explicit decision record, not approval inferred from merged PR #1. Baseline for this update: main `53eb4833c817e66ed3cfed5e9918bf3bb39146e5`.


## Initial inspection and prerequisite history — superseded by fresh verification below

Baseline: `0cfd006bb162313ddb31a3122c58a5baa5617752`, origin `fifthdivisionghost/business-marketplace`, main. `git status --porcelain=v1` was empty; `git ls-files` contained only `docs/SPEC.md`. No existing agent instructions, dependencies, lockfiles, CI, version pins, tests or application code were present. The original seven files comprise the M0 package. The earlier correction changed PLAN, ACCEPTANCE and RISKS. This approval-record update changes PLAN and RISKS only; SPEC and ACCEPTANCE are unchanged.

| Check / exact operation | Initial historical result | Interpretation |
| --- | --- | --- |
| `node --version`; `npm --version` | v24.22.1; 11.9.0 | Available; project compatibility is not yet build-verified |
| `docker --version`; `docker compose version` | 29.9.2; v2.40.3 | CLI and Compose available |
| `docker info --format '{{.ServerVersion}}'` | 29.9.2, exit 0 with approved runner escalation | Daemon reachable; no DB/scanner container integration has run |
| `git ls-remote origin HEAD` | baseline SHA, exit 0 with escalation | Existing scoped GitHub read authentication works; no API/push claim |
| `free -h`; `df -h /workspace` | 33 GiB visible RAM, about 60 GiB available filesystem | Snapshot, not a guaranteed container budget or measured scanner capacity |
| Runtime status and `/etc/codex/network-policy.json` | Initial instance running/connected; restricted HTTP policy enforced; package-manager preset; no VPN, secrets, runtime-variable bindings or outbound identities | No production credential or private-service readiness claim |

Network checks used Python `urllib.request.urlopen(url, timeout=20)` through inherited proxy and CA with TLS verification. Approved command-runner escalation is needed for some network/Docker operations; sandbox errors alone do not establish infrastructure failure. No credential values were inspected or printed. No package or container was installed.

| Source request | Original M0 observation (not retried in this correction) |
| --- | --- |
| `https://registry.npmjs.org/<package>/latest` for the packages below | HTTP 200; candidate metadata inspected |
| `https://github.com/advisories/GHSA-xg6x-h9c9-2m83` | HTTP 200; advisory reachable; full newer-advisory review remains open |
| POST `https://registry.npmjs.org/-/npm/v1/security/advisories/bulk` with `{"better-auth":["1.7.17"]}` | HTTP 200, `{}`; endpoint accessible, not a dependency-tree audit or proof of safety |
| `https://api.osv.dev/v1/query` | Proxy CONNECT 403; independent audit source unavailable |
| Better Auth session/MFA documentation website | Proxy CONNECT 403; official source mirrors below reachable |
| `https://garagehq.deuxfleurs.fr/documentation/` | Proxy CONNECT 403; attempted GitHub mirror `deuxfleurs-org/garage/main/README.md` returned 404 |
| `https://docs.clamav.net/` | Proxy CONNECT 403; official Docker documentation source below reachable |
| SeaweedFS and Mailpit official GitHub repositories | HTTP 200; README source reviewed |

Official source documents read through `raw.githubusercontent.com` (HTTP 200):

- `better-auth/better-auth/main/docs/content/docs/concepts/session-management.mdx`: database sessions, cookie-cache and revocation documentation.
- `better-auth/better-auth/main/docs/content/docs/plugins/2fa.mdx`: MFA, backup codes, and warning that noncredential login methods are not gated by default.
- `better-auth/better-auth/main/docs/content/docs/adapters/prisma.mdx`: Prisma/PostgreSQL adapter; current main describes Prisma 7 driver adapter configuration.
- `seaweedfs/seaweedfs/master/README.md`: S3 support, architecture and Apache-2.0 license reference.
- `axllent/mailpit/develop/README.md`: SMTP capture/API, Docker installation, local ports 1025/8025. Maintenance/release security review still required before pinning.
- `Cisco-Talos/clamav-documentation/main/src/manual/Installing/Docker.md`: official images and memory considerations, including reload overhead. Its dated memory guidance is not a measured sizing result.

Mutable main/master documentation is discovery evidence, not proof of API behavior for an installed version. Tag/commit matching, source integrity and installed-version integration verification remain required. No remembered API is treated as verified.

## Fresh prerequisite verification — accepted by the Founder

Evidence collected during the 4 November 2026 M0 review, starting at 22:25:46 IST (16:55:46 UTC), and accepted on 5 November 2026. The earlier CONNECT 403 failures above are retained as history, not current blockers. The review used inherited proxy/CA trust, verified TLS and approved command-runner escalation; no credentials were printed. These are actual response/content observations, not conclusions drawn solely from an unrestricted network policy. No application dependencies were installed or integration tests run.

| Source / operation | Fresh observed evidence | Limit / conclusion |
| --- | --- | --- |
| Managed runtime status and network policy | Current observations running/connected; unrestricted HTTP policy enforced | Policy alone is not proof of endpoint access; actual requests below succeeded |
| `https://registry.npmjs.org/<package>` | HTTP 200 metadata for Next, React/React DOM, TypeScript, Prisma/Client, Better Auth/auth Prisma adapter, Prisma PostgreSQL adapter, pg, Vitest, Playwright, Tailwind, Zod and shadcn | Version candidates and engines/peers inspected; not installed compatibility or a lockfile |
| Better Auth session/MFA/Prisma/admin official docs | HTTP 200 at `https://www.better-auth.com/docs/concepts/session-management`, `/docs/plugins/2fa`, `/docs/adapters/prisma`, `/docs/plugins/admin` (successful redirect to better-auth.com) | Documents DB session/revocation, Prisma/PostgreSQL, suspension/admin revocation, MFA and recovery APIs; application integration remains unverified |
| Release-matched Better Auth source | GitHub `v1.7.17` resolves to `e3ae9e1c9dac173725d4fbfd7b5a0a8bbd2859ea`; source package.json reports 1.7.17; session/MFA/Prisma/admin docs and MFA/admin implementation returned HTTP 200 under that commit | Immutable source verification; no installed-version integration claim. Source base: `https://raw.githubusercontent.com/better-auth/better-auth/e3ae9e1c9dac173725d4fbfd7b5a0a8bbd2859ea/`; paths `docs/content/docs/concepts/session-management.mdx`, `docs/content/docs/plugins/2fa.mdx`, `docs/content/docs/adapters/prisma.mdx`, `docs/content/docs/plugins/admin.mdx`, `packages/better-auth/src/plugins/two-factor/index.ts` and `packages/better-auth/src/plugins/admin/admin.ts` |
| `https://api.github.com/advisories/GHSA-xg6x-h9c9-2m83` | HTTP 200; critical, affected `<1.4.9`, first patched 1.4.9 | Confirms cache-bypass advisory; cookieCache remains disabled regardless of patched version |
| GitHub `advisories?ecosystem=npm&affects=better-auth&per_page=100` | HTTP 200; 27 records, one withdrawn. Newer GHSA-965c-763c-88jm (critical) and GHSA-r4xp-prcw-77qf (high) first patched in 1.7.7; returned ranges do not identify stable 1.7.17 as affected | Bounded advisory review, not absence-of-vulnerabilities proof or a full dependency-tree audit |
| POST `https://api.osv.dev/v1/query` with npm package better-auth, version 1.7.17 | HTTP 200, `{}` | Direct-version query only |
| POST `https://registry.npmjs.org/-/npm/v1/security/advisories/bulk` with `{"better-auth":["1.7.17"]}` | HTTP 200, `{}` | Direct-version query only; full lockfile/dependency-tree audit remains mandatory at M1 |
| `https://api.github.com` and read-only main fetch | HTTP 200; authenticated GitHub advisory queries and `git fetch origin main` succeeded | Scoped API/Git access verified |
| Garage official documentation/source | HTTP 200: `https://garagehq.deuxfleurs.fr/documentation/quick-start/`, `/documentation/reference-manual/s3-compatibility/`, `/documentation/reference-manual/cli/`, `/documentation/connect/backup/`; canonical source `https://git.deuxfleurs.fr/Deuxfleurs/garage`, raw LICENSE and release API reachable | The documentation index itself is a JavaScript redirect; its quick-start destination was fetched. Private behavior/recovery are not tested |
| SeaweedFS official docs/license/release | HTTP 200: `https://github.com/seaweedfs/seaweedfs/wiki/Amazon-S3-API`; official wiki Security-Configuration, S3-Bucket-Policies and Data-Backup sources; canonical LICENSE and latest-release API | Sourced preliminary comparison below; final release/deployment review deferred only by E01-R |
| `https://docs.clamav.net/manual/Installing/Docker.html` | HTTP 200 | Documentation only; no scanner test or measured capacity |
| Prisma PostgreSQL docs and exact `prisma/7.10.1` registry metadata | HTTP 200 | Supports candidate/API preparation; no build or migration claim |
| Official Mailpit/Garage/SeaweedFS release APIs | Mailpit v1.33.0 (31 October 2026); Garage v2.5.0 (24 October 2026); SeaweedFS 4.52 (2 November 2026) | Recency is maintenance evidence, not an approved version pin or security/support guarantee |
| Tool/daemon checks | Node v24.22.1; npm 11.9.0; Docker 29.9.2; Compose v2.40.3; `docker info --format '{{.ServerVersion}}'` returned 29.9.2, exit 0 | Docker available; no PostgreSQL/mail/scanner/storage container integration run |

Fresh evidence closes the M0 source-access and Docker-availability blockers described by SPEC §2. It does not close D04, approve an installed dependency set, satisfy any application acceptance test or replace legal/human evidence.

## Conditional approval, exception decisions, owners and deadlines

| Decision / requirement | Approved status and boundary | Accountable owner / evidence responsibility | Deadline |
| --- | --- | --- | --- |
| M0 | CONDITIONALLY APPROVED; fresh prerequisite verification accepted. This task remains documentation-only; M1 must not start | Founder / engineering records evidence | Record in this PR before any implementation; await further instruction after the PR |
| E01 original network-access waiver | REJECTED: required source access is available. Historical network failures are not waived or treated as current failures | Founder / engineering | Decision recorded now; do not invoke E01 |
| E01-R narrowed storage timing exception | APPROVED: only final release-specific object-storage evaluation, licensing/security review, recovery assessment and human-approved storage selection may be deferred | **Owner: Founder. Engineering responsible for providing evidence** | **Before M5a begins or any earlier storage use, whichever comes first** |
| D04 admin authentication/MFA | OPEN; mandatory M1 design blocker. Verify and finalize supported enforcement for every enabled login method before implementing affected admin flows. If secure supported design cannot be established, STOP; no invented API or bypass | Engineering / Founder reviews the design; engineering provides release-specific evidence and real tests | Before implementing affected admin flows; all M1 criteria required before its STOP review gate |
| D05 NDA policy | PROVISIONALLY ACCEPTED: new versions affect new requests; existing grants bind their accepted version unless explicitly superseded. Upon supersession require renewed NDA acceptance **and fresh seller approval before access resumes** | Founder owns provisional decision; engineering records policy/evidence; qualified counsel performs legal review | Qualified legal review and policy confirmation **before M4** |
| M1 dependency/security acceptance | Exact dependency version pins, committed lockfile, full dependency-tree security audit, real integration tests and every M1 acceptance criterion remain mandatory | Engineering provides evidence / Founder reviews at the M1 STOP gate | Verify exact installed APIs before use; complete all M1 criteria **before M1 review gate** |
| Permanent acceptance contract | All 99 requirements and IDs preserved: SEC 58, FUNC 22, OPS 19. None passed, waived, weakened or deleted by M0 approval | Engineering maintains traceability / Founder reviews | Every milestone; existing evidence deadlines retained |

E01-R is a documented, explicitly Founder-approved timing exception to the M0 storage-evaluation planning contract in SPEC §2–3, not a blanket waiver or a change to SPEC.md itself. Its scope excludes M0 network verification (now performed), all M1 prerequisites, admin MFA, exact version/API checks, dependency audits, private-storage authorization and all storage security requirements. OPS-008 and all related SEC/OPS requirements remain open and retain their IDs/security intent; the only exception impact is the final evaluation/selection deadline stated above. No object store is selected or authorized for use now. Founder must approve the final selection after engineering provides the release-specific evidence before either deadline trigger. Incomplete licensing/security or recovery evidence blocks that selection and M5a/earlier storage use; an extension would need another explicit human decision, not silent rollover. Residual risks are late incompatibility, licensing constraints, recovery complexity, schedule delay and rework.

D05 is a provisional interpretation/clarification of the accepted SPEC 1.1 default, recorded by explicit Founder decision rather than chosen by engineering. Fresh seller approval is required in addition to renewed acceptance after supersession; acceptance alone cannot resume access. Expired/revoked grants must not be automatically revived or scopes expanded. Applicable buyer/seller/listing state, resource scope and current authorization must still pass. Replacement-version binding, immutable acceptance evidence, fresh approval evidence and grant/audit transitions require qualified legal review and final design before M4. This decision neither supplies legal sign-off nor implements the policy. SEC-031 through SEC-034 remain unchanged and must test both ordinary publication and supersession paths under this policy.

The Founder approved M0 conditionally, not implementation in this turn. Stop after this documentation PR. All subsequent milestone STOP gates and the separate M7 public-release gate remain in force.

## Version and dependency plan

Registry observations are **candidates only**, not installed pins, support guarantees or approved compatibility. Do not install on M0. After approval and blocker resolution, check release notes/security/engines and version-matched docs, select exact direct dependencies, pin Node/npm, commit a lockfile and use `npm ci`. Treat shadcn as generated source plus pinned generator; inventory its actual generated dependencies. Pin container images by verified digest after selecting supported PostgreSQL, storage, Mailpit and ClamAV releases.

| Package | Registry candidate observed | Remaining validation |
| --- | --- | --- |
| next | 16.4.5 | App Router, Node >=20.9, production streaming/cache behavior |
| react / react-dom | 19.3.1 / 19.3.1 | Matching render/runtime compatibility with Next |
| typescript | 7.0.2 | Strict mode and Prisma/Next tooling compatibility |
| prisma / @prisma/client | 7.10.1 / 7.10.1 | Matching stable candidates; driver adapter/schema/auth generation verification |
| better-auth | 1.7.17 | Release-specific docs/source and bounded advisory queries verified in accepted review; exact installed behavior, full dependency-tree audit and D04 remain open |
| tailwindcss | 4.3.4 | Next integration and accessibility review |
| zod | 4.6.7 | Server schemas and serialization |
| vitest | 5.1.0 | Node ^22.12 or ^24 or >=26; runner compatibility |
| @playwright/test | 1.64.1 | Browser artifact download and real browser/system dependencies |
| shadcn | 4.23.0 | Exact CLI/generated component dependencies and review |

Important conflict: registry `prisma/latest` returned **8.0.0-rc.30**, while `@prisma/client/latest` returned 7.10.1. Queried full metadata and selected highest non-prerelease 7.10.1 for both as a provisional matching pair. Better Auth metadata advertises Prisma 5/6/7, not 8. Never blindly install `latest`. Further direct packages (driver adapter/pg, auth adapter, mail and storage clients, build plugins, type packages) must be evaluated and pinned when selected; this is not a complete lockfile. Compatibility is unresolved until installation/build/integration evidence exists.

## Architecture and trust boundaries (proposed)

One deployable Node.js Next.js App Router application, strict TypeScript, server-only service modules, PostgreSQL/Prisma, Better Auth, Zod, Tailwind and reviewed shadcn components. Keep the dependency set minimal; no premature microservices. Background scan orchestration may run as a separate process in the same project with persisted jobs and bounded retry. No queues/processes are implemented at M0.

Public route -> public teaser query -> allowlisted public DTO. Public queries never join confidential detail. Private route -> validated current DB session/user/role -> resource authorization -> transaction/service -> private response with explicit cache controls. Download -> the same authorization plus document-specific release/CLEAN policy -> private S3 read -> Node streaming gateway -> durable delivery audit. No public object URL. All writes validate inputs, CSRF and origin; public metadata, error and logging paths cannot receive private fields.

Database-backed sessions with cookieCache disabled. Every protected request rechecks session revocation, suspension and current roles. Proposed general-user login: magic link with Mailpit locally, subject to release-specific verification. Proposed admin control: deny admin access after every first-factor login until a server-recorded, session-bound MFA challenge completes. Better Auth's default 2FA does not gate OAuth/magic links. Do not assume `allowPasswordless` changes this. If an audited supported challenge flow cannot be proven, keep admins isolated local-only and stop for a design decision rather than inventing APIs.

First-admin bootstrap proposal: operator-run command over a restricted DB role, explicit target identity, transactionally audited grant, no HTTP route/client role input, no automatic startup execution. Production operator access must be narrowly authorized and the command disabled by default after initial provisioning. Initial admin remains MFA-pending until enrollment and challenge completion. Recovery requires single-use backup codes, throttling, fresh identity verification, session revocation where appropriate, independent operator review for lost-factor reset and a complete audit trail. Exact APIs and recovery procedure need M1 review and real tests.

## Schema sketch and invariants (not migrations)

| Model group | Planned relationships and constraints |
| --- | --- |
| User, UserRole, Session, Account, AdminMfaRecoveryEvent | Unique role per user; DB session expiry/revocation; current suspension; server-side session-bound MFA evidence; provider IDs unique; recovery events audited |
| BusinessListing, ListingConfidentialDetail, ListingReview, TeaserRiskReview | Exactly one seller FK; stored Starter segment; private detail one-to-one; immutable unique public ID; lifecycle/publication constraints; reviewed coarse bands; review actor/time/checklist |
| NdaVersion, NdaAcceptance, AccessRequest, AccessGrant | Immutable text/hash/version; acceptance buyer/listing/version/time/evidence; scoped grant seller approval, buyer/listing, expiry/revocation; version FK; supersession state |
| Document, DocumentScan, DocumentAccessAudit | Listing/owner FKs; unique opaque object key; distinct scan/release states; signatures/time/failure evidence; append-only delivery attempts and terminal states |
| InquiryThread, Message, AdminMessageReadAudit | Unique buyer+listing thread; membership checked per request; indexed bounded pagination; mandatory reason/actor/time/thread for each moderator read |
| Deal, DealTransition, AuditEvent | Validated state/role transition; append-only old/new/actor/time/note; transactionally consistent history/audit |
| PrivacyRequest, consent records, rate-limit records | Authenticated subject/status/retention decision; PostgreSQL distributed limit keys/expiry; data minimization and retention pending counsel |

Use foreign keys, uniqueness, lifecycle constraints and indexes on owner, listing, buyer, status, expiry and pagination keys. No Professional organizations or team permissions. Do not set unreviewed deletion cascades on NDA/audit evidence. No database changes exist in this milestone.

## Storage comparison and local services

Required object operations: private bucket creation/policy, put/head/get/delete, metadata, bounded stream cancellation and restart durability; multipart only if justified by approved size limits. Test denial for anonymous and wrong credentials, scoped access and backup/restore. Server gateway mediates downloads; browser-facing presigned reads are excluded.

| Criterion | Garage | SeaweedFS |
| --- | --- | --- |
| Source evidence | Official docs, canonical source, LICENSE and release API HTTP 200 in accepted review | Official S3/security/policy/backup docs, LICENSE and release API HTTP 200 |
| Operations/security | Compatibility table marks put/head/get/delete and multipart implemented; uses per-key/per-bucket permissions, not AWS ACL/bucket-policy semantics. Actual private access/limits/consistency NOT TESTED | S3 gateway/policies documented; filer/volume interfaces also need protection. Actual private authorization, release/client compatibility and limits NOT TESTED |
| License | Canonical LICENSE AGPLv3; selected release/deployment obligations still require review under E01-R | Canonical LICENSE Apache-2.0; selected release and bundled components still require review under E01-R |
| Maintenance | Stable v2.5.0 published 24 October 2026; support/security assessment still open | Release 4.52 published 2 November 2026; support/security assessment still open |
| Backup/restore | Retrieved backup-client page describes Garage as a backup destination, not a verified backup of Garage itself. Native metadata/object recovery unresolved | Backup docs describe coordinated volume/filer metadata restore and paused writes in the example; deployment-specific consistency/restore NOT TESTED |
| Complexity | Distributed layout, permission model, licensing and native recovery need operator evaluation | Master/volume/filer/S3 surfaces add security/backup coordination; local topology/cost still unverified |
| Provisional decision | Retain as candidate; source-access blocker resolved; NOT selected | First evaluation candidate only; NOT selected or approved for use |

No original MinIO community default. This is a sourced preliminary comparison, not a completed release-specific evaluation or a claim of production readiness. Under approved E01-R, the Founder owns final approval and engineering must provide licensing/security/recovery evidence before M5a or earlier storage use. No storage selection is implied by conditional M0 approval.

Planned Compose: PostgreSQL and maintained pinned Mailpit from M1; private object store when its evaluation is approved; ClamAV from M5a. Bind development management interfaces locally and use fictional seeds. Do not claim any service boot, migration, scanner, mail or storage integration was tested. Production email provider undecided; notification failure/retry policy must be designed. Never log magic links.

## Deployment and capacity constraints

Long-lived Node runtime with bounded request/body sizes, streaming and real disconnect detection, service timeouts, durable audit persistence and DB transactions. No assumption that serverless fits these requirements. Test authorization immediately before fetch; revocation cannot retrieve copies or retroactively stop bytes already obtained. For concurrency define authorization relative to committed revocation and test real races; document any inability to make stronger guarantees.

Measure ClamAV idle/scan/reload peak RAM, signature/temp disk, timeout, signature freshness and storage growth at M5a; use official docs and observed metrics. Current host memory/disk snapshots are not scanner measurements. CPU quota, production budget/cost, replication, backup recovery targets, throughput, document size/type limits and log durability remain undecided. Avoid costly builds/images at M0 because no implementation target exists.

## Milestones and gates

| Milestone | Deliverable / required checks | Exit |
| --- | --- | --- |
| M0 | Seven planning files, permanent matrix and accepted fresh source/Docker evidence; conditional approval and explicit decisions recorded here | CONDITIONALLY APPROVED by Founder; stop after documentation PR; M1 not authorized in this task |
| M1 | Pinned foundation, auth/roles/bootstrap/MFA/local mail/PostgreSQL; real suspension/revocation/role/MFA tests; audit/lint/typecheck/build | STOP |
| M2 | Seller lifecycle and confidential/public split; publication and owner tests; fictional seeds | Own checks and commit; then continue unless blocker |
| M3 | Banded discovery; real API/HTML/cache leakage/differential tests; manual re-identification review | STOP |
| M4 | Immutable NDA and scoped grants; full deny/allow/version/concurrency matrix; supersession requires renewed acceptance and fresh seller approval | STOP; qualified legal review before M4; provisional policy is not legal sign-off |
| M5a | Private quarantine and real scanner clean/EICAR/failures/staleness; image/signature/capacity evidence | STOP; no buyer download claimed |
| M5b | Seller release and authenticated gateway; real storage and forced-socket-abort audit test | STOP |
| M6 | Unique paginated inquiry, moderation per-read audit and transactional deal state/history | Own checks and commit; then continue unless blocker |
| M7 | Distributed limits, privacy/retention, backups/restore, monitoring/incident response, regression and deployment evidence | Separate explicit PUBLIC-RELEASE gate |

All 99 acceptance requirements remain NOT WRITTEN: 97 have planned automated verification (SEC-025 also requires human evidence), and OPS-016/OPS-019 are human-only evidence requirements. No application red/green evidence exists at M0. Later audits must include the complete lockfile/dependency tree; the advisory endpoint probe is not a substitute. Founder interviews run separately alongside M1, with real participants and no invented findings.

## Decision and conflict log

- D01: Founder conditionally approved M0 on 5 November 2026 and authorized this PLAN/RISKS update, commit and new PR only. Stop before M1; no environment draft edits or publication.
- D02 (source-access CLOSED; storage evaluation DEFERRED under E01-R): Founder accepted fresh source/API/Docker prerequisite evidence. E01 network waiver REJECTED; narrowed E01-R APPROVED with Founder as owner and engineering as evidence provider, due before M5a or earlier storage use. Essential M1 security/tooling prerequisites remain binding.
- D03: Latest Prisma tag is a prerelease and outside advertised Better Auth Prisma compatibility. Propose matching stable 7.10.1 subject to actual compatibility validation.
- D04 (OPEN — mandatory M1 design blocker): Founder requires verified, finalized admin authentication and MFA enforcement for every enabled login method before implementing affected admin flows. Engineering must supply release-matched API/design evidence for session-bound completed MFA, enrollment/recovery, fresh sessions and every admin read/action, including built-in plugin endpoints. Default plugin MFA and allowPasswordless do not gate magic-link/OAuth automatically. No method has been finalized. If secure supported design cannot be established, STOP rather than inventing an API or bypass. Local isolation is not permission to bypass this design blocker.
- D05 (PROVISIONALLY ACCEPTED by Founder; qualified legal review OPEN before M4): New NDA versions affect new access requests; existing grants remain bound to the accepted version unless explicitly superseded. Supersession requires renewed acceptance AND fresh seller approval before access resumes; no automatic acceptance-only reactivation. Preserve scope/current party checks and never automatically revive expired/revoked grants. Engineering must finalize replacement-version/grant/audit evidence semantics following qualified legal review before M4; SEC-031 through SEC-034 remain unchanged.
- D06: Role-based current-request authorization conflicts with caching convenience; disable cookie/privilege caches. Define revocation linearization at committed DB state; streaming cannot recall prior bytes.
- D07: Privacy deletion may conflict with NDA/audit retention and possible DPDP Rule 8(3). No automatic evidence deletion before authoritative legal review.
- D08: Scanner freshness threshold, file limits, contact warning/block policy, precise deal transition permissions, admin recovery operator procedure, production email/storage/runtime and recovery objectives are unresolved. Decide before respective milestone; keep prerelease private.
- D09: M0 has no manifest/test runner: lint/typecheck/build/full dependency audit are NOT APPLICABLE at this stage, not passed. All integration tests remain NOT WRITTEN. Documentation checks cannot establish security correctness.

## Evidence ownership and per-milestone verification

- SEC-013: inventory all M1 auth mutation routes and test CSRF plus Origin/Fetch Metadata, including custom handlers and nonmutating GET behavior. Each later milestone adds its own new mutation routes and negative tests before exiting that milestone; M7 regression is additional coverage, not a deferral.
- SEC-025: automated leakage/filter tests must be accompanied by a human review record (`docs/reviews/M3-TEASER-REVIEW.md`, planned) with concrete fictional examples of small-town/specialty/revenue combinations, reviewer/date, before/after generalization or suppression, rationale and residual risks. Examples are future review inputs, not evidence of a review already conducted. No automated test or checklist proves anonymity.
- OPS-016: the planned legal evidence register identifies authenticated authoritative Gazette/MeitY sources, exact provisions/versions and applicability, unresolved questions, decisions and dated qualified counsel sign-off. Before implementing deletion, counsel must resolve retention versus erasure and NDA/audit evidence; M7 release still requires applicable legal closure. Automated tests may later check that code follows the approved policy, but cannot provide legal verification or replace counsel.
- OPS-019: founder-led commercial validation starts alongside M1. Track at least five real eligible owner interviews in a separate commercial register with date, appropriately protected participant/evidence reference, eligibility, actual responses on all required topics, founder synthesis and limitations. Store identifying/raw material securely with consent as appropriate; do not commit personal/confidential interview material. The engineering matrix references the commercial record, not an executable integration test. Interviews are neither conducted nor fabricated here; M7 tracking does not postpone the alongside-M1 timing or turn market validation into a software test.

## Earlier documentation validation and review evidence — historical

Run from `/workspace/business-marketplace`: `git diff --check`; Python standard-library check of required files, unique contiguous SEC/FUNC/OPS IDs, nine table columns, NOT WRITTEN statuses, explicit planned test/implementation paths, local Markdown links and blank secret variables; `git diff --exit-code -- docs/SPEC.md`. Exact validation source and observed output are recorded below after execution. No external Markdown linter is configured; formatting checks cover whitespace/table/link/contract structure, not prose or complete security coverage.

Review package: seven documentation/config-template files only; no functions or actual model changes. The proposed model and request paths above, permanent acceptance attack cases, RISKS and STUBS provide the M0 review scope. Commit hash is reported in the final chat (cannot embed its own commit hash). Source access is now verified and accepted; remaining work is installed-version/M1 acceptance, D04 design, approved E01-R closure and qualified legal review of the provisional D05 policy. M1 has NOT started.

### Executed documentation checks

The first Git whitespace/status invocation was accidentally run from `/workspace` and returned exit 128 (not a repository); rerun from the checkout below. This was a command working-directory error, not a repository failure.

From `/workspace/business-marketplace`, `python3 /tmp/check_m0.py` passed: seven required files, local Markdown links, whitespace/newlines, blank secret template values, unique contiguous IDs and complete nine-column contracts; counts SEC 58, FUNC 22, OPS 19. `git diff --exit-code -- docs/SPEC.md` returned exit 0. Before commit, `git diff --cached --check` must return exit 0. Full checker source follows so the temporary helper need not be retained:

```python
from pathlib import Path
import re, collections
files = ['AGENTS.md', 'README.md', '.env.example', 'docs/PLAN.md',
         'docs/ACCEPTANCE.md', 'docs/RISKS.md', 'docs/STUBS.md']
for name in files:
    p = Path(name)
    text = p.read_text()
    assert text.endswith('\n')
    assert all(line == line.rstrip() for line in text.splitlines()), name
    for target in re.findall(r'\]\(([^)]+)\)', text):
        if '://' not in target:
            assert (p.parent / target.split('#')[0]).exists(), (name, target)
rows = [line for line in Path('docs/ACCEPTANCE.md').read_text().splitlines()
        if re.match(r'\| (SEC|FUNC|OPS)-\d{3} \|', line)]
counts = collections.Counter()
for row in rows:
    cols = [cell.strip() for cell in row.strip('|').split('|')]
    assert len(cols) == 9
    prefix = cols[0].split('-')[0]
    counts[prefix] += 1
    assert cols[0] == f'{prefix}-{counts[prefix]:03}'
    assert '(planned)' in cols[4] and '(planned)' in cols[5]
    assert '::' in cols[5]
    evidence = {
        'OPS-016': 'None; not collected',
        'OPS-019': 'None; not collected',
        'SEC-025': 'None; tests not executed; human review not collected',
    }.get(cols[0], 'None; not executed')
    assert cols[6:] == ['NOT WRITTEN', evidence, 'PENDING']
    if cols[0] in {'OPS-016', 'OPS-019'}:
        assert 'tests/integration/' not in cols[5]
        assert 'no executable test' in cols[5]
assert counts == {'SEC': 58, 'FUNC': 22, 'OPS': 19}
for line in Path('.env.example').read_text().splitlines():
    if line and not line.startswith('#'):
        key, value = line.split('=', 1)
        assert re.fullmatch('[A-Z][A-Z0-9_]*', key)
        if any(word in key for word in ['SECRET', 'PASSWORD', 'ACCESS_KEY', 'DATABASE_URL']):
            assert value == '', key
print('PASS: seven files, local links, whitespace, env template, 99 IDs and row contracts')
print(dict(counts))
```

Application tests: 0 executed; all 99 acceptance requirements remain NOT WRITTEN, not passed or skipped. OPS-016 and OPS-019 require human evidence rather than executable tests; SEC-025 additionally requires concrete human-review evidence. Lint/typecheck/build/full dependency-tree audit cannot execute because there is no application or manifest/lockfile; these are unrun, not successful. npm advisory-source access alone is not an audit. No security red/green output or real database/scanner/download evidence is claimed.

### Earlier targeted M0 correction validation — historical

Run the updated embedded Python checker from the checkout, plus `git diff --check` and `git diff --exit-code 60763bf0c804a19e6974aea56e12d9f7f5f803bd -- docs/SPEC.md`. Compare all matrix IDs against that baseline and require the same ordered 99 IDs; require untouched rows to match exactly except SEC-013, SEC-025, OPS-016 and OPS-019. Check that the correction diff contains only PLAN, ACCEPTANCE and RISKS. The correction adds no application tests, legal sign-off, interview evidence or approved exception. Commit and PR results are reported in chat after these checks.

Correction results: updated embedded checker PASS (SEC 58, FUNC 22, OPS 19); baseline ordered-ID and unchanged-row comparison PASS (only SEC-013, SEC-025, OPS-016, OPS-019 changed); authorized three-file scope check PASS; `git diff --check` and unchanged-SPEC comparison both exit 0. No application or integration tests executed.

## Conditional approval documentation validation — 5 November 2026

This update changes only PLAN and RISKS on a new branch from main `53eb4833c817e66ed3cfed5e9918bf3bb39146e5`. Run the embedded documentation checker, whitespace/local-link checks, compare ACCEPTANCE and SPEC byte-for-byte with that baseline and verify all ordered 99 IDs/statuses are unchanged. Check decision consistency: M0 conditionally approved; E01 rejected; E01-R approved with Founder/engineering and pre-M5a-or-earlier-use deadline; D04 open before affected implementation; D05 provisional with both renewed acceptance and fresh seller approval plus qualified legal review before M4. Exact pins, full dependency-tree audit, real integrations and every M1 criterion are required at the M1 review gate. Results and commit/PR identifiers are reported in chat. No application test or legal/human verification is claimed by documentation validation; M1 remains unstarted.

Validation result: embedded documentation checker PASS (SEC 58, FUNC 22, OPS 19); authorized two-file scope, unchanged SPEC/ACCEPTANCE bytes, Markdown table structure and approval/owner/deadline consistency checks PASS; `git diff --check` exit 0. No application or integration tests executed.


## M1 prerequisite review — 5 November 2026

The current user instruction explicitly authorizes M1 only and supersedes the previous documentation-task-only boundary. Baseline main: `ebd2452e95d2f736a509cafe6b715233ec974949`. The environment initially attached an unrelated bunk-planner checkout; repository discovery located the intended business-marketplace repository. A clean clone under `/workspace/work/business-marketplace` is used because the intended repository was absent; no worktree was created. Branch: `feat/m1-auth-security`.

Current runtime: Node 24.19.0, npm 11.9.0, Docker client/server 28.4.0, Compose 2.40.3. Managed runtime running/connected, restricted package-manager egress enforced, no production secret bindings or VPN. Local-socket Docker info succeeded. Registry metadata fetched with TLS verification for all direct candidates. Stable Prisma is 7.10.1; latest tag is 8.0.0-rc.30 and is rejected. Next 16.4.5, React/DOM 19.3.1, Better Auth/Prisma auth adapter 1.7.17, matching Prisma client/driver/CLI 7.10.1 advertise compatible peers/engines. Exact installed API/type/build checks remain required. No remembered version is treated as verified.

Official Better Auth website currently returns proxy CONNECT 403. Release-tagged official source on raw.githubusercontent.com is accessible (HTTP 200), including v1.7.17 session-management, Prisma, magic-link, hooks and two-factor documentation and the corresponding implementation. This is a supported source path, not a bypass of a blocked destination. Source base: https://raw.githubusercontent.com/better-auth/better-auth/v1.7.17/ . Paths: `docs/content/docs/{concepts/session-management,concepts/hooks,adapters/prisma,plugins/2fa,plugins/magic-link}.mdx`; `packages/better-auth/src/plugins/{magic-link/index,two-factor/index,two-factor/totp/index,two-factor/backup-codes/index,two-factor/verify-two-factor,two-factor/schema}.ts`. Installed package integrity and actual behavior must corroborate these sources.

### D04 proposed design — supported session re-verification; OPEN

Enable magic-link login only, for buyers, sellers and administrators. No credentials, OAuth, passkeys, email OTP, trusted devices or admin plugin endpoints are enabled/exposed. `twoFactor({allowPasswordless:true})` permits enrollment and management; it does not enforce magic-link MFA. Instead, the application's server boundary requires a separate database `MfaProof` keyed to the exact active Session ID for every admin read and mutation. A successful documented `auth.api.verifyTOTP` or `auth.api.verifyBackupCode` call on the current DB session may create that proof; a first-factor login never does. No client field or `twoFactorEnabled` alone supplies proof. Enrollment confirmation can rotate the session, so proof must bind the resulting server-validated session, never the old one. Proof is stored separately to prevent the plugin's session-copy enrollment logic from copying privilege.

Expose a narrow application HTTP API, not the complete Better Auth catch-all. Invoke supported server APIs behind current-session/suspension/role, CSRF and method checks. Raw plugin enable/disable/get-URI/generate-backup-code/verification endpoints are unreachable. Initial enrollment requires a fresh first-factor session and designated admin role; an existing verified authenticator cannot be replaced by first-factor access. Secret retrieval, disabling/resetting factors and backup-code regeneration require recent completed MFA. No email-based MFA reset or helpdesk bypass. Recovery requires mailbox login plus a backup code, consumes codes atomically through the supported API (source uses compare-and-swap `incrementOne`), records a nonsecret audit event and revokes other sessions. Codes are encrypted at rest and shown only upon authorized generation. Lost mailbox AND authenticator/codes requires a separately reviewed operator recovery decision; no bypass command is implemented.

Crucial source finding: existing-session re-verification does NOT use the plugin's sign-in attempt/account lockout budget. Application MFA/recovery endpoints must therefore reserve an atomic PostgreSQL per-user attempt budget before verification, shared across sessions/instances; no in-memory-only recovery limiter. Trusted-device input is rejected/forced false. Tests must include simultaneous backup-code reuse, first-factor-only denial on every admin route, direct plugin management attacks, fresh-session separation, invalid-code throttling, suspension and role removal.

### Next-request rejection design

`session.cookieCache.enabled=false`, no secondary storage, no Next/React authorization cache. Supported `getSession({headers,query:{disableCookieCache:true}})` validates the DB session; the application then reads the same session joined to current User and UserRole rows on every protected request and checks expiry/suspension/current roles and session-bound MFA proof. Suspension and revocation delete affected sessions transactionally with audit; role removal deletes its current role row and invalidates MFA evidence. Requests beginning after the administrative transaction commits must deny with unchanged cookies. Already authorized concurrent work cannot be recalled; this is not a claim of retroactive cancellation.

### Local mail and service design

Current official docker-library/postgres `versions.json` reports stable 18.6 and 19rc1; choose supported stable 18.6, not the initially downloaded 18.1 image. Mailpit v1.33.0 official release README is accessible and documents SMTP/API capture. Pin selected images by observed registry digest. Both services must boot and pass readiness plus actual mail/migration tests before implementation acceptance.

The documented magic-link verifier is a mutating GET. To satisfy SEC-013, do not expose it over HTTP: email links point to a confirmation page with the token in a URL fragment, and explicit same-origin CSRF-protected POST invokes the supported verifier server-side. GET confirmation merely renders UI and never authenticates; fragments are not sent to the HTTP server. No tokens or email links are logged.

D04 remains OPEN: source and installed declaration review support this candidate, but required runtime/Prisma integration verification is blocked. Do not treat this proposal as finalized or production-supported application behavior. M1 is not accepted until all required executed checks pass. All 99 acceptance IDs remain unchanged; no PASS status is asserted at this prerequisite stage.


### M1 STOP outcome — Prisma engine verification blocked

`DATABASE_URL=postgresql://placeholder:placeholder@127.0.0.1:5432/placeholder npx prisma generate` exited 1:

```text
Loaded Prisma config from prisma.config.ts.
Error: Failed to fetch sha256 checksum at https://binaries.prisma.sh/all_commits/d1b3f377ca835d73fd50954a5e22128b9ebdd6b8/debian-openssl-3.0.x/schema-engine.gz.sha256 - 403 Forbidden
```

A direct Python urllib request with inherited proxy/TLS independently returned `Tunnel connection failed: 403 Forbidden`. `binaries.prisma.sh` is absent from the current enforced environment egress allowlist. The CLI suggested `PRISMA_ENGINES_CHECKSUM_IGNORE_MISSING`; that option was NOT used. No TLS/checksum bypass, proxy bypass, unverified engine or environment-configuration change was made. AGENTS.md requires preserving artifact checksums and says essential inaccessible package/API checks are STOP blockers. SPEC §2–3 also requires stopping on essential package verification failure. M0's previously accepted network evidence describes a different runtime and does not waive this failure.

The temporary scaffold was started before the generator prerequisite completed. That ordering did not meet the requested prerequisite gate. It has been removed from the review branch and preserved only under ignored `work/unverified-scaffold/`. It must not be used as a verified implementation. The committed result contains documentation and nonsecret evidence only; no authentication code, package manifest/lockfile, schema/migration, authorization route, bootstrap or recovery command is committed. D04 remains OPEN. No app security behavior or next-request denial is proven.

Independent local infrastructure probes completed: PostgreSQL 18.6 Alpine and Mailpit 1.33.0 booted together using Compose `up -d --wait --wait-timeout 40`; SQL `SELECT version(); SELECT 1;` returned PostgreSQL 18.6 and `1`; real Python SMTP mail was observed through Mailpit `/api/v1/messages`. These are service prerequisites, not migrations or real authentication-mail acceptance. Probe containers/network were removed with `down -v`. The initial PostgreSQL 18.6 bookworm pull exhausted space under Docker vfs; the unused 18.1 bookworm image was removed and the official 18.6 Alpine image pulled successfully. No unrelated image/container was deleted.

Observed image digests: PostgreSQL `postgres:18.6-alpine@sha256:10a5c69a83035ab5239f5620d708520e8b28f5aa1f2b20143e6024532edadfb5`; Mailpit `axllent/mailpit:v1.33.0@sha256:9b3a463be15354c0f0eba91697d80e3e0d8a5623ef0e627cacc836bc17fd5231`.

`npm install --ignore-scripts` completed (536 packages; peer-resolution warnings); skipping lifecycle scripts was deliberate pending source/toolchain verification. This is NOT a reproducible verified `npm ci` setup. `npm ls --depth=0` confirmed exact candidate packages and reported three extraneous optional artifacts. `npm audit --json` completed against that exploratory lockfile: 10 moderate, zero high/critical/low/info findings. The root advisory is minimatch globparts amplification, GHSA-g3hv-75wg-m249 (`>=7.0.0 <11.0.1`), propagated through the ESLint/typescript-eslint dev-tool chain. Do not apply npm's proposed major downgrades without compatibility review. Audit evidence is preserved with the security report, but the exploratory dependency set is not accepted or committed as an implementation lockfile.

`npm run typecheck` failed with TS2307 because generated Prisma client was absent. This is a setup failure, not meaningful red security evidence. Security/integration tests: 0 executed. Lint/build not run after the mandatory STOP. No red/green evidence exists. All 99 matrix requirements remain byte-for-byte unchanged and NOT WRITTEN/PENDING. M2 has not started.

Full security/prerequisite report: [M1-PREREQUISITE-REVIEW.md](reviews/M1-PREREQUISITE-REVIEW.md). Required unblock: use the supported environment configuration workflow to permit the official Prisma binary/checksum endpoint `binaries.prisma.sh`, preserving inherited proxy and CA trust, then rerun normal checksum-verified generation and migrations. No environment change was made here. Resume with required installed-version security tests first; do not merge or treat the blocker PR as M1 completion.

Documentation-only validation completed: Python compared AGENTS/SPEC/ACCEPTANCE/STUBS/README/environment-template bytes with main `ebd2452`, confirmed 99 unique IDs (SEC 58/FUNC 22/OPS 19) and unchanged NOT WRITTEN/PENDING statuses, checked report/local Markdown links, parsed evidence JSON and asserted documentation-only scope. Output: `PASS: 99 unchanged IDs/statuses; SPEC/AGENTS/ACCEPTANCE/STUBS/README/env byte-identical; report links and evidence JSON valid; documentation-only scope`. `git diff --check` returned exit 0. These checks validate the blocker package, not M1 application security.

### macOS resumption — 5 November 2026

The previous STOP outcome describes the managed Linux runner. On Apple Silicon, the official macOS and previous Linux checksum URLs were reachable, the macOS archive SHA-256 matched, and Prisma 7.10.1 generated and validated a one-model PostgreSQL probe schema. A temporary five-dependency manifest installed under Node v26.8.1 and npm 11.19.0, including Better Auth and its Prisma adapter 1.7.18. The probe lockfile and generated client were kept outside the repository. These are candidate versions and partial toolchain evidence. See [commands and outputs](reviews/M1-PREREQUISITE-REVIEW.md#macos-prerequisite-recheck--5-november-2026).

The local Docker 29.9.2 CLI and Compose v5.6.1 are present in Docker Desktop's bundle. The daemon could not be reached and starting Docker Desktop was denied by automatic review. Compose config parsed successfully. PostgreSQL and Mailpit could not be booted. M1 remains blocked before implementation under SPEC §2–3 and AGENTS.md. D04 is open pending installed runtime verification against real PostgreSQL, including first-factor denial, MFA proof binding, recovery replay and attempt budgeting. Resume with the daemon and private service checks. M2 has not started.

### D04 implementation decision — local magic link and session-bound TOTP

Enable only mailbox-verified magic links. Keep the Better Auth handler private and invoke documented server APIs through an explicit application route allowlist. Mail links carry their token in a URL fragment and the browser sends it only in an explicit same-origin JSON POST. Require an exact Origin, a custom request header and compatible Fetch Metadata on every mutation. Keep cookie caching and refresh disabled on reads.

Administrators require a current ADMIN role and a database MFA proof linked to the exact active session. Initial enrollment requires an expiring, operator-issued ticket in addition to mailbox access. After successful TOTP, bind proof to the verified session returned by the cookie rotation or to the current session when there is no rotation. Recovery requires mailbox sign-in plus a verified authenticator's single-use encrypted backup code. Serialize factor mutations, budget verification attempts per account across sessions, and revoke all other sessions on recovery. Keep admin HTTP and CLI access restricted to an explicitly enabled loopback development instance. Production administrator activation is a separate review decision.

The isolated runtime probe on PostgreSQL 18.6 used Better Auth and its Prisma adapter 1.7.18 with Prisma 7.10.1. `prisma db push` and `node d04.mjs` passed for the probe schema. Supported APIs issued a database session, rotated it on enrollment confirmation, rejected its old cookie, issued a distinct session for a new magic link, and allowed exactly one concurrent use of a recovery code. This resolves the API choice. Application HTTP, deployment boundaries and acceptance evidence remain due at the M1 review.

### M1 implementation review

The Docker Desktop daemon and private PostgreSQL and Mailpit services were verified locally. The repository contains the pinned Next.js application, PostgreSQL migration, fictional seed, app/operator database roles and local auth flows. Magic links are the sole login method. D04 is implemented for the isolated local admin path with session-bound TOTP or recovery proof and is pending human review. Production administrator activation remains a later deployment decision.

The scoped minimatch override resolves the prior tooling advisory. Both the development server and the production build passed the 15-test M1 suite. Exact version pins, migrations, red/green behavior and checks are in the [M1 review package](reviews/M1-REVIEW.md). The acceptance matrix records actual evidence and retains all 99 permanent IDs. Stop at the M1 gate. M2 has not started.

### M1 adversarial review remediation

The four findings at `d12aefd` required fresh administrator session rotation on every successful factor, browser-bound one-time magic-link intents, retention of every consumed TOTP digest through its validity window, and transactional intent invalidation when sessions are globally revoked. The earlier D04 fallback that bound proof to the existing session is superseded. The additive migration invalidates existing administrator sessions and preserves live replay records where available. The private M1 gate remains pending human review. [Remediation and verification](reviews/M1-REMEDIATION.md)

## M2 — Starter seller listings

The Founder authorized M2 on `feat/m2-seller-listings` after M1 merged into `main` at `4411c96`. Stop after M2 verification, commit and the draft PR. See the [M2 review package](reviews/M2-REVIEW.md).

SPEC §6 and §14 define the required states, information boundaries and model groups. The following implementation details fill in the unspecified transition edges and column types under SPEC 1.1.

| Actor | Action | Allowed transition |
| --- | --- | --- |
| Current seller | Create | New → DRAFT, revision 1 |
| Owner with current seller role | Edit | DRAFT, REJECTED, APPROVED or PUBLISHED → DRAFT, revision increments |
| Owner with current seller role | Submit | DRAFT → SUBMITTED |
| Local MFA-authenticated non-owner admin | Approve or reject | SUBMITTED → APPROVED or REJECTED |
| Local MFA-authenticated non-owner admin | Publish | APPROVED → PUBLISHED for the same reviewed revision |
| Local MFA-authenticated non-owner admin | Suspend | SUBMITTED, APPROVED or PUBLISHED → SUSPENDED |
| Owner with current seller role | Archive | Any nonarchived state → ARCHIVED |
| Owner with current seller role | Mark sold | PUBLISHED → ARCHIVED with separate SOLD status |

An edit withdraws an existing teaser atomically. Rejected listings must be edited before resubmission. A rejected revision retains its reviewer, time and seller-visible reason. Suspended listings may be archived. Archived listings are terminal. The immutable public ID survives revisions. Listing writes share the M1 transaction lock with account moderation, and stale revision writes conflict. Publication visibility also depends on the current seller role and suspension state.

The asking-price bands are ₹5L–<₹10L, ₹10L–<₹25L and ₹25L–₹50L. Revenue is separately banded from zero through ₹1Cr and above. The proposed teaser uses controlled categories and broad Indian regions. The admin can suppress category, region or revenue, or reject the candidate. The asking-price band remains required. The only published summary is fixed disclosure copy. Reviewer notes and private details are outside the public projection. No new dependencies were introduced.

### M2 adversarial remediation

Listing writes use the transaction-bound M1 authentication adapter. Requests without a session cookie are rejected before the shared write lock. Session, role, suspension and MFA authorization are still decided inside the transaction. A separate `mutationVersion` advances on every successful state change, while `revision` continues to identify the listing content reviewed by an administrator. PostgreSQL claims the expected state and both versions before applying effects. A current published listing can still be edited through the explicit withdrawal action.

Seller-reported annual revenue can appear as a full-year band. Monthly, other partial and unclassified legacy periods are excluded from public revenue. Administrators see the controlled candidate period. The migration preserves earlier free-text descriptions privately and resets earlier approvals and publications to draft for fresh review. It records each reset and retains the previous decision history. It cannot reconstruct the exact candidate values of historical reviews that predate snapshots.

Every new decision retains an immutable coarse candidate snapshot, and approval also retains the effective public fields. The MFA review history endpoint exposes the snapshot and checklist to eligible non-owner administrators. A public lookup requires a current-revision marker, completed risk review, approved snapshot and an eligible seller in one database statement. [Remediation evidence](reviews/M2-REVIEW.md#m2-adversarial-remediation)

### Second M2 remediation

Cookie authenticity is verified before database admission with the installed Better Auth context API. Four concurrent listing transactions and a bounded external queue reserve capacity for M1. Final authorization remains transaction-bound. Newly added migrations preserve available historical public projections, label unknown values explicitly and prevent legacy review decisions from gaining retroactive publication authority. See the [second remediation evidence](reviews/M2-REVIEW.md#second-security-remediation) for execution results and irreversible recovery limits.

## M3 — Buyer discovery STOP gate

The user explicitly authorized M3 on `feat/m3-public-discovery` after M2 merged at `8d80e82`. Before M3 implementation, final M2 follow-up changes passed 33/33 development and production tests, lint, typecheck, build and migration status. M3 adds an unauthenticated discovery endpoint and responsive server-rendered page on the private preview, reusing M2's current-revision approval predicate and strict DTO. All filters operate only on approved public fields. Public UUID ordering and keyset pagination (default 12, maximum 24) avoid precise-value or timestamp sorting. Suppressed fields do not match filters, totals/facets are omitted, metadata is fixed and responses are no-store. No schema, dependency or environment configuration changes.

The [M3 review package](reviews/M3-TEASER-REVIEW.md) records five meaningful red failures, seven new real security/browser cases and final full suites of 40 passed each, with lint/typecheck/build, migration drift and dependency audit evidence. All 99 acceptance IDs and their requirement statements are retained. SEC-025 remains BLOCKED on human review; four fictional examples and proposed mitigations are review inputs only. No M3 approval is inferred. Stop after commit, push and one draft PR to main. M4 has not started; no merge or deployment.

The subsequent requested interactive browser review found and fixed inconsistent account/workspace styling, undersized mobile controls, a missing return-to-discovery link and a raw signed-out HTTP error. These presentation-only follow-ups are included in M3; all existing authorization rules remain unchanged. Desktop, tablet and narrow-mobile rendering and actual navigation/filter interactions were checked, with final suites rerun.

## M3 v1.2 change control — 7 November 2026 (Asia/Kolkata)

The founder changed the go-to-market/access model from publicly browsable anonymous teasers to a **private qualified-buyer-only acquisition marketplace**. Anonymous visitors and merely authenticated BUYER-role accounts must not browse any seller profile. Qualified and credible buyers should see useful, transparent seller-authorized profiles, not deliberately uninformative anonymity; deeper files and protected personal/third-party data remain subject to M4/M5 controlled release. This supersedes SPEC 1.1 §7 and the release scope of the initial M3 draft PR, **without changing M1/M2 historical commits or rewriting their evidence**. See SPEC 1.2 §§4–8, [qualification/disclosure decisions](reviews/M3-PRIVATE-BUYER-DECISIONS.md) and new permanent IDs SEC-059–066, FUNC-023–028, OPS-020–021.

### Implementation order (all M3; stop before M4)

1. **Tests first and fail closed.** Capture meaningful red tests on real HTTP/PostgreSQL/Next.js proving that the current `/api/discovery`, `/discovery` and `/api/listings/public?id=...` leak approved teasers to unauthenticated requests. Assert no seller names, IDs, counts, prices or metadata leak through HTML/RSC/errors/cache or direct API. Then make every legacy public listing route deny anonymous and logged-in unqualified access. Keep the generic homepage and application accessible.
2. **Qualified-buyer lifecycle.** Add a separate durable, DB-backed approval/application/review model (PENDING/APPROVED/REJECTED/EXPIRED/REVOKED; suspension inherits M1). Server-authoritative approval, MFA-admin-only review and reasons, audit history, expiry/recheck, independent of the `BUYER` role. Protect state mutations with M1 session/CSRF/Origin and transaction-bound authorization. Allow application without listing visibility. Real financial/identity document intake and retention policies are **not yet approved**: use minimal, non-documentary local/manual evidence descriptors only until the operator policy and secure intake exist. Do not self-certify accounts or falsely display a verified badge.
3. **Approved listing representation.** Design an explicit seller-consented, admin-reviewed, immutable qualified-buyer disclosure snapshot tied to listing revision and publication status. Show identity and agreed city, indicative exact asking price, correctly period-labelled seller-reported finance, operations, material obligations/liabilities and reason for sale from actually supplied data. Avoid direct serialization of `ListingConfidentialDetail`, raw owner contacts, third-party identifying details or unrestricted document/evidence text. Require seller preview/affirmative consent and fresh approval for edits; make missing metrics explicit. No unaudited, automated conversion of monthly revenue to annual or invented profit values. Preserve existing M2 coarse publication evidence.
4. **Discovery authorization and UI.** Per-request DB-backed current session + BUYER role + active qualification; deny on removal/revocation/expiry/withdrawal and repeated requests with original cookies, including during contention. Qualified-buyer-only filters, stable bounded pagination, appropriate sorting, accessible mobile and desktop UI, helpful pending/rejected states, strict DTO and no-store. Verify direct APIs, HTML, RSC, hydration, metadata, error bodies, logs, filter differentials and caches. Add safe catalog access/audit footprint, and prevent external real-buyer rollout until anti-enumeration control and confidentiality/eligibility policy are approved.
5. **Test/review gate.** Run meaningful red→green suites; full dev and compiled production real integration suites, migrations/drift, lint, typecheck, build, audit and signatures. Preserve all 99 original IDs plus 16 new requirements (115 total), update reviews and RISK/STUBS. Re-review all four fictional re-identification scenarios under qualified access and seller consent; assess insider/competitor leakage and historical public ID linkage. Document accountable reviewer/date and unresolved risk, get explicit M3 gate approval. Do **not** merge, deploy or start M4 without sign-off.

### Unresolved product/operations decisions (BLOCKERS for real-buyer activation)

Founder/compliance must document what professional status, identity evidence and credible capacity suffice, who can approve/appeal, appropriate expiry/rechecks, seller's exact disclosure and withdrawals, platform confidentiality terms, permitted competitor access, data-minimizing evidence retention and account audit expectations. No third-party identity or financial verification provider is selected or implemented. Administrative checks are manual, not proof of financial solvency; qualified profiles remain seller-reported unless independently substantiated. Counsel approval must be separately obtained wherever legally required. The v1.1 40/40 test evidence must **not** be counted as v1.2 acceptance. **SEC-025 remains BLOCKED; all new v1.2 IDs NOT WRITTEN.**

## M3 v1.2 engineering delivery — 7 November 2026

Separate qualification applications/decisions and immutable seller disclosure/consent/review/withdrawal records are implemented with a shared transaction-bound catalog guard and local access auditing. The legacy public endpoint is retired. All catalog reads require active BUYER + current separate approval, expiry, accepted policy terms and independent latest decision. Detailed DTOs contain only explicitly proposed/consented/reviewed snapshot fields, never raw private records. APIs and HTML/RSC share authorization and no-store; filters operate on reviewed attributes. Real policy/terms remain pending, so approvals/disclosures are limited to operator-provisioned fictional policies/accounts/listings in the disposable loopback database. No production activation path is supplied.

[Review/evidence](reviews/M3-PRIVATE-BUYER-REVIEW.md): four meaningful test-first failures, then full dev/production checks; historical public discovery tests preserved separately and not counted toward v1.2. All 115 IDs remain. SEC-025/OPS-021 and real rollout remain blocked; M7 distributed abuse controls and retention review remain outstanding. Stop at the private draft PR #5; M4 has not started.

## M3 founder policy amendment — SPEC 1.3 / 7 November 2026

**Approved product rules:** [All 18 founder answers](BUYER-VERIFICATION-POLICY.md), cross-referenced by [M3 decision register](reviews/M3-PRIVATE-BUYER-DECISIONS.md). They resolve eligibility, time limit, evidence types, capacity screening, specialist reviewer, confidentiality agreement, seller competitor exclusions, seller exact-profile approval, supporter reconsideration, secure verification portal, viewer statistics, inquiry identity, misuse response and automatic activation. **This is not M3 implementation approval.** Prior v1.2 fictional-only 44/44 test runs predate these policy decisions. All 17 new requirements SEC-067–073, FUNC-029–035 and OPS-022–024 start NOT WRITTEN. Original 115 IDs are preserved, total 132.

### Proposed scoped implementation before the M3 STOP gate

1. **Red authorization tests:** require versioned platform confidentiality acceptance before *any* private catalog output; deny unchanged cookie immediately after acceptance invalidation, qualification expiry and misuse suspension; test stale decisions and concurrent approval/revocation. The prior fictional matching `CatalogPolicy.terms` string is **not equivalent** to immutable contractual acceptance.
2. **Specialized reviewer privilege + six-month clock:** separately authorize MFA-proven verification administrators rather than every admin; model initial/renewal decision provenance and exact six-calendar-month expiry/recheck. Check that organizations' representative authority/ownership/affiliation and credible capacity for at least one Starter acquisition are assessed before approval. Real evidence must still fail closed without secure intake.
3. **Competitor exclusions and buyer affiliations:** seller-managed identified competitor blocks plus buyer-declared ownership/control/representation/investment relationships, audit updates and enforce in all results/filter/pagination/details and any aggregate. A verified buyer's declared acquisition budget **does not** cap listing visibility. Test two buyers, two sellers, changed affiliations, seller withdrawal and direct-query bypass attempts.
4. **Disclosure and staged UI:** retain immutable seller preview + exact-content consent and independent review; clarify seller ability to withdraw/request changes; implement buyer platform-terms UI and generic denial/renewal states. Do not render restricted contacts or private verification evidence in the approved DTO. Notify seller identity only after buyer inquiry in M6; until then no identifiable viewer analytics.
5. **Evidence and human review:** run real dev/compiled-production HTTP/PostgreSQL/SSR/RSC integration tests and full lint/typecheck/build/audit/migrations; update IDs/evidence. Obtain founder and attributable independent risk review of insider competitor, cross-listing discovery and cumulative prior-public linkage. Record accepted residual risk and legal blockers. **Do not merge PR #5, deploy, admit external buyers or start M4 before the explicit M3 STOP decision.**

### Later dependencies / no unsafe milestone shortcut

- **Secure buyer verification portal and appeals evidence**: M5a-compatible encrypted/private storage, scanner quarantine/freshness, reviewer-only access and legally scheduled retention are required **before real sensitive financial/identity document collection**. Merely having an appeal email address does not create a secure upload mechanism. Developer may scaffold non-sensitive fictitious workflows now; M5 work cannot be claimed complete. Because M3 precedes M4/M5, record a founder-approved staging plan that permits only a fictional/closed M3 milestone while real accounts stay disabled until later evidence controls are complete. Do not skip STOP gates or backdate approval.
- **Seller analytics and buyer introduction:** aggregate-only views with anti-reidentification safeguards, and identity/professional-profile disclosure only after inquiry, belong to M6 with direct-request authorization and confidentiality tests.
- **M7 launch controls:** distributed multi-instance anti-enumeration limits, monitoring, audited moderation/appeals, incident response, evidence/access-log retention, backups and legal privacy controls before public/external beta.
- **Counsel and operating policy:** actual platform NDA/acceptance wording and version effects, per-listing NDA enforceability, seller disclosure and competitor terms, acceptable financing evidence/recency, representative authority, legal evidence retention/deletion/holds and appeal/reviewer SOPs remain unsigned; the founder did not specify a company support address or exact retention period. **OPS-021 remains BLOCKED** on those specifics and validation even though product decisions are now documented. **SEC-025 remains BLOCKED** on final scenario-based human privacy review.

**Current deliverable scope for this task:** documentation and permanent acceptance requirements only. No source code, migrations, tests or environment have been changed as part of founder Q1–Q18 policy consolidation; do not claim the 44/44 earlier run covers SPEC 1.3.

## M3 SPEC 1.3 implementation evidence — 7 November 2026

[Current review](reviews/M3-QUALIFIED-POLICY-REVIEW.md) records immutable platform confidentiality versions/acceptance/withdrawal, dedicated operator-provisioned verification authority with per-request MFA, server-derived six-calendar-month approval and fresh-capacity renewal, complete affiliation declaration/review and owner-controlled competitor exclusion inside every catalog query before pagination. Qualification and current confidentiality acceptance automatically authorize all eligible Starter bands, regardless of declared budget, with seller-specific exclusions. Existing disclosure consent/review/revision/withdrawal barriers remain in place.

Only the existing fictional disposable-database pathway is enabled. Actual legal text, specialist SOP/evidence review, secure M5 intake, human disclosure review and M7 release controls remain prerequisites for real admission. M5 documents, M6 analytics/inquiry identity and M7 appeals/investigation/abuse operations were not implemented. All 132 permanent acceptance IDs are retained. PR #5 remains draft; no deployment, merge or M4 work.
