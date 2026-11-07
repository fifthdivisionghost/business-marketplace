import Link from "next/link";
import { AuthPanel } from "./auth-panel.tsx";

export default function Home() {
  return (
    <main>
      <h1>Business Marketplace</h1>
      <p>Private marketplace preview · Starter businesses</p>
      <p><a href="/discovery">Private buyer marketplace</a></p>
      <section className="account-panel" aria-labelledby="account-title"><h2 id="account-title">Account and sign-in</h2>
        <p>Listings are available only to separately approved, qualified buyers. Sign in to manage your application, account or seller listings.</p>
        <AuthPanel />
      </section>
      <p><Link href="/listings">Open the listing workspace</Link></p>
    </main>
  );
}
