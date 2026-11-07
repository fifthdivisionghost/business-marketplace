import { DisclosurePanel } from "./disclosure.tsx";
import { CompetitorControls } from "./competitors.tsx";
import Link from "next/link";
import { ListingWorkspace } from "./workspace.tsx";

export const dynamic = "force-dynamic";

export default function ListingsPage() {
  return (
    <main>
      <nav aria-label="Main navigation"><Link href="/" prefetch={false}>Account and sign-in</Link>
        <a href="/discovery">Private buyer marketplace</a></nav>
      <h1>Listing workspace</h1>
      <p>Starter businesses have indicative asking prices from ₹5 lakh to ₹50 lakh. Revenue is seller-reported and has not been independently verified.</p>
      <ListingWorkspace />
      <DisclosurePanel />
      <CompetitorControls />
    </main>
  );
}
