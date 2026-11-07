import Link from "next/link";
import { headers } from "next/headers";
import type { ProfileInput } from "../../profile-fields.ts";
import { BuyerQualification } from "./qualification.tsx";
import type { Metadata } from "next";
import { categories, regions } from "../../listing-options.ts";
import { askingBands, revenueBands, parseDiscovery, discoveryUrl } from "../../discovery-options.ts";
import { catalogResponse } from "../../server/discovery/service.ts";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Browse businesses | Starter Marketplace",
  description: "Private marketplace. Buyer qualification and seller disclosure authorization are required.",
  robots: { index: false, follow: false },
};
const label = (value: string) => value[0] + value.slice(1).toLowerCase();
export default async function Discovery({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    if (Array.isArray(value)) value.forEach(v => params.append(key, v));
    else if (value !== undefined) params.append(key, value);
  }
  params.delete("_rsc");
  const query = parseDiscovery(params);
  const response = await catalogResponse(new Headers(await headers()), params);
  if (response.status === 401 || response.status === 403) return <main>
    <h1>Buyer qualification required</h1><p>This private marketplace requires a current, separately approved buyer application. A BUYER role or sign-in alone does not grant access.</p>
    <p>Real-buyer admissions are unavailable while operator policies and confidentiality terms await review. Do not submit identity or bank documents.</p>
    <Link href="/" prefetch={false}>Account and sign-in</Link><BuyerQualification />
  </main>;
  type Item={id:string;listingId:string;profile:ProfileInput;fictional:boolean;provenance:string;missingMetrics:string[]};
  const result: {items:Item[];nextCursor:string|null}|null=response.ok?await response.json():null;
  return <main className="discovery">
    <a className="skip-link" href="#results">Skip to results</a>
    <nav aria-label="Main navigation"><Link href="/" prefetch={false}>Account</Link><a href="/listings">Seller workspace</a><a href="/buyer-account">Qualification and confidentiality</a></nav>
    <header><p className="eyebrow">Starter Marketplace · Private preview</p><h1>Find your next business</h1>
      <p>Explore operating businesses with indicative asking prices of ₹5 lakh–₹50 lakh.</p>
      <p>Profiles are seller-authorized and reviewed for disclosure. Financial information is seller-reported and unverified. Qualification does not guarantee confidentiality.</p></header>
    <form action="/discovery" method="get" className="discovery-filters">
      <div className="filter-field"><label htmlFor="category">Category</label><select id="category" name="category" defaultValue={query?.category ?? ""}>
        <option value="">Any category</option>{categories.map(x => <option key={x} value={x}>{label(x)}</option>)}
      </select></div>
      <div className="filter-field"><label htmlFor="region">Broad region</label><select id="region" name="region" defaultValue={query?.region ?? ""}>
        <option value="">Any region</option>{regions.map(x => <option key={x} value={x}>{label(x)} India</option>)}
      </select></div>
      <div className="filter-field"><label htmlFor="askingPriceBand">Indicative asking price</label><select id="askingPriceBand" name="askingPriceBand" defaultValue={query?.askingPriceBand ?? ""}>
        <option value="">Any price band</option>{Object.entries(askingBands).map(([k,v]) => <option key={k} value={k}>{v}</option>)}
      </select></div>
      <div className="filter-field"><label htmlFor="revenueBand">Reported annual revenue</label><select id="revenueBand" name="revenueBand" defaultValue={query?.revenueBand ?? ""}>
        <option value="">Any revenue band</option>{Object.entries(revenueBands).map(([k,v]) => <option key={k} value={k}>{v}</option>)}
      </select></div>
      <div className="filter-field"><label htmlFor="sort">Sort by profile reference</label><select id="sort" name="sort" defaultValue={query?.sort ?? "id-asc"}>
        <option value="id-asc">Reference A–Z</option><option value="id-desc">Reference Z–A</option>
      </select></div>
      <div className="filter-actions"><button type="submit">Apply filters</button><a href="/discovery">Clear filters</a></div>
    </form>
    <section id="results" aria-labelledby="results-title" tabIndex={-1}>
      <h2 id="results-title">Qualified-buyer opportunities</h2>
      <p>Filters use only authorized profile fields. Revenue-band filters apply to reported full-year figures.</p>
      {!query ? <p role="alert">Invalid filters. <a href="/discovery">Reset filters</a>.</p>
        : !result ? <p role="alert">Discovery is temporarily unavailable. <a href={discoveryUrl(query)}>Try again</a>.</p>
        : result.items.length === 0 ? <p role="status">No authorized profiles match these filters. Try a broader selection.</p>
        : <ul className="teaser-grid">{result.items.map(item => <li key={item.id}><article aria-labelledby={`title-${item.id}`}>
          <p className="eyebrow">{item.fictional ? "Fictional demo · " : ""}Seller-authorized profile</p>
          <h3 id={`title-${item.id}`}>{item.profile.businessName}</h3>
          <p>{item.profile.city} · {label(item.profile.region)} India · {label(item.profile.category)}</p>
          <p>Seller-reported / unverified. Disclosure review is not financial verification.</p>
          <dl><dt>Indicative asking price (₹)</dt><dd>{item.profile.askingPrice.toLocaleString("en-IN")}</dd>
            <dt>Reported revenue (₹) · {item.profile.periodLabel} · {item.profile.revenuePeriod}</dt><dd>{item.profile.revenue?.toLocaleString("en-IN") ?? "Not supplied"}</dd>
            <dt>Reported profit / loss (₹) · same period</dt><dd>{item.profile.profitLoss?.toLocaleString("en-IN") ?? "Not supplied"}</dd>
            {(["operations","assets","liabilities","materialRisks","ownerInvolvement","saleStructure","saleReason"] as const).map(key=><div key={key}><dt>{({operations:"Operations",assets:"Assets",liabilities:"Known liabilities",materialRisks:"Material risks",ownerInvolvement:"Owner involvement",saleStructure:"Sale structure",saleReason:"Reason for sale"})[key]}</dt><dd>{item.profile[key]}</dd></div>)}
          </dl>
          <p>Contacts, underlying evidence and restricted documents require later due-diligence permissions.</p>
          <p className="reference">Profile reference: {item.id}</p>
        </article></li>)}</ul>}
      {query && result && <nav aria-label="Discovery pages">
        {query.cursor && <a href={discoveryUrl(query)}>Back to first page</a>}
        {result.nextCursor && <a href={discoveryUrl(query, result.nextCursor)}>Next page</a>}
      </nav>}
    </section>
  </main>;
}
