"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { categories, regions, revenuePeriods, revenuePeriodLabels } from "../../listing-options.ts";

type Item = {
  id: string;
  revision: number;
  mutationVersion: number;
  status: string;
  saleStatus: string;
  category: string | null;
  fictional: boolean;
};

type Listing = Item & {
  region: string | null;
  detail?: Record<string, string | number>;
  reviews?: { revision: number; reason: string }[];
  askingPriceBand?: string;
  revenueBand?: string | null;
  candidateRevenuePeriod?: keyof typeof revenuePeriodLabels;
};

type Mode = "seller" | "review";
const privateTextFields = [
  ["businessName", "Business name", 100, true],
  ["exactLocation", "Exact location", 300],
  ["contact", "Business contact", 100],
  ["operations", "Operations summary", 300, true],
  ["ownerInvolvement", "Owner involvement", 300],
  ["saleStructure", "Proposed sale structure", 300],
  ["obligations", "Reported obligations", 300],
  ["saleReason", "Reason for sale", 300],
  ["evidence", "Description of supporting evidence", 300],
  ["suppliers", "Suppliers", 300],
  ["customers", "Customers", 300],
  ["ownerIdentity", "Owner identity", 100],
  ["liabilities", "Liabilities", 300],
  ["contracts", "Contracts", 300],
] as const;

async function request<T>(action: string, id?: string, payload?: object): Promise<T> {
  const url = `/api/listings/${action}${id ? `?id=${encodeURIComponent(id)}` : ""}`;
  const response = await fetch(url, {
    cache: "no-store",
    ...(payload && { method: "POST", body: JSON.stringify(payload),
      headers: { "content-type": "application/json", "x-marketplace-csrf": "1" } }),
  });
  if (!response.ok) throw new Error(response.status === 409
    ? "This action is unavailable for the current revision. Reload the workspace."
    : response.status === 401 ? "Sign in using Account and sign-in to open this workspace."
    : response.status === 403 ? "This workspace requires the appropriate seller or administrator access."
    : "The workspace is temporarily unavailable. Please try again.");
  return response.json() as Promise<T>;
}

function DraftForm({ listing, save }: { listing?: Listing; save: (data: object) => void }) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    save({ ...Object.fromEntries(form), askingPrice: Number(form.get("askingPrice")), revenue: Number(form.get("revenue")) });
  }
  return (
    <form method="post" autoComplete="off" onSubmit={submit}>
      <h2>{listing ? "Edit draft details" : "Create a draft"}</h2>
      <p>Only the category, broad region and financial bands are candidates for the public teaser. Editing a published listing withdraws its teaser until a new review and publication.</p>
      <p><label>Category <select name="category" defaultValue={listing?.category ?? "OTHER"}>
        {categories.map((category) => <option key={category}>{category}</option>)}
      </select></label></p>
      <p><label>Broad region <select name="region" defaultValue={listing?.region ?? "NORTH"}>
        {regions.map((region) => <option key={region}>{region}</option>)}
      </select></label></p>
      <fieldset>
        <legend>Confidential business details</legend>
        <p><label>Indicative asking price (₹) <input name="askingPrice" type="number" min={500_000} max={5_000_000} required defaultValue={listing?.detail?.askingPrice} /></label></p>
        <p><label>Seller-reported revenue (₹) <input name="revenue" type="number" min={0} max={2_147_483_647} required defaultValue={listing?.detail?.revenue} /></label></p>
        <p><label>Revenue reporting period <select name="revenuePeriod" required defaultValue={
          listing?.detail?.revenuePeriod === "LEGACY_UNCLASSIFIED" ? "" : listing?.detail?.revenuePeriod ?? ""
        }>
          <option value="" disabled>Select the period</option>
          {revenuePeriods.map((period) => <option key={period} value={period}>{revenuePeriodLabels[period]}</option>)}
        </select></label></p>
        {listing?.detail?.legacyRevenuePeriod && <p>Previous period description (private): {listing.detail.legacyRevenuePeriod}</p>}
        <p>Only a reported full-year amount is eligible for a public revenue band. Shorter periods are excluded from the public teaser.</p>
        {privateTextFields.map(([name, label, maxLength, required]) => (
          <p key={name}><label htmlFor={name}>{label}</label>{" "}
            <textarea id={name} name={name} maxLength={maxLength} required={required} defaultValue={listing?.detail?.[name]} />
          </p>
        ))}
      </fieldset>
      <button type="submit">{listing?.status === "PUBLISHED" ? "Withdraw teaser and save new draft" : listing ? "Save new revision" : "Create draft"}</button>
    </form>
  );
}

function ReviewForm({ act }: { act: (action: string, extra?: object) => void }) {
  function approve(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    act("approve", {
      checklist: { identifiers: form.has("identifiers"), combination: form.has("combination"), financialBands: form.has("financialBands") },
      suppressCategory: form.has("suppressCategory"), suppressRegion: form.has("suppressRegion"),
      suppressRevenue: form.has("suppressRevenue"), residualRisk: form.get("residualRisk"),
    });
  }
  return <>
    <form method="post" onSubmit={approve}>
      <fieldset>
        <legend>Confidentiality checklist</legend>
        <p>Consider what someone could infer by combining these fields with local knowledge and public sources. Suppress fields or reject a candidate that still poses an unacceptable risk. Anonymity cannot be guaranteed.</p>
        <p><label><input name="identifiers" type="checkbox" required /> Reviewed for identifying information</label></p>
        <p><label><input name="combination" type="checkbox" required /> Reviewed the remaining combination for re-identification risk</label></p>
        <p><label><input name="financialBands" type="checkbox" required /> Confirmed financial values are banded</label></p>
        <p><label><input name="suppressCategory" type="checkbox" /> Suppress category</label></p>
        <p><label><input name="suppressRegion" type="checkbox" /> Suppress region</label></p>
        <p><label><input name="suppressRevenue" type="checkbox" /> Suppress revenue band</label></p>
        <p><label>Residual risk and rationale <textarea name="residualRisk" required maxLength={300} /></label></p>
        <button type="submit">Approve this revision</button>
      </fieldset>
    </form>
    <form method="post" onSubmit={(event) => {
      event.preventDefault();
      act("reject", { reason: new FormData(event.currentTarget).get("reason") });
    }}>
      <label>Reason for rejection (shared privately with seller) <textarea name="reason" required maxLength={300} /></label>
      <button type="submit">Reject this revision</button>
    </form>
  </>;
}

export function ListingWorkspace() {
  const [ready, setReady] = useState(false);
  const [mode, setMode] = useState<Mode>();
  const [items, setItems] = useState<Item[]>([]);
  const [listing, setListing] = useState<Listing>();
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => setReady(true), []);

  async function run(operation: () => Promise<void>) {
    setBusy(true);
    setMessage("");
    try {
      await operation();
    } catch (error) {
      setListing(undefined);
      setItems([]);
      setCreating(false);
      setMessage(error instanceof Error ? error.message : "Request unavailable.");
    } finally {
      setBusy(false);
    }
  }

  async function loadItems(target: Mode) {
    setItems((await request<{ listings: Item[] }>(target === "seller" ? "mine" : "queue")).listings);
  }

  function loadMode(target: Mode) {
    setMode(undefined);
    setListing(undefined);
    setItems([]);
    setCreating(false);
    void run(async () => {
      await loadItems(target);
      setMode(target);
    });
  }

  function change(action: string, extra: object = {}) {
    if (!mode) return;
    const payload = listing ? { ...extra, id: listing.id, revision: listing.revision, mutationVersion: listing.mutationVersion } : extra;
    void run(async () => {
      const result = await request<Item>(action, undefined, payload);
      setListing(undefined);
      setCreating(false);
      await loadItems(mode);
      setMessage(`Listing saved. Status ${result.status.toLowerCase()}.`);
    });
  }

  const canEdit = listing && ["DRAFT", "REJECTED", "APPROVED", "PUBLISHED"].includes(listing.status);
  return (
    <fieldset disabled={!ready || busy}>
      <legend>Choose a workspace</legend>
      <button onClick={() => loadMode("seller")}>Seller listings</button>
      <button onClick={() => loadMode("review")}>Administrator review</button>
      <p role="status">{busy ? "Working…" : message}</p>
      {mode && <>
        {mode === "seller" && <button onClick={() => { setListing(undefined); setCreating(true); }}>New listing</button>}
        {items.length === 0 && <p>No listings in this workspace.</p>}
        <ul>{items.map((item) => <li key={item.id}><button onClick={() => {
          setListing(undefined);
          setCreating(false);
          void run(async () => setListing(await request<Listing>(mode === "seller" ? "owner" : "review", item.id)));
        }}>{item.fictional ? "Fictional demo · " : ""}{item.category} · {item.status} · {item.saleStatus} · {item.id.slice(0, 8)}</button></li>)}</ul>
      </>}
      {creating && <DraftForm save={(data) => change("create", data)} />}
      {listing && <section>
        <h2>{listing.fictional ? "Fictional demo listing" : "Listing"} · {listing.status}</h2>
        <p>Revision {listing.revision} · {listing.saleStatus}</p>
        {mode === "seller" && <>
          {listing.reviews?.map((review) => <p key={review.revision}>Revision {review.revision} rejection reason: {review.reason}</p>)}
          {canEdit
            ? <DraftForm key={listing.id} listing={listing} save={(data) => change("edit", data)} />
            : listing.detail && <section>
              <h3>Confidential business details</h3>
              <p>{listing.category} · {listing.region}</p>
              <dl>
                <dt>Indicative asking price (₹)</dt><dd>{listing.detail.askingPrice}</dd>
                <dt>Seller-reported revenue (₹)</dt><dd>{listing.detail.revenue}</dd>
                <dt>Revenue reporting period</dt><dd>{revenuePeriodLabels[listing.detail.revenuePeriod as keyof typeof revenuePeriodLabels]}</dd>
                {privateTextFields.map(([key, label]) => <div key={key}><dt>{label}</dt><dd>{listing.detail?.[key] || "—"}</dd></div>)}
              </dl>
            </section>}
          {listing.status === "DRAFT" && <button onClick={() => change("submit")}>Submit for review</button>}
          {listing.status !== "ARCHIVED" && <button onClick={() => change("archive")}>Archive listing</button>}
          {listing.status === "PUBLISHED" && <button onClick={() => change("sold")}>Mark sold and archive</button>}
        </>}
        {mode === "review" && <>
          <p>{listing.category ?? "Category suppressed"} · {listing.region ?? "Region suppressed"} · Indicative price {listing.askingPriceBand} · Seller-reported revenue {listing.revenueBand ?? "suppressed"}
            {listing.candidateRevenuePeriod && ` · Reported period: ${revenuePeriodLabels[listing.candidateRevenuePeriod]}`}</p>
          {listing.status === "SUBMITTED" && <>
            {listing.candidateRevenuePeriod !== "ANNUAL" && <p>This reporting period is excluded from the public teaser.</p>}
            <ReviewForm act={change} />
          </>}
          {listing.status === "APPROVED" && <button onClick={() => change("publish")}>Publish approved teaser</button>}
          <button onClick={() => change("suspend")}>Suspend listing</button>
        </>}
      </section>}
    </fieldset>
  );
}
