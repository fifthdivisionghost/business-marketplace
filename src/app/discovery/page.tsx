import Link from "next/link";
import type { Metadata } from "next";
import { categories, regions } from "../../listing-options.ts";
import { askingBands, revenueBands, parseDiscovery, discoveryUrl } from "../../discovery-options.ts";
import { discover } from "../../server/discovery/service.ts";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Browse businesses | Starter Marketplace",
  description: "Explore reviewed public business teasers with indicative price bands and seller-reported annual revenue bands.",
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
  const query = parseDiscovery(params);
  let result: Awaited<ReturnType<typeof discover>> | null = null;
  if (query) { try { result = await discover(query); } catch { /* Generic error, never render DB details. */ } }
  return <main className="discovery">
    <a className="skip-link" href="#results">Skip to results</a>
    <nav aria-label="Main navigation"><Link href="/" prefetch={false}>Account</Link><a href="/listings">Seller workspace</a></nav>
    <header><p className="eyebrow">Starter Marketplace · Private preview</p><h1>Find your next business</h1>
      <p>Explore operating businesses with indicative asking prices of ₹5 lakh–₹50 lakh.</p>
      <p>Teasers are reviewed for publication. Financial information is seller-reported and unverified. Coarse details do not guarantee anonymity.</p></header>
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
      <div className="filter-field"><label htmlFor="sort">Sort by public reference</label><select id="sort" name="sort" defaultValue={query?.sort ?? "id-asc"}>
        <option value="id-asc">Reference A–Z</option><option value="id-desc">Reference Z–A</option>
      </select></div>
      <div className="filter-actions"><button type="submit">Apply filters</button><a href="/discovery">Clear filters</a></div>
    </form>
    <section id="results" aria-labelledby="results-title" tabIndex={-1}>
      <h2 id="results-title">Published opportunities</h2>
      <p>Filters use only visible teaser fields. Details withheld during review do not match a filter.</p>
      {!query ? <p role="alert">Invalid filters. <a href="/discovery">Reset filters</a>.</p>
        : !result ? <p role="alert">Discovery is temporarily unavailable. <a href={discoveryUrl(query)}>Try again</a>.</p>
        : result.items.length === 0 ? <p role="status">No published teasers match these filters. Try a broader selection.</p>
        : <ul className="teaser-grid">{result.items.map(item => <li key={item.id}><article aria-labelledby={`title-${item.id}`}>
          <p className="eyebrow">{item.fictional ? "Fictional demo · " : ""}Published teaser</p>
          <h3 id={`title-${item.id}`}>{item.category ? label(item.category) : "Business"} opportunity</h3>
          <p>{item.region ? `${label(item.region)} India` : "Region withheld"}</p>
          <dl><dt>Indicative asking price</dt><dd>{item.askingPriceBand}</dd>
            <dt>Seller-reported annual revenue</dt><dd>{item.revenueBand ?? "Withheld"}</dd></dl>
          <p className="teaser-summary">{item.summary}</p><p className="reference">Public reference: {item.id}</p>
        </article></li>)}</ul>}
      {query && result && <nav aria-label="Discovery pages">
        {query.cursor && <a href={discoveryUrl(query)}>Back to first page</a>}
        {result.nextCursor && <a href={discoveryUrl(query, result.nextCursor)}>Next page</a>}
      </nav>}
    </section>
  </main>;
}
