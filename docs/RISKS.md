# Risk register — SPEC 1.1 / M0

All risks OPEN unless explicitly stated; no implemented mitigation is claimed. Proposed owners below are roles, not assigned people. Review status PENDING. Tests and implementation are NOT WRITTEN; consult [ACCEPTANCE](ACCEPTANCE.md) and [PLAN](PLAN.md) for permanent requirements and evidence.

| Risk | Severity / owner / gate | Planned control and required evidence |
| --- | --- | --- |
| R01 Next-request suspension/revocation/role removal bypass via session cache | Critical; engineering; M1 | DB-backed sessions; disable cookieCache and all equivalent privilege caches; real unchanged-cookie tests across protected routes |
| R02 Admin MFA bypass by alternative login method | Critical; security; M1 | Official source docs say default 2FA gates credential endpoints, not OAuth/magic links; allowPasswordless does not change enforcement. Require supported server session-bound challenge for every method; otherwise isolated local admins only |
| R03 GHSA-xg6x-h9c9-2m83 cookie-cache first-factor session bypass | Critical; security; M1 | SPEC reports fixed in 1.4.9; advisory URL reachable. Registry candidate 1.7.17 is numerically above fix, not proof of safety. Disable cache; verify full advisory affected ranges/new advisories and installed release behavior before approval |
| R04 Missing current package/API/storage source evidence | Blocker; environment/operator; M0 | Garage docs CONNECT 403; OSV CONNECT 403; website docs blocked with some official GitHub mirrors available. Request permitted access to garagehq.deuxfleurs.fr and canonical sources linked there; api.osv.dev for independent audit if used. Version-match auth docs and review full security history; never invent compatibility |
| R05 Prisma latest prerelease / toolchain drift / dependency supply chain | High; engineering; M1 and every milestone | Exact stable candidates, verified registry/release metadata, matching Prisma pair, exact pins/lockfile, TLS/checksum/signature verification, full audit; no installs at M0 |
| R06 Self-promotion, bootstrap or recovery abuse | Critical; operator/security; M1 | Restricted audited operator bootstrap, no HTTP; production default disabled; MFA pending; single-use protected backup codes and throttled audited recovery without helpdesk bypass |
| R07 Public teaser re-identification and private serializer/cache leakage | Critical; product/security; M2/M3 | Separate private table/services, public allowlist, bands/coarse regions, manual review and suppression; actual API/HTML/hydration/metadata/cache/differential tests. Small town + specialty + revenue can identify seller; no anonymity promise |
| R08 Cross-user/listing/resource authorization failure | Critical; engineering; M4/M5b/M6 | Reusable per-request current DB authorization, scoped seller grants, expiry/suspension checks; real hostile direct-request matrix |
| R09 NDA version changes, concurrency and copies already obtained | High; engineering/counsel; M4 | Immutable accepted version/hash/evidence; explicit supersession semantics; real revocation race tests. Revocation cannot recall downloads/screenshots or previously authorized bytes |
| R10 Unsafe upload, scanner failure/stale signatures and false negatives | Critical; engineering/operations; M5a | Private quarantine, safe type/size, opaque keys, real clean/EICAR/error/timeout/staleness tests, fail closed. Malware scanners never guarantee safety |
| R11 Clean scan accidentally equated to seller release | Critical; engineering; M5a/M5b | Separate persisted state and explicit seller release plus buyer/listing/document authorization |
| R12 Object-store policy/credential leaks or license/support mismatch | Critical; operations/legal; M5a | Garage/SeaweedFS release-specific operations/private policy/license/maintenance/backup evaluation and human verification. No original MinIO default; no browser read URLs |
| R13 Incomplete transfer incorrectly logged complete; audit loss | High; operations; M5b | Real socket abort test, Node cancellation/lifecycle verification, persisted terminal state; authorization is not delivery and delivery is not proof of reading |
| R14 Scanner reload RAM/disk exhaustion, storage growth and unsupported deployment | High; operations; M5a/M5b | Official ClamAV docs plus measured idle/scan/reload disk/RAM; bounded concurrency/timeouts; production-like Node streaming/body limits; costs UNVERIFIED, no guessed budget |
| R15 CSRF/XSS/input abuse and accidental secret logging | High; security; M1/M7 | Origin/Fetch Metadata + CSRF, no mutating GET, secure cookies, workable CSP/headers, server validation and log redaction; negative tests |
| R16 Inquiry spam/brute force before distributed limiter | High; operations; M7 | Keep prerelease private; PostgreSQL multi-instance limits before public beta. Local in-memory limits cannot qualify |
| R17 Moderator overreach, contact filtering false positives and marketplace bypass | High; product/security; M6 | Per-read moderation reason/authority/audit, membership checks; configurable disclosed warning/block, never silent rewriting; bypass cannot be fully prevented |
| R18 Deal race/jump, duplicate writes or inconsistent audit/history | High; engineering; M6/M7 | Role-validated transition graph, transactional append-only history; concurrency/idempotency tests; OFFER/CLOSED do not establish legal transaction |
| R19 Email delivery unavailable or magic-link disclosure | High; operations; M1/M7 | Real local mail capture; choose production provider; validate delivery/retries, never log tokens/links; all notifications currently unimplemented |
| R20 Backup/restore failure, absent monitoring and incident response | High; operations; M7 | Test coherent DB/object/config restore, access restrictions and retention; alerts, runbooks and recovery targets; no recovery claim at M0 |
| R21 Fake/inflated financial claims, undisclosed liabilities, owner dependency | High; product/legal; ongoing | Seller-reported and indicative disclosures, diligence boundaries; never assert verified finances, profitability or investment safety |
| R22 Supply/liquidity, willingness to sell, commissions and off-platform demand | High; founder; alongside M1 | At least five real eligible owner interviews; separate market evidence from software tests; interviews NOT CONDUCTED here |

## Legal verification register — all UNVERIFIED / VERIFY WITH COUNSEL

No legal source has been authenticated or interpreted as compliance evidence at M0. The following are reference claims from SPEC §13, not independently verified facts:

- DPDP Act commencement reportedly G.S.R. 843(E), Gazette 13 November 2025; the notification number is independently UNVERIFIED. Reported staged dates: 13 November 2025, 13 November 2026 and 13 May 2027 for specified provisions. Verify exact provisions, timing and applicability with primary Gazette/MeitY sources.
- DPDP Rules reportedly G.S.R. 846(E), 13 November 2025; reported Rule 4 date 13 November 2026 and Rules 3, 5–16, 22–23 date 13 May 2027. Verify authenticated text rather than extrapolate.
- Reported corrigendum G.S.R. 892(E), 11 December 2025: UNVERIFIED; reconcile corrected rule text.
- Reported DPDP (Removal of Difficulties) Order, 2026: existence, text and implications UNVERIFIED.
- Secondary claim that Rule 8(3) requires one-year retention of personal data, traffic data and processing logs: UNVERIFIED. Counsel must resolve mandatory retention versus erasure/data minimization and NDA/audit evidence before M7 deletion design. Do not implement automatic deletion on assumptions.

Primary starting reference from SPEC: https://www.pib.gov.in/PressReleasePage.aspx?PRID=2190014 . Seek actual Gazette notifications and official MeitY releases; no legal review is complete.

Counsel review must cover applicability, notices/consent, NDA text and e-acceptance enforceability/evidence, immutable version supersession/reactivation, privacy access/export/erasure exceptions and retention, cross-border processing, seller/buyer contracts, brokerage/advisory classification of actual conduct, transfer taxes/GST, asset versus share transfer, licences, lease assignment, disputes, document rights and sector-specific requirements. A disclaimer does not settle legal classification. No payments/escrow/verification/legal closing features are in scope. Resolve launch blockers before M7 public release.
