# M3 Buyer Discovery — engineering evidence and human privacy review inputs

Date: 6 November 2026 (Asia/Kolkata). SPEC v1.1. Branch: `feat/m3-public-discovery`; baseline/main: `8d80e82c7527284caf72d78971c83fe60cda155a`.

**Engineering checks complete; human privacy review NOT PERFORMED. SEC-025 remains BLOCKED pending dated human evidence. M3 is a STOP gate. M4 has not started.** The milestone commit is the commit introducing this report; its full SHA and draft PR URL are supplied in the delivery and PR. Review with `git diff 8d80e82c7527284caf72d78971c83fe60cda155a..HEAD`.

## Implementation and model

- [Shared public boundary](../../src/server/listings/public.ts): `publicRows` and `publicDto` are extracted from M2. Both the existing single-teaser endpoint and discovery use this same predicate and exact nine-field DTO. One database statement requires a currently published listing, matching revision, eligible approval, completed risk checklist, immutable approved projection, consistent annual revenue and eligible seller. It selects no seller ID, reviewer notes, confidential detail, exact amount, address, timestamps or unreviewed summary.
- [Discovery service](../../src/server/discovery/service.ts): `discover` filters only the approved snapshot's public category, region, asking-price band and revenue band. Null/suppressed fields do not match filters. Parameterized SQL, no text search, exact financial range, location lookup, faceted counts, totals or private-value ordering. The response contains only `items` and `nextCursor`.
- [Input contract](../../src/discovery-options.ts): `parseDiscovery` rejects unknown/duplicate keys, unsupported enums, exact prices, invalid cursors and limits outside 1–24. Default page size 12. URL input is bounded to 512 encoded characters. Empty form selections mean any. Cursor is a public UUID comparison, never a lookup of a hidden record. Sorting is public reference A–Z or Z–A, with unique immutable IDs and keyset pagination. A one-row lookahead determines whether another public page exists. No private count is computed. Concurrent publication/withdrawal can change subsequent pages; this is not a frozen database snapshot.
- [API](../../src/app/api/discovery/route.ts): unauthenticated GET on the private preview, no mutation endpoint, generic 400/503 responses and `no-store`. [Proxy](../../src/proxy.ts) rejects malformed discovery queries before Next renders search parameters into HTML/RSC. A separately bounded `_rsc` framework transport key is accepted only for the page, never as a filter. Invalid page requests return static, accessible 400 HTML without echoing input.
- [Page](../../src/app/discovery/page.tsx) and [styles](../../src/app/globals.css): responsive server-rendered cards, native labelled select controls, keyboard skip link and focus indicators, apply/reset filters, forward/first-page links and explicit empty/error states. Metadata is fixed, contains no listing data and declares noindex/nofollow. Listing navigation/filter submission uses full document requests to recheck publication state. No search index, new persistence or browser data cache is added. Existing dynamic layout/proxy keep HTML/RSC out of shared caches.
- No schema or migration changes, dependency changes, environment configuration changes or new state-changing routes. M1/M2 mutation CSRF regressions remain in both full suites. Pre-release access still relies on loopback/private deployment; noindex is not an access control.

## Test-first evidence and attacks

[Test implementation](../../tests/integration/auth.test.ts), `describe("M3 discovery")`, adds seven real HTTP/PostgreSQL/Chromium cases using fictional fixtures created, reviewed and published through M2's authenticated HTTP path. Tests use a disposable database, including operator-only corruption/permission probes; these are not application authorization paths or human privacy reviews.

Before implementation, `node /tmp/m3-run.mjs npm test -- tests/integration/auth.test.ts -t 'M3 discovery'` reached real Next.js after successful PostgreSQL/Mailpit sign-in and publication setup: **5 failed, 28 filtered out**. The existing application returned **404 instead of 200** for browse, leakage, filter-combination, paging and withdrawal probes, and **404 instead of 400** for malformed inputs. This is missing behavior, not a setup failure. [Red output](evidence/M3-red.txt)

| Permanent IDs | Actual test names / observed behavior |
| --- | --- |
| SEC-023 | `no-leak-surfaces`: unauthenticated JSON matches M2's exact DTO; HTML, actual `text/x-component` RSC, fixed metadata and cache re-requests exclude private markers, seller ID, precise amounts and identifying fields. JSON has no ETag; pages and API are no-store. |
| SEC-024 | `malformed inputs reject uniformly without echo or precision probes`: 13 malformed/duplicate/range/sort/SQL-like requests return the same 400 JSON; precise query value is absent from 400 HTML; POST returns 405. |
| SEC-024, SEC-025 | `no-filter-differentials and reidentification-regressions`: all 16 subsets of four filters; suppressed candidate category, region and revenue cannot be discovered through filters. Changing private financial figures and precise address leaves every JSON response, order and cursor unchanged. No totals/facets are returned. |
| FUNC-010, FUNC-011 | `browse-filter pagination-sort is bounded and stable`: both public-ID sort directions, two-item pages, repeatable results, no duplicates, all published fixtures included, terminal cursor and explicit empty response. |
| SEC-023 | `stale approvals suspended listings and sellers vanish from warmed responses`: all six nonpublished states, a draft, stale revision, ineligible approval, removed seller role, suspended listing and suspended seller disappear. Warm HTML/RSC responses do not retain suspended seller fixtures. |
| SEC-023 | `query needs no confidential-table access and DB errors are generic`: discovery still succeeds after the runtime role loses SELECT on the confidential table. Revoking its public-table read produces generic 503 API and a safe page error, without SQL/permission/Prisma details. Grants are restored in finally blocks. |
| FUNC-012 | `responsive-web: keyboard filters, paging, empty and error states`: actual Chromium at 1280×900, 768×1024, 390×844 and 320×740, no horizontal overflow, keyboard skip-to-results, explicitly named controls, first/next page behavior, filter submission, fictional labels and empty/invalid states. Engineering inspected desktop, tablet and mobile rendering and screenshots. This is not a complete assistive-technology audit. |

Initial five-case implementation run: **5 passed, 28 filtered out**. Expanded run: **6 passed, 1 failed, 28 filtered out** because browser selection exposed a nested-label accessible-name problem (first surfaced as a 30-second timeout; bounded operation timeout localized it). Labels were separated from their selects. The next run exposed a case-sensitive assertion against CSS-uppercase fictional copy; assertion corrected without weakening the label requirement. Final full suites below include all seven cases and have no skipped tests. No test or visual inspection substitutes for SEC-025 human review.

## Reproducibility and executed checks

Node **26.13.0**, npm **11.19.0**, Docker **29.9.2**, Compose **5.6.1**, pinned Next **16.4.5**, PostgreSQL **18.6**, Mailpit **1.33.0**, existing pinned Chromium shell build **1248**. Existing Docker test services `marketplace-m2-check-db-1` and `marketplace-m2-check-mail-1` were used on loopback ports **25432**, **21025**, **28025**. Docker access needed the approved sandbox escalation. Initial use of an older temporary test credential file failed before migration execution; the matching existing local credentials were then used. No TLS/checksum bypass or environment configuration edit occurred.

`/tmp/m3-run.mjs` is a temporary command wrapper, not a committed secret file. It loads the existing `.env` and `.env.operator` into memory, sets only the child process's database URLs to port 25432/database `marketplace_m1_test`, SMTP host/port to 127.0.0.1:21025, `M1_MAILPIT_URL=http://127.0.0.1:28025`, `PLAYWRIGHT_BROWSERS_PATH=/tmp/bm-m2-playwright`, and `NEXT_TELEMETRY_DISABLED=1`, then runs the command arguments. To reproduce elsewhere use the README's disposable setup and equivalent environment values. Tests reject non-loopback/non-test database URLs; they mutate fixtures and archive earlier published test fixtures to isolate discovery. Never run against business data. The server child does not receive operator credentials.

M2's final follow-up hardening was marked unexecuted in its prior report. Before M3 implementation, the existing baseline passed **33/33 development and 33/33 production tests**, lint, typecheck and production build. All ten migrations were already applied. This closes that execution prerequisite, not a new human approval claim.

| Exact command | Observed result |
| --- | --- |
| `docker info --format '{{.ServerVersion}}'`; `docker compose version` | 29.9.2; 5.6.1 |
| `npm view next@16.4.5 version` | 16.4.5 verified from registry |
| `node /tmp/m3-run.mjs node node_modules/prisma/build/index.js migrate deploy` | Ten migrations found; no pending migrations |
| `node /tmp/m3-run.mjs node node_modules/prisma/build/index.js migrate status` | Database up to date, ten migrations |
| `node /tmp/m3-run.mjs node node_modules/prisma/build/index.js migrate diff --from-config-datasource --to-schema prisma/schema.prisma --exit-code` | No difference detected, exit 0 |
| `node /tmp/m3-run.mjs npm test` | **40 passed across 4 files; zero skipped**. Includes all M1/M2 regressions, populated migration upgrade tests, 7 M3 cases and 3 unit tests. [Output](evidence/M3-development.txt) |
| `npm run lint` | Exit 0; zero warnings |
| `npm run typecheck` | Exit 0 |
| `NEXT_TELEMETRY_DISABLED=1 npm run build` | Exit 0; discovery API and page dynamic |
| `M1_TEST_PRODUCTION=1 node /tmp/m3-run.mjs npm test` | **40 passed across 4 files; zero skipped**, fresh compiled production server. [Output](evidence/M3-production.txt) |
| `npm audit --json` | Zero reported vulnerabilities in unchanged dependency tree |
| `npm audit signatures` | 338 registry signatures and 135 attestations verified |
| `git diff --check`; ordered acceptance-ID comparison against baseline | Exit 0; all **99** original IDs and requirement statements retained; SPEC unchanged |

Current official [Next page/searchParams documentation](https://nextjs.org/docs/app/api-reference/file-conventions/page) and [route-handler documentation](https://nextjs.org/docs/app/api-reference/file-conventions/route) were checked for the Promise searchParams and Request/Response API. Installed-version build and actual dev/production behavior corroborate their use. No new package or API is assumed from memory. No required automated check remains skipped or blocked; human review remains outstanding.

## Concrete fictional re-identification examples — proposals only

All names, towns, figures and circumstances in this section are invented and are **not application seed data or completed human reviews**. Before/after choices below are engineering proposals for a human reviewer. Exact numbers are used here only to illustrate what must stay private; the application never publishes these exact values.

| Fictional case and unsafe proposed disclosure | Attacker's outside knowledge and identifying combination | Proposed publication using current M2 controls | Residual risk / decision still needed |
| --- | --- | --- | --- |
| “Juniper Loom Repair”, fictional small town “Kesarwadi”, a specialist loom-repair shop; ₹12,34,567 asking, ₹23,45,678 annual revenue | A local buyer knows there is only one loom repairer, whose owner recently mentioned retirement. Town + specialty + revenue bracket points to it even without a name. | Publish SERVICES, suppress region and revenue, retain only mandatory ₹10L–<₹25L asking band and fixed summary. No town, specialty, retirement text, identity or precise amount. | The public price band and outside sale rumor may still identify it. Human must reject publication if suppression cannot sufficiently reduce risk; current schema cannot suppress the mandatory price band. |
| “Copper Finch Foods”, fictional “Bela Crossing”, the only gluten-free commercial bakery serving nearby schools; asking ₹31,00,007, annual revenue ₹62,00,009 | Supplier catalogs and an earlier advertisement link the unique product, school customers, location and revenue estimates. | Generalize specialty to FOOD and town to existing WEST region; suppress revenue. If FOOD + WEST still narrows too far, suppress category/region too or reject. Customer names, distinctive photos and product specialty are never public. | Prior advertisements may already disclose the exact business. Broad region alone is not proof of anonymity; reviewer must consider external information and seller confidentiality conditions. |
| “Northstar Precision”, fictional “Rivanpur”, a sole specialty dental-tool manufacturer; asking ₹49,99,999, reported monthly revenue ₹8,12,345 | Trade-directory membership and a rumor about the only owner seeking a buyer identify a unique local specialist. Annualizing the monthly figure would create a misleading and identifying signal. | Suppress category and region; monthly revenue stays null under M2's period rule, with no extrapolation. Only ₹25L–₹50L asking band and generic summary remain. | At a small marketplace cohort, even a high asking band can isolate the business. Human may need to reject/withhold it entirely. No automatic cohort threshold or anonymity guarantee exists. |
| Re-publication of fictional “Saffron Cycle Services” under the same immutable public ID after a previously visible region/revenue is suppressed | A scraper retains earlier approved teasers and links successive versions by the public reference. New suppression cannot erase old knowledge. | Withdraw during edits, require fresh approval, and review the cumulative disclosure history before republishing. Suppress risky fields or reject the new publication. | Previously captured public information cannot be recalled. No-store prevents reuse by compliant caches, not screenshots or scrapers. Human must assess cumulative risk, not just the latest snapshot. |

The automated suppression/differential tests exercise the technical controls relevant to these proposals. They do not model an attacker's full external knowledge, determine a safe cohort, or prove these examples safe to publish.

## Interactive browser walkthrough and UI fixes

At the user's additional request, opened the actual local app in the visible in-app browser and navigated Account → Discovery → Seller workspace → Account. No marketplace process was still listening, so started this checkout on `127.0.0.1:3000` using the existing disposable fictional test dataset, without repository environment edits or operator credentials in the server process. Exercised native filtering to an empty result, clearing filters, reverse sort and the signed-out seller action. Inspected rendered screenshots at the default desktop viewport, 320×740 and 768×1024; the 320px page reported a 320px scroll width with no horizontal overflow.

Observed and fixed: the seller page lacked a direct return to discovery; account/seller pages abruptly reverted to the old dark unstyled appearance; mobile sign-in/workspace controls were small; the signed-out workspace displayed a raw HTTP 401 instead of actionable guidance. [Account page](../../src/app/page.tsx), [seller page](../../src/app/listings/page.tsx), [workspace message](../../src/app/listings/workspace.tsx) and shared CSS now provide consistent colors, readable/touch-sized controls, return navigation and a clear sign-in instruction. No authentication or authorization rule changed. Reloaded the live pages and verified each visible fix. Restored the browser's default viewport and left discovery open. Automated browser regressions now cover four viewport sizes; both complete suites and production build were rerun after these changes.

Final suite screenshots: [desktop](evidence/M3-desktop.png), [320px mobile](evidence/M3-mobile.png).

This engineering browser walkthrough is not the required human confidentiality review and does not close SEC-025.

## Human review record — intentionally incomplete

- Reviewer identity/role: **PENDING — no human review supplied**.
- Review date: **PENDING**.
- Per-example final suppression/generalization/rejection decision and rationale: **PENDING**.
- Inspection of API, HTML/RSC, metadata/cache behavior and cumulative public history: **PENDING**.
- Accepted residual risks and any required changes: **PENDING**.
- Explicit M3 gate approval: **NOT RECEIVED**. SEC-025 is blocked until attributable evidence and decisions are recorded; do not substitute an agent's fictional fixture checklist for this record.

## Remaining risks and next gate

Discovery can enumerate currently public listings and therefore public cohort sizes, even though no totals/facets are exposed. Small cohorts, known sale rumors, outside directories and successive approved versions can re-identify sellers. No constant-time response guarantee, production load/capacity result, scraper prevention, k-anonymity or erasure of previously downloaded information is claimed. Public-ID sorting does not imply recency, quality or financial ranking. Bounded page size does not replace M7 distributed abuse controls.

Production admin/email, legal review, NDA/grants, files/scanning, downloads, inquiries, distributed rate limiting and release operations remain outside M3 as tracked in STUBS. Keep the preview private until M7. **Stop after this draft PR: no merge, deployment or M4 work.**

## Final packaging — 7 November 2026

Resumed from the staged M3 changes using repository files and terminal commands only. Trimmed trailing blank lines from the three saved test logs so the staged whitespace check succeeds. No application or test code changed after the final 40/40 development and production runs above; those suites were preserved rather than rerun. All 99 IDs and requirement statements, local documentation links and unchanged SPEC were rechecked before commit. Human confidentiality review remains pending.
