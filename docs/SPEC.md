# Starter Business Acquisition Marketplace — Authoritative Engineering Specification

**Version:** 1.1  
**Status:** Proposed, pending M0 human approval (see Revision history at end)  
**Product scope:** India-first marketplace for acquiring operating small businesses with indicative asking prices of ₹5 lakh–₹50 lakh (Starter segment only).  
**Source of truth:** This document supersedes chat prompts and amendments. Changes require a documented specification revision and acceptance-matrix update.

## 1. Product objective and boundaries

Build a web application enabling sellers to confidentially advertise operating small businesses and buyers to discover public teasers, request access, accept an NDA, receive seller approval, review authorized confidential material, message the seller and track a deal. An administrator reviews all public teasers and performs narrowly controlled moderation.

The product is **not** a verified-business directory, investment adviser, legal closing platform, lender, payment processor, or escrow provider. No claims of profitability, investment safety, regulatory compliance, independently verified financial statements or legally completed acquisitions are implied by the application.

### Scope
- **Starter** segment only: ₹5L–₹50L indicative asking prices. Store a `segment` enum/config value so a future Professional tier can be introduced without replacing the data architecture. Do **not** build Professional interfaces, teams, delegation or workflows.
- One authorized **seller account per listing** in this MVP (a single user may be both buyer and seller). Seller teams, brokers acting as delegated representatives and organization memberships are deferred to `docs/STUBS.md`.
- Web, responsive desktop/mobile browser experience; no native mobile app.
- Use only fictional and explicitly labeled demo listings in non-production seeds. Never claim real verification or transactions for demo data.

### Non-goals
No payments, escrow, lending/financing, commission collection, AI valuation, financial or identity verification service, automatic legal ownership transfer, professional-team workspaces, per-buyer watermarks, or automated legal advice. Future capabilities should be documented, not represented as working.

## 2. Repository contract and execution protocol

Before implementation create: `AGENTS.md`, `docs/PLAN.md`, `docs/ACCEPTANCE.md`, `docs/RISKS.md`, `docs/STUBS.md`, `README.md`, `.env.example`. `AGENTS.md` instructs agents to consult this document first and obey review gates.

### M0 — planning and test contract (**STOP GATE**)
1. Inspect repository, Git state, existing dependencies and tests; preserve unrelated user changes.
2. Verify network access to package registry, official Better Auth documentation/security advisories, storage project docs and dependency audit sources. **If essential current package/API checks cannot be performed, STOP and report; do not use remembered versions as verified.**
3. Verify Docker daemon and Compose availability. If missing, STOP and report the blocker; do not claim database/scanner integration tests ran. Do not substitute mocked-only tests for required integration tests.
4. Create `AGENTS.md`, `docs/PLAN.md` (milestones, schema sketch, architecture, pinned-version plan, tradeoffs, deployment constraints and conflict/decision log), `docs/ACCEPTANCE.md` (complete traceability), `docs/RISKS.md`, and `docs/STUBS.md`.
5. Read this spec in full. Create fixed acceptance identifiers before writing application code: `SEC-xxx`, `FUNC-xxx`, `OPS-xxx`. For each record: statement, milestone, implementation location (initially planned), named test and file (initially planned), status `NOT WRITTEN`, evidence, and review status. Retain IDs across revisions. Security tests follow red→green with failure output showing that the expected behavior failed, not setup failures.
6. Highlight any contradictions or infeasible controls in the decision log. Do not silently weaken requirements. **STOP for explicit human approval of M0** before writing M1 application code.

### Milestone protocol
- Work on one milestone at a time; never proceed across a STOP gate without explicit approval.
- At each milestone: tests first where security boundaries exist (capture meaningful red output), implement, run tests/lint/typecheck/build (where applicable), run dependency audit, update matrix/risks/stubs, commit only milestone changes, and report commit hash and exact commands/results. If a check cannot run, mark BLOCKED, never PASS.
- Don't commit secrets or modify unrelated changes. Prefer minimal dependencies and no premature microservices.
- Mandatory review gates: **M0, M1, M3, M4, M5a, M5b**. **M7 is a separate public-release gate.** M2 and M6 continue after their own tests and commit, subject to any unexpected blocker.

## 3. Stack and environment

Default: **Next.js App Router, strict TypeScript, PostgreSQL, Prisma, Better Auth, Tailwind CSS, shadcn/ui, Zod, Vitest, Playwright**, with an appropriate actively maintained S3-compatible private object-storage service and ClamAV container. Confirm package compatibility and current stable supported versions against registry and official documentation; pin exact direct dependencies, commit lockfile, and record versions and rationale in PLAN. Never guess a package version or undocumented API.

### Local infrastructure
- Email: any flow that sends email (passwordless/magic links, access-request and approval notifications, privacy requests) needs a defined path. Provide a local mail-capture service in Compose for development (e.g., Mailpit; verify current maintenance), choose and document a production provider later, never log tokens or magic links, and list any unimplemented notification in `docs/STUBS.md`. Do not fake delivery.
- Docker Compose for PostgreSQL and (from M5a) ClamAV. Provide documented local object-storage development environment and reproducible migrations/seeds.
- Do not default to original MinIO community distribution without checking current licensing, maintenance, and release status. Evaluate at least Garage and SeaweedFS against actual needed S3 operations, security, maintenance, license, backups and operational complexity; record sourced evidence, unknowns and a provisional decision in PLAN. Recommendations require human verification.
- Scanner capacity planning must use official ClamAV docs **and measured local memory/disk usage**; record capacity and deployment costs without guessing.
- Deploy on a Node.js environment that supports required streamed downloads, request body limits, timeouts, scanner connectivity and durable logs. Do not assume a serverless function meets these constraints.
- If network or Docker capabilities are missing, report accurately; do not claim verified installs, security checks, migrations or integration tests.

## 4. Cross-cutting trust and security

- Server-side authentication and per-object authorization on **every** private read and mutation; never rely on UI visibility, client roles or cookies containing unverified privilege state.
- Input validation on every write; use allowlisted response DTOs. Separate public teaser and private detail at **schema/service/API** boundaries. Do not load confidential data into public serializers, Next.js hydration payloads, metadata, caches, search indexes, error strings or logs.
- CSRF protections for state-changing routes (including custom handlers), Origin/Fetch Metadata checks where applicable, no mutating GET, HttpOnly and Secure cookies in production, appropriate SameSite, security headers and restrictive workable CSP. Verify configuration and tests.
- Use safe file type/size restrictions, non-guessable object keys, quarantine, scan-state persistence, least-privilege storage credentials and no public buckets.
- Rate limit authentication and inquiry endpoints **before public beta** via PostgreSQL-backed multi-instance-compatible mechanism (M7); keep prerelease access private until operational. Document brute-force and spam risks earlier.
- Audit important administrative, authorization, message-moderation, grant, scan and document actions. Avoid exposing personal data, secrets, document URLs or NDA evidence in logs.
- Dependency audit after every milestone, with findings/decisions recorded; never misrepresent findings or claim a vulnerable version is safe without evidence.
- State changes needing consistent audit/history and permissions should use database transactions. Handle duplicate submissions where consequential (M7 idempotency hardening).

## 5. Roles and authentication — M1 (**STOP GATE**)

Roles: buyer, seller, admin. Users may have multiple roles. Only designated administrator provisioning may grant admin; no self-promotion. Define the first-admin bootstrap explicitly in PLAN (e.g., an audited operator-run CLI/migration, never an HTTP endpoint or a client-settable field), including how it is disabled or restricted in production and how it interacts with the MFA requirement. Seller ownership is linked to exactly one seller user per listing for this MVP.

Use Better Auth **database-backed, server-revocable sessions**, not a JWT-only design that cannot be revoked immediately. Before coding, verify the exact installed Better Auth version supports DB sessions, revocation, suspension checks, Prisma/PostgreSQL integration, and MFA/recovery APIs. If secure implementation is impossible, stop with evidence rather than invent APIs.

- Support a verified supported OAuth or passwordless login flow, with a configuration compatible with admin MFA.
- Validate active session, current user suspension state and effective roles on every protected operation; Suspended users' already-issued sessions must fail on the **next protected request** for *every* protected operation, so Better Auth `session.cookieCache` (or any equivalent cache) MUST be disabled unless an integration test proves suspension, revocation, role removal and MFA-pending state are all honored on the very next request with the cache on. Known advisory: GHSA-xg6x-h9c9-2m83 (critical) — with `session.cookieCache` enabled, a session created at first-factor sign-in could be treated as valid before 2FA completed; reported fixed in better-auth 1.4.9. Pin a release at or above the fix, check for newer advisories, and record the advisory and decision in `docs/RISKS.md`.
- Support account suspension, sign-out, sign-out everywhere and administrative session revocation.
- Administrator MFA required **for every permitted admin login method** before production access; verify login-method coverage, not merely a configured plugin. Do not assume a two-factor plugin protects OAuth or passwordless sign-ins. An admin session must be unusable for any admin read or action until a completed MFA challenge is recorded server-side; test, per login method, that a first-factor-only session is rejected on admin routes. If not operational, admin access must remain restricted to isolated local development. Document secure lost-device recovery and backup-code policy with audit and abuse prevention.
- Log security-relevant admin changes; no unrestricted admin read of private customer content.

**Essential integration test:** login → access protected resource → suspend user → retry using unchanged existing session → denied. Also test removed roles and revoked sessions, not mock-only role checks.

## 6. Seller listings, public teaser and review — M2

Seller onboarding supports listing drafts, editing, submission for review, approval/rejection, suspension, archive and sales status. Include listing category, broad location, indicative asking price, reported revenue, operations summary, owner involvement, claimed sale structure, reported obligations, and seller-stated reason for sale (private when identifying). **Never assert financial verification.**

Maintain distinct data representations:

**Public teaser (admin-approved only):** category, sufficiently coarse city/region (or broader when necessary), **banded** asking price and revenue, non-identifying controlled summary, immutable public ID and publication status. No exact figures, address, business name if confidential, social handle, contact details, distinctive photography, revealing customer data or unreviewed free text.

**Confidential details:** identity/name, exact location/contact information, precise financial fields and periods, supporting evidence, suppliers, customers, owner identity where confidential, liabilities, contracts and operational data. Client-provided status and authorization fields must be ignored.

Teaser combinations (small town + specialty + revenue, etc.) can re-identify a business. Require admin manual confidentiality review with a checklist, ability to generalize/suppress fields, and explicit residual-risk documentation. Do not promise anonymity.

No seller can approve their own listing for publication or set their own verification status. Publication must be server-enforced. Demo data must be unmistakably marked as fictional.

## 7. Buyer discovery — M3 (**STOP GATE**)

Browse published public teasers; search/filter by category, city/region, asking-price **band**, revenue **band**; pagination, suitable sorting and empty/error states. Server queries must expose only approved teaser DTOs. Price/revenue and location filters must not leak precise confidential values through counts, ranges, sorting, URL parameters, caching or differentials.

**M3 review:** inspect unauthenticated endpoints, API DTOs, source of generated metadata, Next.js page payloads/caches, search/filter combinations and realistic manual re-identification examples. Test direct API attacks and data leakage, not just rendered UI. Stop for human review before M4.

## 8. NDA and confidential access — M4 (**STOP GATE**)

Buyer requests access → buyer accepts a **specific immutable NDA version** → seller approves a **scoped access grant** → buyer can retrieve only permitted confidential listing fields. NDA acceptance **alone is never sufficient**. NDA text and legal enforceability remain `[VERIFY WITH COUNSEL]`.

Persist NDA content/hash/version, identity of accepter, relevant listing, timestamp and acceptance evidence, approval actor/time, grant scope, expiry and revocation metadata. Do not record a generic checkbox as automatically legally binding.

One reusable, server-side permission decision must verify all of:
1. Active authenticated buyer and applicable role.
2. Correct listing and permitted resource.
3. Acceptance of the NDA version required for this grant. Default rule (confirm at M0/M4 review, `[VERIFY WITH COUNSEL]`): a grant is bound to the NDA version the buyer accepted when the seller approved it; publishing a new `NdaVersion` applies to new access requests only, unless an admin explicitly marks the old version superseded, in which case dependent grants stop authorizing until the buyer re-accepts. Test both paths.
4. Active seller-approved grant for **this buyer and this listing**.
5. Grant not expired/revoked and relevant accounts/listing not suspended.

No indirect access through API, previews, documents, cached HTML or metadata. Test no NDA, NDA-only, wrong buyer/listing, expired/revoked grant, suspended account, valid grant, and concurrent revocation/access. Revocation prevents **new** authorized access; it cannot recall previously obtained data or documents.

## 9. M5a — private uploads, quarantine and scanning (**STOP GATE**)

Use private S3-compatible storage; implement authorized upload, safe file validation, file metadata, quarantine-only initial state, ClamAV scan orchestration, result persistence, scanner-health and signature-freshness checks, and safe transitions (`QUARANTINED` → `CLEAN` / `INFECTED` / `SCAN_ERROR`, with approved review decisions stored separately). Never trust client scan status.

- Fail closed if ClamAV is unavailable, times out, signatures are too stale under documented policy, or a scan fails.
- Keep infected, unscanned and error files inaccessible to buyers. At the M5a gate, no buyer-facing download is claimed functional.
- Use official pin-verified ClamAV image; plan signature updates, resource consumption, failure modes and operational monitoring.
- Test clean file, EICAR safe antivirus fixture, scanner unavailable, signature-staleness/fail-closed behavior and timeout. Capture real scanner integration evidence, not mock-only results.
- Stop and present scanner implementation, storage policy and test evidence.

## 10. M5b — authorized release, secure gateway and auditing (**STOP GATE**)

A file scanned `CLEAN` is only **eligible**, never automatically visible: release also requires seller authorization and any applicable document publication policy. Implement scoped per-buyer/listing/document permissions, including NDA + active seller grant, alongside file-specific release.

Use an authenticated Node.js HTTP gateway that checks authorization immediately before storage fetch and streams bytes. No permanent public links or unguarded browser-facing object-store presigned URLs. Log access attempts and delivery outcomes. Allowed audit states: `DENIED`, `AUTHORIZED`, `STARTED`, `COMPLETED`, `INTERRUPTED`, `FAILED`. An authorized log entry is not proof of successful transfer; completed transfer is not proof the recipient opened/read it.

**Real interrupted-download integration test:** run a real server and storage service; authenticate; request a sufficiently large authorized document; receive part of the body; forcibly abort the socket/connection; assert the persisted audit record is `INTERRUPTED` and **not** `COMPLETED`. A mock stream or simulated error does **not** meet this acceptance criterion. Document any runtime limitation if it cannot reliably detect termination. Test complete delivery, wrong buyer, wrong document scope, missing NDA, expired/revoked grant, suspended user and scan-not-clean.

Document that downloaded files cannot be recalled. Per-buyer watermarking is out of scope.

## 11. Inquiry threads and deals — M6

One inquiry/message thread **per buyer-listing pair**, visible only to that buyer and the listing's one authorized seller; no seller-team participants in MVP. Server-check membership on each read/write. Paginate message and thread queries. Admin message reads require a documented moderation authorization, a mandatory reason, actor/time/thread ID and an **audit entry for every read**; otherwise deny. Test cross-buyer and unauthorized admin reads.

Contact sharing is a business policy decision: implement configurable warnings or blocks for obvious phone/email/external contact strings, disclose limits/false positives, never silently rewrite messages, and document that off-platform transactions cannot be prevented perfectly.

Deals use an explicit server-validated state machine: `INQUIRY → NDA → DATA_ROOM → OFFER → DILIGENCE → CLOSED` or `DROPPED` where transitions permit. Maintain transition definitions and role permissions. Preserve previous/new state, actor, timestamp and note in append-only history; use transactions. Prohibit invalid jumps and buyer-controlled seller decisions. An `OFFER` stage is not automatically legally binding; `CLOSED` is an application record and does not transfer legal ownership.

## 12. Launch hardening — M7 (**PUBLIC-RELEASE GATE**)

- PostgreSQL-backed distributed rate limiting for login, authentication-sensitive, inquiry and abuse-prone routes. Never substitute an in-memory per-instance limiter for public beta.
- Privacy notices and consent records where legally required; personal-data access/export and deletion request workflows, with status tracking and documented legal retention exceptions.
- Implement an approved retention/deletion schedule and backups/restore procedures; don't auto-delete NDA evidence or audit records before legal review.
- Security regression tests (CSRF, headers, cookies, authorization, abuse controls), operational monitoring, alerting, incident response and reliable backups.
- Review duplicate-request/idempotency protections, deployment resource requirements and actual scanner/storage/network limits.
- No public beta until required M1–M7 tests pass, admin MFA works, ClamAV scanning and file gateway are operational, legal review blockers are resolved, and applicable hardening is complete.

## 13. India regulatory and legal risk register

Treat statutory timelines below as **reference facts requiring re-verification from authoritative notifications and legal review**; never convert them into a claim of compliance:

- Digital Personal Data Protection Act, 2023 — notification G.S.R. 843(E), Gazette dated **13 November 2025**. Certain provisions commence on 13 November 2025, additional specified provisions on **13 November 2026**, and remaining specified provisions on **13 May 2027**.
- Digital Personal Data Protection Rules, 2025 — G.S.R. 846(E), Gazette dated **13 November 2025**. Initial rules effective 13 November 2025; Rule 4 effective **13 November 2026**; Rules 3, 5–16, 22 and 23 effective **13 May 2027**.

Additional items to verify and record in `docs/RISKS.md` (reviewer-sourced from secondary summaries, **UNVERIFIED** until checked against the Gazette): (a) the Rules were later corrected by corrigendum G.S.R. 892(E) dated 11 December 2025; (b) a DPDP (Removal of Difficulties) Order, 2026 exists, so treat the legal text as still evolving; (c) secondary sources report that Rule 8(3) requires a Data Fiduciary to retain personal data, traffic data and processing logs for one year, which may conflict with deletion requests and audit-log design. Resolve the interaction between mandatory retention, erasure requests and audit logs `[VERIFY WITH COUNSEL]` before implementing M7 deletion. The G.S.R. 843(E) number for the Act's commencement notification has not been independently confirmed.

Authoritative source to verify: official Gazette notifications and Government of India/MeitY releases; reference https://www.pib.gov.in/PressReleasePage.aspx?PRID=2190014 . If primary sources cannot be accessed, record **UNVERIFIED** rather than extrapolate.

`[VERIFY WITH COUNSEL]`: applicability and obligations, notices/consent, NDA text and e-acceptance enforceability, privacy/retention/erasure exceptions, cross-border processing, seller/buyer contracts, brokerage/advisory classification, transfer taxes and GST implications, asset vs share transfer, licences, lease assignment, disputes, rights over buyer/seller documents, and sector-specific legal requirements. A “not a broker/adviser” disclaimer does **not** settle the legal classification of the actual service.

Key non-legal risks: fake/inflated financial claims; incomplete liabilities; business owner dependency; seller supply and buyer liquidity; marketplace bypass/off-platform deals; leakage of public teaser identity; access revocation cannot retrieve copies; malware scanners do not guarantee safety; logged delivery does not prove consumption.

## 14. Baseline data model (refine in M0)

- `User`, `UserRole`, `Session`, `Account` (auth provider data), `AdminMfaRecoveryEvent`/equivalent auth data.
- `BusinessListing` (seller ID, segment, category, lifecycle, coarse public attributes, review info), `ListingConfidentialDetail` (separate table/record), `ListingReview`, `TeaserRiskReview`.
- `NdaVersion` (immutable artifact/hash), `NdaAcceptance`, `AccessRequest`, `AccessGrant` (buyer/listing/scope/expiry/revocation).
- `Document` (owner/listing, private object key, scan state, release state, metadata), `DocumentScan`, `DocumentAccessAudit`.
- `InquiryThread`, `Message`, `AdminMessageReadAudit`, `Deal`, `DealTransition`.
- `AuditEvent`, `PrivacyRequest`, rate-limiting records (M7).

Enforce foreign keys, uniqueness where appropriate (buyer+listing inquiry), constraints, indices, row ownership in service authorization, and lifecycle invariants. Avoid prematurely designing Professional team permissions.

## 15. Mandatory acceptance inventory (IDs fixed in M0 matrix)

Assign and preserve identifiers in `docs/ACCEPTANCE.md` for **at least**:

**Authentication and roles**: active DB session required; suspended existing session rejected next request; revoked session rejected; role removal effective; seller cannot become admin or approve own listing; admin MFA and recovery control; session cache disabled or proven safe for suspension/revocation/MFA-pending state; password-only or OAuth-only admin session rejected before MFA completes (per login method); first-admin bootstrap not reachable over HTTP.

**Teaser and discovery**: draft/rejected teaser not public; public DTO strictly allowlisted; no confidential fields in JSON/HTML/metadata/cache/errors; only bands/coarse location published; unreviewed free text not public; combination-re-identification checklist; no precise financial differential through filters.

**NDA/grants**: immutable version acceptance logged; NDA without grant denied; NDA-version change semantics tested (new requests vs superseded version); correct buyer+listing+resource grant required; wrong party/listing, expired, revoked and suspended cases denied; concurrent revocation semantics tested.

**Files**: private uploads; infected/error/unscanned excluded; real ClamAV clean/EICAR/unavailable/timeout cases; release requires seller decision and clean scan; no public URL; every request audited; incomplete stream logged interrupted by real abort; cross-buyer retrieval denied.

**Messages/deals**: thread participants authorized per request; admin reads require reason and audit; deal transitions validated and logged, no stage skipping, `CLOSED` does not imply legal transfer.

**Operational**: local Docker services boot and migrations run; dependency checks each milestone; pinned dependency versions; safe cookies/CSRF/CSP; rate limiting by M7; consent/export/deletion workflow by M7; backups and public-release criteria.

For each matrix entry, name the actual test and implementation after they exist; until then mark `NOT WRITTEN`. Negative security tests should prove real access paths, not isolated mocked predicates.

## 16. Human review package at each STOP gate

Present (1) milestone diff and commit hash; (2) important files/functions; (3) data model changes; (4) exact commands and observed test outputs, including meaningful failing red phase; (5) attack scenarios and how tests address them; (6) stubs/known risks; (7) reproducibility notes and any dependencies inaccessible due to environment; (8) explicit statement that next milestone has **not** started.

At M1 specifically, show the complete request path that rejects a suspended user's already-issued session. At M3, provide manually reviewed teaser re-identification examples. At M4, show NDA/grant enforcement. At M5a, present scan-state/release separation. At M5b, provide real interrupted-stream integration evidence.

## 17. Commercial validation, separate from software acceptance

Do not confuse a functioning marketplace with proven market demand. In parallel with M1, the founder should interview at least five real eligible business owners about willingness to sell, confidentiality conditions, price expectations, supporting financial evidence and commissions. Do not synthesize fictional interviews or claim validation without actual conversations. Track demand hypotheses separately from engineering tests.

## 18. Immediate next instruction to Codex

**Read this file first. Execute M0 only.** Inspect repo and prerequisites; build the plan, risk/stub docs and complete numbered acceptance matrix; commit M0 documentation if possible; stop for review. **Do not write M1 application code until M0 is explicitly approved.**

## Revision history

- **1.1** — Reviewer amendments: explicit `cookieCache` disablement and Better Auth 2FA advisory; per-method MFA gating test; admin bootstrap; NDA-version change rule; email delivery path; DPDP corrigendum, Removal of Difficulties Order and Rule 8(3) retention tension flagged as UNVERIFIED; message pagination; matching acceptance items.
- **1.0** — Initial consolidated specification.
