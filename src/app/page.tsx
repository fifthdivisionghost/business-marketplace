import Link from "next/link";
import { AuthPanel } from "./auth-panel.tsx";

export default function Home() {
  return (
    <main>
      <h1>Business Marketplace</h1>
      <p>Private authentication preview</p>
      <AuthPanel />
      <p><Link href="/listings">Open the listing workspace</Link></p>
    </main>
  );
}
