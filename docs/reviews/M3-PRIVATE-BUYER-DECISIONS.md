# M3 v1.2 — private qualified-buyer marketplace design and decision register

**Date:** 7 November 2026 (Asia/Kolkata)  
**Source:** Founder product-direction decision in the current working conversation.  
**Status:** Product direction accepted; engineering implemented and tested for fictional local fixtures only; real eligibility, seller-disclosure policy, legal and human security gates **PENDING**. This document is not a claim of completed identity or financial verification, qualified legal advice, tested code, or authority to merge/deploy.

## Founder-confirmed product direction

- Marketplace browsing is **private**. Anonymous and logged-in but unqualified visitors see little or no business information: a generic landing page, account and application experience only.
- A buyer must be **professionally credible and financially qualified**, not merely logged in or granted the BUYER account role.
- Once approved, the buyer should see **transparent, decision-useful business information** and not only extreme anonymous teasers. The objective is to match real, capable acquirers with serious sellers and not attract casual browsing.
- The seller is told precisely which business-specific facts will be visible to approved buyers, expressly authorizes that disclosure, and can withdraw or revise it subject to current-revision re-review.
- Additional seller/third-party personal data, raw private documents, bank details, contracts and direct contact evidence remain controlled by later NDA, seller-granted data-room scopes and secure file handling. "100% transparency" is a product aim of honest, material disclosures, **not** a guarantee that all claims are independently verified or a mandate to reveal unnecessary third-party data.

## Required M3 engineering contract (no existing implementation claimed)

**Trust levels:** (1) Anonymous/unqualified → no listings, no listing IDs/counts, no catalog API. (2) Current MFA-admin-approved qualified BUYER with active DB session → reviewed seller-approved profile DTO, search/filter and listing details. (3) Proper NDA and matching seller-scoped grant → later M4 restricted records, followed by M5 document release.

**Buyer qualification:** Separate persistent application, decision and audit history; operator checks identity, acquisition role/intent and proportionate evidence of financial ability. Explicit pending, approved, rejected, expired and revoked/blocked states. Defined reviewer/reason/timestamps/expiry and requalification. Protect admin decisions by mandatory MFA, server-side current authorization, CSRF/Origin and transaction/audit. Never infer approval from BUYER role or client-provided status. Check at **every** server-side catalog read, including an unchanged cookie after revocation.

**Profile:** An immutable approved current-revision snapshot contains seller-authorized business trading name, agreed location/city, indicative exact asking price, correctly period-labelled reported revenue and optionally actual profit/loss where genuinely supplied, business operations, assets, known material liabilities and risks, owner involvement, sale structure and sale reason. Explicitly label missing/unsupported metrics and seller-reported/unverified values. The full owner/contact/financial evidence data record is **not** the profile DTO. Build a safe allowlist and preserve provenance; do not render unreviewed free text.

**Entry points to close:** Current /discovery page and /api/discovery GET plus /api/listings/public?id=... from v1.1 are unauthenticated. These are **identified code gaps**; docs alone do not fix them. All catalog/filter APIs, HTML, RSC, metadata, prefetch, exports and caches require same approval check. Generic 401/403 denial must not reveal listing existence or identifying data.

**Human/operator risk:** Approval may admit competitors or dishonest acquirers. Require a reviewed confidentiality agreement, access attribution, robust expiry and revocation, and audit/anti-enumeration controls. External information and preserved earlier public copies cannot be erased. No automated test or current-buyer approval proves confidentiality.

## Explicitly unresolved founder/compliance policy

These require real decisions and, where applicable, qualified counsel **before admitting real external buyers**:

| Decision | Current disposition |
| --- | --- |
| Identity evidence and review method; professionally eligible individuals/entities | **UNDECIDED** — do not claim independent KYC completion |
| Financial ability: acceptable documentation, recency, threshold relative to targets, review authority and minimum disclosure | **UNDECIDED** — self-stated budget is not verified funds |
| Buyer application rejection/review, expiration, recheck, appeals, suspected fraud and account re-approval | **UNDECIDED** — fail closed |
| Buyer confidentiality obligations and permitted sharing/copying, competitor policy and seller disclosure expectations | **UNDECIDED** — no binding legal conclusion |
| Personal/financial identity evidence intake, retention/deletion, access control and jurisdictional privacy notices | **UNDECIDED** — do not collect unprotected bank/ID artifacts |
| How seller consents to name, city, asking price, operations and risk disclosure; how amendments and withdrawal propagate | **UNDECIDED** — no automatic publication without seller agreement |
| External beta release, anti-scraping controls and audit-monitoring policy | **BLOCKED** by M3/M7, not implied by a private preview |

## Four earlier fictional confidentiality decisions — preserved; re-evaluation required

The founder selected these conservative *preliminary* outcomes under the former public-teaser threat model on 7 November 2026; see [the original record](M3-TEASER-REVIEW.md). They were not final approvals and are not retroactively discarded by the new product direction.

| Fictional case | Previously selected decision | Re-review under private-buyer model |
| --- | --- | --- |
| Juniper Loom Repair | Additional assessment before publication | Re-evaluate whether a seller-authorized named profile is acceptable **to qualified buyers**, rather than treating name/city visibility as inherently impermissible; assess competitor/copy risks and legacy public exposure |
| Copper Finch Foods | Stronger suppression and reassessment | Seller may wish to reveal category/city to qualified buyers; obtain specific disclosure consent, assess earlier ads/supplier linkability and whether external applicants are bound to confidentiality |
| Northstar Precision | Additional assessment before publication | Evaluate qualified-buyer identity/need, seller's visibility choices and trade-directory leaks; retain absolute ban on silently annualizing monthly-reported revenue |
| Saffron Cycle Services | Cumulative historical disclosure assessment before republication | Verify past public projections/copies, stable ID linkage and seller's understanding that revocation/new qualification cannot recall old copies |

**Status:** All four are **NOT APPROVED** until scenario-specific re-review and seller-disclosure decisions are documented. No hypothetical scenario substitutes for actual seller consent. SEC-025 remains **BLOCKED**.

## Milestone evidence and release rules

The v1.1 M3 draft PR and its 40/40 development/production evidence establish working unauthenticated discovery **under the old spec only**. They cannot establish v1.2 buyer qualification, authorization, approved-buyer disclosure, seller consent or leakage protection. The acceptance matrix preserves 99 original IDs and appends 16 new ones (SEC-059–066, FUNC-023–028, OPS-020–021), all new statuses NOT WRITTEN.

Implement and validate using actual PostgreSQL, Next.js HTTP/RSC/HTML and a development+compiled production regression suite, security test-first red evidence, lint/typecheck/build/audit and migration checks. Document evidence and obtain attributable human approval. **Do not mark SEC-025 PASS, merge PR #5, deploy, admit external buyers, or begin M4** before M3 v1.2 and this gate are approved.

## Engineering implementation update — 7 November 2026

The [v1.2 engineering review](M3-PRIVATE-BUYER-REVIEW.md) now records qualification, immutable seller-consented profiles, private catalog barriers and actual test evidence. The earlier NOT IMPLEMENTED status is historical. All unresolved founder/compliance decisions above remain unresolved; no real eligibility standards or contractual terms were invented. Real admissions and real disclosure authorization are hard-disabled. Fictional operator-created policies in the disposable loopback test database exercise the mechanics only. Human reassessment and M3 acceptance remain pending.
