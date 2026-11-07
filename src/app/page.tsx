import Link from "next/link";
import { AuthPanel } from "./auth-panel.tsx";

export default function Home() {
  return (
    <main>
      <h1>Business Marketplace</h1>
      <p>Private marketplace preview · Starter businesses</p>
      <p><Link href="/discovery">Browse published businesses</Link></p>
      <section className="account-panel" aria-labelledby="account-title"><h2 id="account-title">Account and sign-in</h2>
        <p>Browse public teasers without signing in. Sign in to manage your account or seller listings.</p>
        <AuthPanel />
      </section>
      <p><Link href="/listings">Open the listing workspace</Link></p>
    </main>
  );
}
