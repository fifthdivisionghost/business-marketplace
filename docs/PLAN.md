# M0 plan and review package — SPEC 1.1

Status: **M0 documentation prepared; prerequisite verification BLOCKED; human review PENDING. M1 NOT STARTED.** Read SPEC in full; no application implementation, package installation, schema or migration was created. Evidence date: 4 November 2026 (Asia/Kolkata). No environment configuration was changed or published.

## Inspection and observed prerequisites

Baseline: `0cfd006bb162313ddb31a3122c58a5baa5617752`, origin `fifthdivisionghost/business-marketplace`, main. `git status --porcelain=v1` was empty; `git ls-files` contained only `docs/SPEC.md`. No existing agent instructions, dependencies, lockfiles, CI, version pins, tests or application code were present. The seven new files comprise the M0 diff; SPEC is unchanged.

| Check / exact operation | Observed result | Interpretation |
| --- | --- | --- |
| `node --version`; `npm --version` | v24.22.1; 11.9.0 | Available; project compatibility is not yet build-verified |
| `docker --version`; `docker compose version` | 29.9.2; v2.40.3 | CLI and Compose available |
| `docker info --format '{{.ServerVersion}}'` | 29.9.2, exit 0 with approved runner escalation | Daemon reachable; no DB/scanner container integration has run |
| `git ls-remote origin HEAD` | baseline SHA, exit 0 with escalation | Existing scoped GitHub read authentication works; no API/push claim |
| `free -h`; `df -h /workspace` | 33 GiB visible RAM, about 60 GiB available filesystem | Snapshot, not a guaranteed container budget or measured scanner capacity |
| Runtime status and `/etc/codex/network-policy.json` | Current running/connected; restricted HTTP policy enforced; package-manager preset; no VPN, secrets, runtime-variable bindings or outbound identities | No production credential or private-service readiness claim |

Network checks used Python `urllib.request.urlopen(url, timeout=20)` through inherited proxy and CA with TLS verification. Approved command-runner escalation is needed for some network/Docker operations; sandbox errors alone do not establish infrastructure failure. No credential values were inspected or printed. No package or container was installed.

| Source request | Result on this instance |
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

## Version and dependency plan

Registry observations are **candidates only**, not installed pins, support guarantees or approved compatibility. Do not install on M0. After approval and blocker resolution, check release notes/security/engines and version-matched docs, select exact direct dependencies, pin Node/npm, commit a lockfile and use `npm ci`. Treat shadcn as generated source plus pinned generator; inventory its actual generated dependencies. Pin container images by verified digest after selecting supported PostgreSQL, storage, Mailpit and ClamAV releases.

| Package | Registry candidate observed | Remaining validation |
| --- | --- | --- |
| next | 16.4.5 | App Router, Node >=20.9, production streaming/cache behavior |
| react / react-dom | 19.3.1 / 19.3.1 | Matching render/runtime compatibility with Next |
| typescript | 7.0.2 | Strict mode and Prisma/Next tooling compatibility |
| prisma / @prisma/client | 7.10.1 / 7.10.1 | Matching stable candidates; driver adapter/schema/auth generation verification |
| better-auth | 1.7.17 | Version-matched DB session/revocation/MFA/recovery/Prisma behavior and all newer advisories |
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
| Source evidence | Official documentation denied by proxy; no trusted mirror confirmed | Official README retrieved; advertises S3 gateway and distributed volume/filer architecture |
| Operations/security | UNVERIFIED: assess S3 subset, auth/private policy, limits and consistency | S3 advertised; exact required operation/ACL/credential semantics NOT TESTED |
| License | UNVERIFIED; obtain authoritative release license and counsel review | README links Apache-2.0; validate selected release and bundled components |
| Maintenance | UNVERIFIED current release/security/support | Repository accessible; selected release/advisories/support still UNVERIFIED |
| Backup/restore | UNVERIFIED metadata/object consistency and restore | Need coordinated filer metadata and object/volume backup; actual restore NOT TESTED |
| Complexity | UNVERIFIED operational topology and recovery costs | More service concepts (master/volume/filer/S3); local topology and monitoring costs require validation |
| Provisional decision | Retain as comparison candidate; blocked source review | Investigate first once evidence is complete; NOT selected/approved for implementation |

No original MinIO community default. Storage choice requires human verification. This comparison is incomplete, not a recommendation of production readiness.

Planned Compose: PostgreSQL and maintained pinned Mailpit from M1; private object store when its evaluation is approved; ClamAV from M5a. Bind development management interfaces locally and use fictional seeds. Do not claim any service boot, migration, scanner, mail or storage integration was tested. Production email provider undecided; notification failure/retry policy must be designed. Never log magic links.

## Deployment and capacity constraints

Long-lived Node runtime with bounded request/body sizes, streaming and real disconnect detection, service timeouts, durable audit persistence and DB transactions. No assumption that serverless fits these requirements. Test authorization immediately before fetch; revocation cannot retrieve copies or retroactively stop bytes already obtained. For concurrency define authorization relative to committed revocation and test real races; document any inability to make stronger guarantees.

Measure ClamAV idle/scan/reload peak RAM, signature/temp disk, timeout, signature freshness and storage growth at M5a; use official docs and observed metrics. Current host memory/disk snapshots are not scanner measurements. CPU quota, production budget/cost, replication, backup recovery targets, throughput, document size/type limits and log durability remain undecided. Avoid costly builds/images at M0 because no implementation target exists.

## Milestones and gates

| Milestone | Deliverable / required checks | Exit |
| --- | --- | --- |
| M0 | Seven planning files, permanent matrix, prerequisite evidence and blockers, documentation checks, scoped commit | STOP; explicit human approval and unresolved prerequisite resolution required |
| M1 | Pinned foundation, auth/roles/bootstrap/MFA/local mail/PostgreSQL; real suspension/revocation/role/MFA tests; audit/lint/typecheck/build | STOP |
| M2 | Seller lifecycle and confidential/public split; publication and owner tests; fictional seeds | Own checks and commit; then continue unless blocker |
| M3 | Banded discovery; real API/HTML/cache leakage/differential tests; manual re-identification review | STOP |
| M4 | Immutable NDA and scoped grants; full deny/allow/version/concurrency matrix | STOP; counsel assumptions reviewed |
| M5a | Private quarantine and real scanner clean/EICAR/failures/staleness; image/signature/capacity evidence | STOP; no buyer download claimed |
| M5b | Seller release and authenticated gateway; real storage and forced-socket-abort audit test | STOP |
| M6 | Unique paginated inquiry, moderation per-read audit and transactional deal state/history | Own checks and commit; then continue unless blocker |
| M7 | Distributed limits, privacy/retention, backups/restore, monitoring/incident response, regression and deployment evidence | Separate explicit PUBLIC-RELEASE gate |

All acceptance tests are NOT WRITTEN. No application red/green evidence exists at M0. Later audits must include the complete lockfile/dependency tree; the advisory endpoint probe is not a substitute. Founder interviews run separately alongside M1, with real participants and no invented findings.

## Decision and conflict log

- D01: User authorized M0 only. Create planning documents, not M1 configuration/application files. No environment draft edits or publication.
- D02: Essential Garage source and version-matched API/security review are incomplete. SPEC §2 requires STOP when essential checks cannot be performed. This commit is a reviewable blocked planning package, not a claim that M0 prerequisites passed. Request domain access through supported environment settings; do not bypass policy.
- D03: Latest Prisma tag is a prerelease and outside advertised Better Auth Prisma compatibility. Propose matching stable 7.10.1 subject to actual compatibility validation.
- D04: Magic-link/OAuth admin sign-ins are not protected by default plugin MFA. Require explicit supported session-bound challenge and per-method tests, or restrict admin locally. No silent weakening.
- D05: NDA version default from SPEC §8 is proposed for review: old grants bind old accepted version until explicit supersession; re-acceptance then required. Counsel and M0/M4 reviewers must confirm exact reactivation semantics and whether renewed seller approval is needed.
- D06: Role-based current-request authorization conflicts with caching convenience; disable cookie/privilege caches. Define revocation linearization at committed DB state; streaming cannot recall prior bytes.
- D07: Privacy deletion may conflict with NDA/audit retention and possible DPDP Rule 8(3). No automatic evidence deletion before authoritative legal review.
- D08: Scanner freshness threshold, file limits, contact warning/block policy, precise deal transition permissions, admin recovery operator procedure, production email/storage/runtime and recovery objectives are unresolved. Decide before respective milestone; keep prerelease private.
- D09: M0 has no manifest/test runner: lint/typecheck/build/full dependency audit are NOT APPLICABLE at this stage, not passed. All integration tests remain NOT WRITTEN. Documentation checks cannot establish security correctness.

## Documentation validation and review evidence

Run from `/workspace/business-marketplace`: `git diff --check`; Python standard-library check of required files, unique contiguous SEC/FUNC/OPS IDs, nine table columns, NOT WRITTEN statuses, explicit planned test/implementation paths, local Markdown links and blank secret variables; `git diff --exit-code -- docs/SPEC.md`. Exact validation source and observed output are recorded below after execution. No external Markdown linter is configured; formatting checks cover whitespace/table/link/contract structure, not prose or complete security coverage.

Review package: seven documentation/config-template files only; no functions or actual model changes. The proposed model and request paths above, permanent acceptance attack cases, RISKS and STUBS provide the M0 review scope. Commit hash is reported in the final chat (cannot embed its own commit hash). Review must address unresolved source access, version/API validation, admin MFA and NDA semantics. M1 has NOT started.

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
    assert cols[6:] == ['NOT WRITTEN', 'None; not executed', 'PENDING']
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

Application tests: 0 executed; 99 requirement tests NOT WRITTEN, not passed or skipped. Lint/typecheck/build/full dependency-tree audit cannot execute because there is no application or manifest/lockfile; these are unrun, not successful. npm advisory-source access alone is not an audit. No security red/green output or real database/scanner/download evidence is claimed.
