# Unimplemented scope and boundaries

M0 was conditionally approved. M1 merged at `4411c96`. M2 provides a private seller listing and review workspace. See the [M2 review package](reviews/M2-REVIEW.md) for scope and evidence.

| Planned stage | Absent capability / future verification |
| --- | --- |
| M1 boundary | Local-only administrator and email access. No automated reset for a lost mailbox, exhausted recovery codes or abandoned enrollment. No production email provider, public endpoint or production administrator activation. |
| M2 boundary | Local administrator review only. The fictional seed is an unpublished draft. Evidence is a private description until the M5 file milestones. |
| M3 v1.2 real rollout BLOCKED | Private catalog, separate approval lifecycle, immutable seller preview/consent/admin review/withdrawal, detailed strict DTO and audit are implemented and tested with fictional disposable fixtures only. Real policy activation, legal terms, identity/financial evidence handling, human confidentiality review and M7 abuse/retention controls remain unavailable. [Review](reviews/M3-PRIVATE-BUYER-REVIEW.md). |
| M4 | Immutable NDA artifacts/acceptances, scoped seller grants, expiry/revocation/supersession and reusable authorization |
| M5a | Approved private object store, upload validation/quarantine, real ClamAV/signature checks, scan persistence, measured capacity and failure tests |
| M5b | Seller file release, scoped download gateway, real streaming cancellation and persisted delivery audit |
| M6 | Unique buyer-listing inquiries, paginated messaging, moderation read auditing, disclosed contact controls, deal state/history |
| M7 | PostgreSQL distributed limits, privacy/consent/export/deletion with approved retention, idempotency, production email, deployment sizing, monitoring/alerts/incident response and exercised backups/restore |

Magic-link mail is delivered to local Mailpit. Access-request and approval notifications, privacy correspondence and auth/security notifications remain unimplemented. Production provider, delivery retry and operational failure reporting remain open.

Deferred beyond Starter MVP: Professional tier interfaces/workflows; seller teams, broker delegation and organization membership; native apps; per-buyer watermarks. Segment remains modeled for later extension, but no Professional permissions are designed.

Excluded product claims/features: payments, escrow, lending/financing, commission collection, AI valuation, financial/identity verification, automatic legal transfer, legal advice and guaranteed anonymity/investment safety. CLOSED is an application state, not legal transfer. Scanning does not guarantee safety; revocation cannot retrieve copies; delivery logs do not prove reading.

Commercial interviews and legal advice are human activities, not synthetic software fixtures. No real seller interviews or legal approvals were produced. Do not populate test/demo content with real business confidential information.

### SPEC 1.2 qualifications and disclosure policy blockers

The founder has now **confirmed all 18 product-policy choices** in [the buyer-verification policy](BUYER-VERIFICATION-POLICY.md), including applicant eligibility, tiered capacity review, specialist review, six-month expiry, platform-wide confidentiality, seller competitor exclusions, affiliation reporting, appeals support-email initiation with secure-portal evidence, and seller exact-profile authorization. **These choices are not implemented or legally reviewed**; identity-proofing vendor selection, precise evidence freshness and processing rules, secure intake, final contractual language, exact retention period, competitor matching/appeals, support mailbox identity and real external buyer admission remain blockers. Manual policy and counsel review are pending. Profile records are seller-reported unless independently substantiated. No verified badge, public launch or automatic `BUYER`-role listing access may be claimed before M3 engineering and the STOP gate. The M4 NDA/grant remains for restricted evidence and documents, not a substitute for M3 qualification; M5 private scanning/download remains future work.

## SPEC 1.3 founder policy implementation stubs — 7 November 2026

| Stage / gate | Required but not implemented or evidenced |
| --- | --- |
| M3 new policy controls | Dedicated verification-admin privilege and organizational authority/affiliation checks; immutable versioned platform confidentiality acceptance before browsing; six-month capacity recheck/expiry; seller competitor-block controls and query-wide filtering; automatic access after all conditions regardless of buyer budget; comprehensive direct API/HTML/RSC/race tests and human disclosure-risk approval. Earlier 44/44 are v1.2 only. |
| M3 founder/legal operations | Verification SOP/evidence credibility and recency, seller and platform terms, disputes and competitor exclusions, reacceptance policy, formal human re-identification sign-off. No real applicants or disclosures activated. SEC-025 and OPS-021 BLOCKED. |
| M5a/before real evidence intake | Secure in-account buyer-identity/financial document portal, encrypted storage, quarantine/scan, admin-scoped reads, secure reviewer download, access logs and legally reviewed retention/deletion/backup controls. Ordinary support-email attachments are **not** the portal. Document-ingestion staging may require human milestone replanning; no M4/M5 bypass. |
| M6 | Privacy-safe aggregate view metrics for sellers; identity/professional buyer disclosure only after explicit inquiry, with buyer notice and access-audit controls. |
| M7 and real release | Monitored owned support inbox, confidential appeals/investigation and suspension lifecycle, audit retention/monitoring, distributed catalog anti-enumeration controls, legal privacy compliance and operational incident response. Optional AI-assisted reviews must pass separate design/privacy approval; not automatic or currently available. |

SPEC is now version 1.3; 132 permanent acceptance IDs (17 new NOT WRITTEN). See [policy](BUYER-VERIFICATION-POLICY.md) and [updated plan](PLAN.md).

## SPEC 1.3 M3 controls now implemented — scope update

The earlier 17-NOT-WRITTEN row is historical. Dedicated verification-admin authority/MFA, immutable versioned platform agreement acceptance, server six-calendar-month expiry/renewal with new capacity reassessment, affiliation updates/re-review, seller competitor controls and query-wide exclusions, and automatic budget-neutral catalog authorization now have fictional-only engineering evidence. See [current review](reviews/M3-QUALIFIED-POLICY-REVIEW.md).

Real financial/identity evidence intake stays disabled. M5 storage/quarantine/scanning/reviewer delivery and retention, M6 privacy-safe seller analytics/inquiry identity, and M7 monitored support/appeals/investigation/distributed abuse controls remain unimplemented dependencies. No real legal terms, retention schedule or human gate sign-off exist. Do not activate real admissions, merge, deploy or begin M4.
