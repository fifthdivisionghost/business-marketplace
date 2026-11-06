import Link from "next/link";
import { ListingWorkspace } from "./workspace.tsx";

export const dynamic = "force-dynamic";

export default function ListingsPage() {
  return (
    <main>
      <Link href="/">Account and sign-in</Link>
      <h1>Listing workspace</h1>
      <p>Starter businesses have indicative asking prices from ₹5 lakh to ₹50 lakh. Revenue is seller-reported and has not been independently verified.</p>
      <ListingWorkspace />
    </main>
  );
}
