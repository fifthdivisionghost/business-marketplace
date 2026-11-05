# Unimplemented scope and boundaries

M0 is conditionally approved. M1 provides a private authentication foundation and is pending human review. See the [M1 review package](reviews/M1-REVIEW.md) for implemented scope and evidence.

| Planned stage | Absent capability / future verification |
| --- | --- |
| M1 boundary | Local-only administrator and email access. No automated reset for a lost mailbox, exhausted recovery codes or abandoned enrollment. No production email provider, public endpoint or production administrator activation. |
| M2 | Seller onboarding/lifecycle, confidential detail, approved public teaser split, manual confidentiality review and fictional demo seeds |
| M3 | Banded discovery, filtering/sorting/pagination, empty/error/responsive views and actual leakage/re-identification checks |
| M4 | Immutable NDA artifacts/acceptances, scoped seller grants, expiry/revocation/supersession and reusable authorization |
| M5a | Approved private object store, upload validation/quarantine, real ClamAV/signature checks, scan persistence, measured capacity and failure tests |
| M5b | Seller file release, scoped download gateway, real streaming cancellation and persisted delivery audit |
| M6 | Unique buyer-listing inquiries, paginated messaging, moderation read auditing, disclosed contact controls, deal state/history |
| M7 | PostgreSQL distributed limits, privacy/consent/export/deletion with approved retention, idempotency, production email, deployment sizing, monitoring/alerts/incident response and exercised backups/restore |

Magic-link mail is delivered to local Mailpit. Access-request and approval notifications, privacy correspondence and auth/security notifications remain unimplemented. Production provider, delivery retry and operational failure reporting remain open.

Deferred beyond Starter MVP: Professional tier interfaces/workflows; seller teams, broker delegation and organization membership; native apps; per-buyer watermarks. Segment remains modeled for later extension, but no Professional permissions are designed.

Excluded product claims/features: payments, escrow, lending/financing, commission collection, AI valuation, financial/identity verification, automatic legal transfer, legal advice and guaranteed anonymity/investment safety. CLOSED is an application state, not legal transfer. Scanning does not guarantee safety; revocation cannot retrieve copies; delivery logs do not prove reading.

Commercial interviews and legal advice are human activities, not synthetic software fixtures. No real seller interviews or legal approvals were produced. Do not populate test/demo content with real business confidential information.
