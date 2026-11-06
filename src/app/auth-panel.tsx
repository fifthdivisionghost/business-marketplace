"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { authRequest } from "./client-auth.ts";

type Session = { id: string; roles: string[]; adminVerified: boolean };
type Setup = { totpURI: string; backupCodes: string[] };

async function loadSession(): Promise<Session | null> {
  const response = await authRequest("session");
  if (response.status === 401) return null;
  if (!response.ok) throw new Error("Session check failed.");
  return response.json();
}

export function AuthPanel() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState("");
  const [setup, setSetup] = useState<Setup | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    void loadSession().then((value) => {
      if (active) {
        setSession(value);
        setReady(true);
      }
    }).catch(() => {
      if (active) setStatus("The sign-in service is unavailable.");
    });
    return () => { active = false; };
  }, []);

  async function send(action: string, payload: object = {}) {
    setBusy(true);
    try {
      const response = await authRequest(action, payload);
      if (!response.ok) {
        const result = await response.json() as { error: string };
        setStatus(result.error);
        return;
      }
      if (action === "request-link") {
        setStatus("Check your mailbox for the confirmation link.");
        return;
      }
      if (action === "mfa-enroll") setSetup(await response.json() as Setup);
      if (action.startsWith("sign-out")) setSetup(null);
      setSession(await loadSession());
      setStatus("Done.");
    } catch {
      setStatus("The request could not be completed.");
    } finally {
      setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>, action: string, field: string) {
    event.preventDefault();
    const form = event.currentTarget;
    const value = new FormData(form).get(field);
    form.reset();
    if (typeof value === "string") void send(action, { [field]: value.trim() });
  }

  const admin = session?.roles.includes("ADMIN");
  return (
    <>
      {ready && !session && (
        <form onSubmit={(event) => submit(event, "request-link", "email")}>
          <label>Email <input name="email" type="email" autoComplete="email" required /></label>
          <button disabled={busy}>Send sign-in link</button>
        </form>
      )}
      {session && (
        <>
          <p>Roles: {session.roles.join(", ")}</p>
          {!session.roles.includes("SELLER") && <button disabled={busy} onClick={() => void send("enable-seller")}>Enable seller role</button>}
          <button disabled={busy} onClick={() => void send("sign-out")}>Sign out</button>
          <button disabled={busy} onClick={() => void send("sign-out-all")}>Sign out everywhere</button>
        </>
      )}
      {admin && (
        <section>
          <h2>Administrator authentication</h2>
          <p>{session?.adminVerified ? "MFA verified for this session." : "MFA is required for administrator operations."}</p>
          {!session?.adminVerified && (
            <>
              <form onSubmit={(event) => submit(event, "mfa-enroll", "ticket")}>
                <label>Operator enrollment ticket <input name="ticket" type="password" autoComplete="off" required /></label>
                <button disabled={busy}>Start initial enrollment</button>
              </form>
              <form onSubmit={(event) => submit(event, "mfa-verify", "code")}>
                <label>Authenticator code <input name="code" inputMode="numeric" autoComplete="one-time-code" required /></label>
                <button disabled={busy}>Verify authenticator</button>
              </form>
              <form onSubmit={(event) => submit(event, "mfa-recover", "code")}>
                <label>Recovery code <input name="code" type="password" autoComplete="off" required /></label>
                <button disabled={busy}>Recover this session</button>
              </form>
            </>
          )}
          {setup && (
            <div>
              <p>Enter this setup key in your authenticator, then verify a code.</p>
              <code>{new URL(setup.totpURI).searchParams.get("secret")}</code>
              <p>Store these single-use recovery codes securely.</p>
              <ul>{setup.backupCodes.map((code) => <li key={code}><code>{code}</code></li>)}</ul>
              <button onClick={() => setSetup(null)}>Hide enrollment details</button>
            </div>
          )}
          {session?.adminVerified && (
            <form onSubmit={(event) => {
              const button = (event.nativeEvent as SubmitEvent).submitter;
              const action = button?.getAttribute("value");
              if (action) submit(event, action, "userId");
            }}>
              <label>Target user ID <input name="userId" required /></label>
              <button value="admin-revoke" disabled={busy}>Revoke sessions</button>
              <button value="admin-suspend" disabled={busy}>Suspend account</button>
              <button value="admin-remove-seller" disabled={busy}>Remove seller role</button>
            </form>
          )}
        </section>
      )}
      <p role="status">{status}</p>
    </>
  );
}
