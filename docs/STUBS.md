# Unimplemented scope and boundaries

M0 was conditionally approved. M1 merged at `4411c96`. M2 provides a private seller listing and review workspace. See the [M2 review package](reviews/M2-REVIEW.md) for scope and evidence.

| Planned stage | Absent capability / future verification |
| --- | --- |
| M1 boundary | Local-only administrator and email access. No automated reset for a lost mailbox, exhausted recovery codes or abandoned enrollment. No production email provider, public endpoint or production administrator activation. |
| M2 boundary | Local administrator review only. The fictional seed is an unpublished draft. Evidence is a private description until the M5 file milestones. |
| M3 v1.2 BLOCKED | The existing unauthenticated discovery, coarse band/region queries, responsive UI and 40/40 historical tests satisfy only superseded SPEC 1.1. **NOT IMPLEMENTED:** admin-approved qualification (identity/professional/capacity application, review, expiry and revocation), universal private listing access checks including legacy teaser IDs, seller-consented rich reviewed profiles, insider/competitor access audit, redesigned filter/UI security tests and dated human re-review. SEC-025 remains BLOCKED; all 16 new v1.2 acceptance IDs NOT WRITTEN. See [redesign decision register](reviews/M3-PRIVATE-BUYER-DECISIONS.md). |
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

The founder has authorized the direction of private, transparent, verified-buyer access but **not** any particular identity-proofing vendor, financial-capacity threshold, intake of identity/bank files, independent verification result, confidentiality contract text, applicant appeal, retention period, competitor exclusions, or real external buyer access. Manual policy and counsel review are pending. Profile records are seller-reported unless independently substantiated. No verified badge, public launch or automatic `BUYER`-role listing access may be claimed before M3 engineering and the STOP gate. The M4 NDA/grant remains for restricted evidence and documents, not a substitute for M3 qualification; M5 private scanning/download remains future work.
