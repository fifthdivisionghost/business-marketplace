# Starter Business Acquisition Marketplace — Authoritative Engineering Specification

**Version:** 1.3  
**Status:** Founder decisions Q1–Q18 documented on 7 November 2026; existing fictional-only M3 implementation has reported engineering tests, but new policy controls, real-buyer operation, human review and M3 gate approval remain PENDING.  
**Product scope:** India-first marketplace for acquiring operating small businesses with indicative asking prices of ₹5 lakh–₹50 lakh (Starter segment only).  
**Source of truth:** This document is authoritative with the founder decision ledger in [BUYER-VERIFICATION-POLICY.md](BUYER-VERIFICATION-POLICY.md). Changes require a documented specification revision and acceptance-matrix update.

## 1. Product objective and boundaries

Build a **private, curated business-acquisition marketplace**. Unverified or unqualified users cannot browse listings. Only a currently approved, professionally and financially qualified buyer may discover seller-authorized, reviewed, decision-useful business profiles. Profiles should disclose business identity, location, financial performance, operations and material risks to such buyers with meaningful provenance; no artificial anonymity that makes serious evaluation impossible. Further restricted evidence, personal/third-party data and direct contacts use scoped due-diligence controls. Sellers give informed authorization of the qualified-buyer disclosure profile. Administrators verify buyer eligibility and review seller disclosures. **Authentication or a BUYER role is not buyer verification.**

The product is **not** a verified-business directory, investment adviser, legal closing platform, lender, payment processor, or escrow provider. No claims of profitability, investment safety, regulatory compliance, independently verified financial statements or legally completed acquisitions are implied by the application.

### Scope
- **Starter** segment only: ₹5L–₹50L indicative asking prices. Store a `segment` enum/config value so a future Professional tier can be introduced without replacing the data architecture. Do **not** build Professional interfaces, teams, delegation or workflows.
- One authorized **seller account per listing** in this MVP (a single user may be both buyer and seller). **Both individual and organization-representative buyer applicants are eligible** under separately reviewed evidence/authority checks; organization team accounts/delegation/workspaces are deferred. Seller teams, brokers acting as delegated seller representatives and organization memberships remain deferred to `docs/STUBS.md`.
- Web, responsive desktop/mobile browser experience; no native mobile app.
- Use only fictional and explicitly labeled demo listings in non-production seeds. Never claim real verification or transactions for demo data.

### Non-goals
No payments, escrow, lending/financing, commission collection, AI valuation, **automated/external identity or financial verification service** (manual operator review is in scope; any future AI-assisted appeal checks require separate privacy/security approval), automatic legal ownership transfer, professional-team workspaces, per-buyer watermarks, or automated legal advice. Do not claim manual review conclusively proves a buyer's finances or a seller's claims.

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
- Input validation on every write; use strictly allowlisted response DTOs. Enforce **three disclosure boundaries** at schema/service/API and HTML/RSC/cache levels: (1) anonymous/unverified landing/application, containing NO listings or identifiable business data; (2) current approved qualified-buyer listings, containing only seller-authorized and admin-reviewed decision-useful information; (3) extra-sensitive documents, contact/personal/third-party data and data-room resources accessible only under M4+ scoped grants. Never confuse login, the BUYER role or self-submitted financial claims with approval. Do not load data from a higher disclosure tier into a lower-tier serializer, Next.js hydration/metadata, caches, search indexes, errors or logs. Fail closed on approval revocation, expiry, suspension, seller withdrawal or listing revision.
- CSRF protections for state-changing routes (including custom handlers), Origin/Fetch Metadata checks where applicable, no mutating GET, HttpOnly and Secure cookies in production, appropriate SameSite, security headers and restrictive workable CSP. Verify configuration and tests.
- Use safe file type/size restrictions, non-guessable object keys, quarantine, scan-state persistence, least-privilege storage credentials and no public buckets.
- Rate limit authentication and inquiry endpoints **before public beta** via PostgreSQL-backed multi-instance-compatible mechanism (M7); keep prerelease access private until operational. Document brute-force and spam risks earlier.
- Audit important administrative, authorization, message-moderation, grant, scan and document actions. Avoid exposing personal data, secrets, document URLs or NDA evidence in logs.
- Dependency audit after every milestone, with findings/decisions recorded; never misrepresent findings or claim a vulnerable version is safe without evidence.
- State changes needing consistent audit/history and permissions should use database transactions. Handle duplicate submissions where consequential (M7 idempotency hardening).

## 5. Roles and authentication — M1 (**STOP GATE**)

Roles: buyer, seller, admin. Users may have multiple roles. **BUYER role denotes account capability, not manual buyer qualification.** M3 must introduce independent, durable qualified-buyer approval state with audit history and current-session server checks; granting/removing BUYER alone must never unlock the marketplace. Only designated administrator provisioning may grant admin; no self-promotion. Define the first-admin bootstrap explicitly in PLAN (e.g., an audited operator-run CLI/migration, never an HTTP endpoint or a client-settable field), including how it is disabled or restricted in production and how it interacts with the MFA requirement. Seller ownership is linked to exactly one seller user per listing for this MVP.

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

**M2 legacy coarse teaser (admin-approved):** category, sufficiently coarse city/region (or broader when necessary), **banded** asking price and revenue, non-identifying controlled summary, immutable reference ID and publication status. This existing projection was built under v1.1 for unauthenticated public discovery; **v1.2 supersedes public availability**. Retain the safe historical projection and its test evidence, but deny anonymous access to it at the M3 gate. Never use coarse teasers as the sole information available to qualified buyers. No raw private data, personal contact, supplier/customer identities or unreviewed free text may leak to unauthorized users.

**Qualified-buyer profile (new M3 reviewed snapshot):** a separate, immutable, seller-authorized and admin-reviewed projection tied to the current published listing revision. To enable informed evaluation it may disclose the actual trading/business name, city/location at the agreed level, exact indicative asking price, precisely **period-labelled seller-reported** turnover and profit/loss when actually supplied, operational highlights, assets, known material liabilities/risks, owner involvement, sale structure and reason for sale, plus explicit missing-data labels. Apply evidence/provenance badges; unverified numbers are never described as independently checked. Do **not** serialize the raw confidential-detail row, publish unreviewed free text or silently fabricate absent profit numbers. Any material undisclosed field needed for evaluation must be requested from the seller or labelled unavailable, not made up.

**Restricted due-diligence details (M4+):** unredacted contracts, underlying statements, private contact/owner identifiers where applicable, personal data, bank/tax details, and named customers/suppliers remain under NDA, seller-granted resource scope, consent and legal/privacy limits. Even a qualified buyer does not automatically receive unnecessary third-party personal data or unrestricted downloads. Client-provided status and authorization fields must be ignored.

Teaser combinations (small town + specialty + revenue, etc.) can re-identify a business. Retain historical M2 review controls and evidence. Under v1.3, qualified-buyer profiles may intentionally identify the business **with seller authorization**, but verification is not a promise of secrecy: competitors, collusion, screenshots and onward disclosure remain threats. Require seller preview, affirmative consent to the exact buyer-visible profile, administrator review, confidentiality terms, documented residual risk and withdrawal/re-review on material edits. Public or unverified visitors must not receive identifiers or differential clues. Do not promise anonymity or perfect prevention of redistribution.

No seller can approve their own listing for publication or set their own verification status. Publication must be server-enforced. Demo data must be unmistakably marked as fictional.

## 7. Qualified-buyer approval and private discovery — M3 (**STOP GATE**, v1.2 supersedes the v1.1 public-teaser design)

**Pre-approval:** Anonymous visitors and signed-in but unqualified users see only a generic landing/application experience. There is **no unauthenticated discovery API**, teaser-by-ID endpoint, public listing count/facets, listing HTML/RSC/metadata, autocomplete or cache/index exposing seller information. Unknown resource IDs and rejected applicants receive uniform authorization-safe responses. Search engines do not receive catalog data; `noindex` is not an access-control mechanism.

**Buyer qualification:** Before any listing browse, require an active authenticated BUYER account and a **separate current admin-approved, auditable and revocable qualified-buyer status**. The operator checks identity, professional/acquisition intent and credible financial capacity under a documented, proportionate manual policy; record reviewer, timestamp, method category, scope, expiry/recheck and decision/revocation reason without exposing raw financial/identity evidence to public logs. Self-declaration or a BUYER role alone is insufficient. `PENDING`, `REJECTED`, `EXPIRED`, `REVOKED` and `SUSPENDED` all deny. Approval/revocation are MFA-admin-controlled and audited; applicant cannot approve itself. Recheck the **current DB-backed session, active role and qualification on every protected request**, including listing reads, filters and pagination, so revocation takes effect with the unchanged cookie. Formal eligibility thresholds, acceptable evidence, retention, appeal and legal notices require documented founder/compliance decisions before a real-buyer rollout; do not pretend a verification provider exists.

**Buyer-visible catalog:** Approved buyers can browse **meaningful, seller-authorized, admin-reviewed, current-revision** profiles (as defined in §6), including business identity and city where seller-approved, exact indicative price, period-labelled reported financials, operations, assets, liabilities, material risks and reason for sale as supplied. Do not force anonymous-style extreme suppression on qualified buyers. Mark each figure seller-reported/unverified or independently verified only when there is genuine review evidence. Missing financial metrics are marked missing; monthly revenue is not silently annualized. Filter by reviewed buyer-visible attributes, with bounded pagination, stable appropriate sorting, responsive accessible UI and explicit empty/error states. Buyer-visible counts and filters must never infer **restricted** data not already authorized for that buyer. Do not query raw confidential fields for discovery. Build an explicit allowlisted approved-buyer DTO/snapshot, not a raw model/JSON spread. Seller reviews and affirmatively approves disclosure before publication; stale snapshots, withdrawals, suspensions and role/qualification changes fail closed.

**Due diligence and mutual trust:** Full material disclosure means providing decision-useful information and honest limits, not unrestricted access to customer PII, bank details, third-party contracts or sensitive document binaries. Keep those behind M4 NDA, per-buyer/listing/resource seller grants and M5 file controls, with no unsubstantiated financial verification or 100%-accuracy claims. Establish reasonable confidentiality obligations and an access audit for qualified-catalog reads; prevent bulk download/scraping using documented controls before any real external launch. Manual approval does not eliminate competition, insider misuse or data-copy risks.

**M3 security and human review:** Prior `/api/discovery`, `/discovery`, and `/api/listings/public` must be identified and changed/removed so **all** anonymous and merely logged-in routes fail closed. Test real unauthenticated and unqualified direct HTTP, SSR, HTML, RSC, hydration, metadata, caching, URL/filter differential, forged role/qualification, stale session, revoked/expired approval, suspended account, seller revision/withdrawal, and approved-buyer positive paths. Confirm denied requests do not disclose IDs, counts, exact values, business names or DB details, including through error bodies and logs. Reassess the four fictional identity/linkage cases **under gated access and seller-approved transparency**, plus insider leak and historic-publication risks. Record reviewer/date, decisions, outstanding risk and seller disclosure rules. Existing v1.1 40/40 tests are **historical evidence only**, not acceptance of this redesign. **STOP before merging M3 or starting M4**; run real dev and production integration suites and all milestone checks.

### 7.1 Founder-approved buyer and disclosure operating rules — v1.3 (all 18 questions)

The exact 18-choice record, scope reconciliation and unresolved legal/engineering issues are in [BUYER-VERIFICATION-POLICY.md](BUYER-VERIFICATION-POLICY.md). Treat these as **binding product requirements** but **not implemented features or operational/legal authorization**. They supersede earlier v1.2 "undecided" product choices while leaving specific procedures/text/evidence standards for verification and legal review.

1. **Eligibility and phases (Q1–3, Q11, Q14–15):** individuals and organizations are eligible. Assess identity and actual intent before sensitive budget/evidence review. A buyer must establish a credible route to buy *at least one* Starter business, with financial evidence supporting their declared budget (bank-issued proof, redacted statements, credible financing commitments or demonstrably equivalent approved evidence). For an organization, establish registration, representative identity/authority, relevant ownership/control and organizational capacity. **Only a specially authorized verification administrator** with completed MFA may approve; general administrator privilege alone is insufficient once the specialist role is implemented. Maintain a reasoned, attributable decision and safe evidence references. Financial solvency is not guaranteed.
2. **Time and activation (Q4, Q8, Q18):** approval is valid for **six calendar months**, without silent automatic renewal; reassess financial capacity at renewal. For access, require current active session, BUYER role, nonexpired independent specialist approval, current signed platform confidentiality version and all applicable restrictions on every catalog/API/page request. When those conditions hold, activation is **automatic** with no second activation action. **No listing-price ceiling applies to verified buyers:** all ₹5–₹50L listings are eligible regardless of budget, except seller-defined competitor restrictions, unpublished/withdrawn profiles and other lawful blocks. Implement race-safe next-request revocation, expiry and denial after suspension.
3. **Confidentiality and evidence (Q5–6, Q12–13):** platform-wide agreement is accepted **before any browsing**, with immutable version/hash, time, party, records and reacceptance rules reviewed by counsel. Per-listing NDA and seller grant still govern restricted due diligence under §8. Rejected buyers request reconsideration through the **official monitored support email**, but identity/bank files are sent to a **secure in-account portal**, not ordinary unprotected email attachments. Authorized staff may review manually; any future AI assistance is separately approved, never assumed to deliver automated final approval. Evidence submission must be private, encrypted, file-validated, quarantined and malware-scanned, scoped to specialist reviewers, audited and retained under a **legally reviewed schedule** supporting renewals/investigations/audits. **No concrete retention duration or support address has yet been chosen.** No real collection before M5a-compatible secure processing and operator policy exist.
4. **Conflicts and seller control (Q7, Q16–17):** buyer must disclose relevant ownership/control, investments and represented companies and update material changes. Seller can exclude **identified direct competitors**; enforce this exclusion server-side on every catalog filter, search, detail, count and listing read without revealing a denied listing. Avoid unsupported promises of perfect competitor detection. Seller sees the exact named/precise financial/operational profile, **explicitly consents to that digest**, and an independent authorized administrator reviews before publication; edit/withdraw invalidates stale access.
5. **Viewing, inquiries and misuse (Q9–10):** sellers receive **anonymous aggregated view statistics**, not the identities of people who merely browsed; do not leak identities via low-cardinality aggregates. Disclose a buyer's verified name and professional profile to a seller **only when the buyer submits an inquiry**. Internal identified access logs remain restricted and audited. Upon credible serious confidentiality misuse, suspend marketplace access pending an authorized documented investigation; reinstate or permanently ban based on findings. A report is not proof of guilt.
6. **Readiness and milestone sequencing:** Current M3 fictional-only qualification and seller profile mechanics are **not evidence of implementing this new policy**. In particular, specialist reviewer roles, platform-agreement versioning, six-month default, affiliation/competitor restrictions, real organization/evidence handling, reconsideration, suspension casework, aggregate analytics and inquiry identity disclosure require separately tested work. Implement M3-scoped access/term/competitor/expiry controls before M3 approval or explicitly carry gate blockers; M4/M5/M6 features have their original milestones, **but real buyer admission must remain disabled until secure document handling, legal text, actual verification operations and external abuse protections are ready**. The M3 STOP gate and M4 sequencing cannot be bypassed to enable real access early; founder must document any approved milestone replan. **SEC-025 and OPS-021 remain BLOCKED; no merge/deploy/real rollout/M4 authorization.**

## 8. NDA and confidential access — M4 (**STOP GATE**)

Already-qualified buyer requests access to **additional restricted due-diligence resources** → buyer accepts a **specific immutable NDA version** → seller approves a **scoped access grant** → buyer can retrieve only permitted restricted information. The decision-useful, seller-authorized M3 qualified-buyer catalog does not require a separate per-listing NDA for initial browsing, **but every buyer must first have current acceptance of a versioned platform-wide confidentiality agreement plus active qualification**. Any listing-specific restricted due-diligence material requires a separate NDA and scoped seller-approved grant. Legal text and evidentiary enforceability remain `[VERIFY WITH COUNSEL]`; no unspecified test-only terms may enable real access. NDA acceptance **alone is never sufficient**. NDA text and legal enforceability remain `[VERIFY WITH COUNSEL]`.

Persist NDA content/hash/version, identity of accepter, relevant listing, timestamp and acceptance evidence, approval actor/time, grant scope, expiry and revocation metadata. Do not record a generic checkbox as automatically legally binding.

One reusable, server-side permission decision must verify all of:
1. Active authenticated buyer with current BUYER role **and unexpired, unrevoked admin qualification**.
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

- PostgreSQL-backed distributed rate limiting for login, authentication-sensitive, inquiry, qualified-catalog enumeration, document intake and abuse-prone routes. Never substitute an in-memory per-instance limiter for public beta.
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

**Teaser and discovery**: preserve v1.1 historical requirements and IDs, but supersede anonymous teaser access in v1.2. Anonymous/unverified access denied across all routes, HTML/RSC/metadata/caches/errors; separate audited qualification; immediate revocation and seller withdrawal; immutable seller-authorized/admin-reviewed qualified-buyer DTO containing decision-useful identity, location, period-labelled financials, operations and material risks; no raw restricted data or unauthorized differential; re-identification/insider misuse human review.

**NDA/grants**: immutable version acceptance logged; NDA without grant denied; NDA-version change semantics tested (new requests vs superseded version); correct buyer+listing+resource grant required; wrong party/listing, expired, revoked and suspended cases denied; concurrent revocation semantics tested.

**Files**: private uploads; infected/error/unscanned excluded; real ClamAV clean/EICAR/unavailable/timeout cases; release requires seller decision and clean scan; no public URL; every request audited; incomplete stream logged interrupted by real abort; cross-buyer retrieval denied.

**Messages/deals**: thread participants authorized per request; admin reads require reason and audit; deal transitions validated and logged, no stage skipping, `CLOSED` does not imply legal transfer.

**Operational**: local Docker services boot and migrations run; dependency checks each milestone; pinned dependency versions; safe cookies/CSRF/CSP; rate limiting by M7; consent/export/deletion workflow by M7; backups and public-release criteria.

For each matrix entry, name the actual test and implementation after they exist; until then mark `NOT WRITTEN`. Negative security tests should prove real access paths, not isolated mocked predicates.

## 16. Human review package at each STOP gate

Present (1) milestone diff and commit hash; (2) important files/functions; (3) data model changes; (4) exact commands and observed test outputs, including meaningful failing red phase; (5) attack scenarios and how tests address them; (6) stubs/known risks; (7) reproducibility notes and any dependencies inaccessible due to environment; (8) explicit statement that next milestone has **not** started.

At M1 specifically, show the complete request path that rejects a suspended user's already-issued session. At M3, provide manually reviewed seller-authorized qualified-buyer disclosure, re-identification, affiliation/competitor restriction and insider-leak scenarios, along with qualification/authorization revocation and platform-confidentiality acceptance evidence. At M4, show NDA/grant enforcement. At M5a, present scan-state/release separation. At M5b, provide real interrupted-stream integration evidence.

## 17. Commercial validation, separate from software acceptance

Do not confuse a functioning marketplace with proven market demand. In parallel with M1, the founder should interview at least five real eligible business owners about willingness to sell, confidentiality conditions, price expectations, supporting financial evidence and commissions. Do not synthesize fictional interviews or claim validation without actual conversations. Track demand hypotheses separately from engineering tests.

## 18. Immediate next instruction to Codex

**Current instruction (v1.2):** M0–M2 are historical. Keep M3 PR #5 as a draft, update implementation and tests for qualified-buyer-only access per §§4–8, and retain all previously completed milestone evidence. Perform test-first development and rerun real dev/production integration suites, lint, typecheck, build and dependency audit. Obtain the new M3 human confidentiality review. **Do not merge/deploy M3, or begin M4, until the M3 STOP gate is explicitly approved.**

## Revision history

- **1.3 — 7 November 2026** — All 18 founder decisions consolidated in the buyer-verification policy. Adds tiered individual/organization and financial verification; specialist MFA-admin approval; six-month renewal; platform confidentiality before automatic all-band access; seller-controlled competitor exclusions and mandated buyer affiliations; support-email reconsideration with secure portal evidence, prospective AI assistance; privacy-sensitive view analytics, inquiry-time buyer identity, misconduct suspension; seller-preview consent and documented retention/legal dependencies. Appends requirements without overwriting existing IDs or asserting implementation. SEC-025/OPS-021 and M3 STOP remain blocked.
- **1.2 — 7 November 2026** — Founder-directed private, verified-professional-buyer-only discovery; seller-authorized transparent profiles, distinct manual buyer qualification and no anonymous teaser/listing access; additional approval/revocation/DTO/insider-risk tests and M3 re-review required. Supersedes v1.1 public teaser discovery while preserving M1/M2 history and permanent acceptance IDs. Approval of product direction does **not** approve implementation, verified-buyer policy, legal terms or M3 gate.
- **1.1** — Reviewer amendments: explicit `cookieCache` disablement and Better Auth 2FA advisory; per-method MFA gating test; admin bootstrap; NDA-version change rule; email delivery path; DPDP corrigendum, Removal of Difficulties Order and Rule 8(3) retention tension flagged as UNVERIFIED; message pagination; matching acceptance items.
- **1.0** — Initial consolidated specification.
