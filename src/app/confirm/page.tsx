"use client";

import Link from "next/link";
import { useState } from "react";
import { authRequest } from "../client-auth.ts";

export default function Confirm() {
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [signedIn, setSignedIn] = useState(false);

  async function confirm() {
    const token = new URLSearchParams(location.hash.slice(1)).get("token");
    if (!token) {
      setStatus("This sign-in link is missing or has already been used.");
      return;
    }
    setBusy(true);
    try {
      const response = await authRequest("verify-link", { token });
      if (response.ok) {
        history.replaceState(null, "", location.pathname);
        setSignedIn(true);
        setStatus("Signed in");
      } else {
        setStatus("Sign-in failed. Request a new link.");
      }
    } catch {
      setStatus("The sign-in service is unavailable.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main>
      <h1>Confirm your sign-in</h1>
      <p>Use this link only if you requested it.</p>
      {!signedIn && <button type="button" onClick={confirm} disabled={busy}>Confirm sign-in</button>}
      <p role="status">{status}</p>
      <Link href="/">Return to the marketplace</Link>
    </main>
  );
}
