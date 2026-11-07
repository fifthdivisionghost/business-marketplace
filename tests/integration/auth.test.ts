import { createHash, randomBytes, randomUUID } from "node:crypto";
import { execFileSync, spawn } from "node:child_process";
import { get as rawGet } from "node:http";
import { setTimeout as delay } from "node:timers/promises";
import { base32 } from "@better-auth/utils/base32";
import { createOTP } from "@better-auth/utils/otp";
import { chromium } from "@playwright/test";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../src/generated/prisma/client.ts";

const origin = "http://127.0.0.1:3217";
const mail = process.env.M1_MAILPIT_URL ?? "http://127.0.0.1:18025";
const production = process.env.M1_TEST_PRODUCTION === "1";
const operatorUrl = process.env.OPERATOR_DATABASE_URL;
const appUrl = process.env.DATABASE_URL;
if (!operatorUrl || !appUrl || [operatorUrl, appUrl].some((value) => {
  const url = new URL(value);
  return url.hostname !== "127.0.0.1" || url.pathname !== "/marketplace_m1_test";
})) {
  throw new Error("Use the disposable loopback marketplace_m1_test database for integration tests.");
}
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: operatorUrl }) });
const appDb = new PrismaClient({ adapter: new PrismaPg({ connectionString: appUrl }) });
const log: string[] = [];
const secrets: string[] = [];
let server: ReturnType<typeof spawn>;
const validHeaders = {
  origin,
  "sec-fetch-site": "same-origin",
  "content-type": "application/json",
  "x-marketplace-csrf": "1",
};

type Account = { email: string; id: string; cookie: string };
type MailSummary = { messages?: { ID: string; To: { Address: string }[] }[] };
type MailMessage = { Text: string };

async function waitFor<T>(fn: () => Promise<T | undefined>, label: string): Promise<T> {
  for (let i = 0; i < 100; i++) {
    if (server?.exitCode != null) break;
    const value = await fn();
    if (value !== undefined) return value;
    await delay(150);
  }
  throw new Error(`Timed out waiting for ${label}`);
}

function get(action: string, cookie?: string) {
  return fetch(`${origin}/api/auth/${action}`, { headers: cookie ? { cookie } : undefined, redirect: "manual" });
}

function post(action: string, body: object, cookie?: string, extra: Record<string, string> = {}) {
  return fetch(`${origin}/api/auth/${action}`, {
    method: "POST",
    headers: { ...validHeaders, ...(cookie ? { cookie } : {}), ...extra },
    body: JSON.stringify(body),
    redirect: "manual",
  });
}

function sessionCookie(response: Response) {
  const cookie = response.headers.getSetCookie().find((item) => /^(?:__Secure-)?better-auth\.session_token=[^;]/.test(item));
  if (!cookie) throw new Error(`No session cookie on HTTP ${response.status}`);
  const pair = cookie.split(";")[0];
  secrets.push(pair.slice(pair.indexOf("=") + 1));
  return pair;
}

const address = () => `fictional-${randomUUID()}@example.test`;

async function requestLink(email: string, browser?: (email: string) => Promise<number>) {
  const prior = await fetch(`${mail}/api/v1/messages`).then((r) => r.json() as Promise<MailSummary>);
  const seen = new Set(prior.messages?.map((message) => message.ID));
  const response = browser ? null : await post("request-link", { email });
  expect(browser ? await browser(email) : response?.status).toBe(200);
  const intent = response?.headers.getSetCookie().find((value) => value.includes("marketplace.intent="))?.split(";")[0];
  if (intent) secrets.push(intent.slice(intent.indexOf("=") + 1));
  const message = await waitFor(async () => {
    const result = await fetch(`${mail}/api/v1/messages`).then((r) => r.json() as Promise<MailSummary>);
    return result.messages?.find((item) => !seen.has(item.ID) && item.To.some((to) => to.Address === email));
  }, "real SMTP mail in Mailpit");
  const raw = await fetch(`${mail}/api/v1/message/${message.ID}`).then((r) => r.json() as Promise<MailMessage>);
  const match = raw.Text.match(/https?:\/\/[^\s]+#token=[A-Za-z0-9_-]+/);
  if (!match) throw new Error("Mailpit message is missing the confirmation link");
  const link = new URL(match[0]);
  const token = new URLSearchParams(link.hash.slice(1)).get("token");
  if (!token) throw new Error("Mailpit link is missing the fragment token");
  secrets.push(token);
  return { link, token, intent };
}

async function login(email = address()): Promise<Account> {
  const { token, intent } = await requestLink(email);
  const response = await post("verify-link", { token }, intent);
  expect(response.status).toBe(200);
  const cookie = sessionCookie(response);
  const user = await db.user.findUniqueOrThrow({ where: { email } });
  return { email, id: user.id, cookie };
}

async function grantAdmin(account: Account) {
  await db.userRole.create({ data: { userId: account.id, role: "ADMIN" } });
}

beforeAll(async () => {
  await db.$queryRaw`SELECT 1`;
  const readiness = await fetch(`${mail}/api/v1/messages`);
  expect(readiness.status).toBe(200);
  const serverEnv = { ...process.env };
  for (const key of ["OPERATOR_DATABASE_URL", "POSTGRES_PASSWORD", "POSTGRES_APP_PASSWORD", "ADMIN_ENROLLMENT_TOKEN"]) {
    delete serverEnv[key];
  }
  server = spawn(process.execPath, [
    "node_modules/next/dist/bin/next", production ? "start" : "dev",
    "--hostname", "127.0.0.1", "--port", "3217",
  ], {
    env: {
      ...serverEnv,
      BETTER_AUTH_URL: origin,
      BETTER_AUTH_SECRET: randomBytes(32).toString("hex"),
      APP_LOCAL_ADMIN: "true",
      NEXT_TELEMETRY_DISABLED: "1",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  server.stdout?.on("data", (chunk) => log.push(String(chunk)));
  server.stderr?.on("data", (chunk) => log.push(String(chunk)));
  await waitFor(async () => {
    const response = await fetch(origin).catch(() => undefined);
    return response?.ok ? true : undefined;
  }, "Next.js");
}, 30_000);

afterAll(async () => {
  server?.kill("SIGTERM");
  await db.$disconnect();
  await appDb.$disconnect();
});

describe("real HTTP / PostgreSQL / Mailpit", () => {
  test("active-db-session and session-cache-disabled", async () => {
    expect((await get("session")).status).toBe(401);
    const user = await login();
    const result = await get("session", user.cookie);
    expect(result.status).toBe(200);
    expect(result.headers.get("cache-control")).toContain("no-store");
    expect(result.headers.getSetCookie()).toEqual([]);
    expect(await db.session.count({ where: { userId: user.id } })).toBe(1);
    expect((await get("session", `${user.cookie}invalid`)).status).toBe(401);
    await db.session.updateMany({ where: { userId: user.id }, data: { expiresAt: new Date(0) } });
    expect((await get("session", user.cookie)).status).toBe(401);
    expect(await db.session.count({ where: { userId: user.id } })).toBe(1);
  });

  test("suspended-existing-session is denied across protected routes with the same cookie", async () => {
    const user = await login();
    expect((await get("session", user.cookie)).status).toBe(200);
    await db.user.update({ where: { id: user.id }, data: { suspendedAt: new Date() } });
    // Keep the DB session to prove current suspension is checked independently.
    expect(await db.session.count({ where: { userId: user.id } })).toBe(1);
    for (const action of ["session", "seller", "admin"]) {
      expect((await get(action, user.cookie)).status, action).toBe(401);
    }
    for (const [action, input] of [
      ["enable-seller", {}], ["sign-out", {}], ["sign-out-all", {}],
      ["mfa-enroll", { ticket: "a".repeat(64) }], ["mfa-verify", { code: "123456" }],
      ["mfa-recover", { code: "invalid-code" }], ["admin-suspend", { userId: user.id }],
      ["admin-revoke", { userId: user.id }], ["admin-remove-seller", { userId: user.id }],
    ] as const) {
      expect((await post(action, input, user.cookie)).status, action).toBe(401);
    }
  });

  test("revoked-existing-session is denied on its next request", async () => {
    const user = await login();
    expect((await get("session", user.cookie)).status).toBe(200);
    await db.session.deleteMany({ where: { userId: user.id } });
    expect((await get("session", user.cookie)).status).toBe(401);
  });

  test("removed-role takes effect immediately and buyer-seller-roles coexist", async () => {
    const user = await login();
    expect((await get("seller", user.cookie)).status).toBe(403);
    expect((await post("enable-seller", {}, user.cookie)).status).toBe(200);
    expect((await get("seller", user.cookie)).status).toBe(200);
    expect((await get("session", user.cookie)).status).toBe(200);
    expect((await get("session", user.cookie).then((r) => r.json())).roles).toEqual(["BUYER", "SELLER"]);
    await db.userRole.delete({ where: { userId_role: { userId: user.id, role: "SELLER" } } });
    expect((await get("seller", user.cookie)).status).toBe(403);
  });

  test("removed buyer privileges do not return on a fresh magic-link login", async () => {
    const user = await login();
    await db.userRole.delete({ where: { userId_role: { userId: user.id, role: "BUYER" } } });
    expect((await get("session", user.cookie).then((r) => r.json())).roles).toEqual([]);
    expect((await post("enable-seller", {}, user.cookie)).status).toBe(403);
    const fresh = await login(user.email);
    expect((await get("session", fresh.cookie).then((r) => r.json())).roles).toEqual([]);
  });

  test("no-self-promotion, bootstrap-no-http and validate-writes", async () => {
    const email = address();
    expect((await post("request-link", { email, role: "ADMIN" })).status).toBe(400);
    expect((await post("request-link", { email: "bad" })).status).toBe(400);
    const user = await login(email);
    expect((await post("enable-seller", { role: "ADMIN" }, user.cookie)).status).toBe(400);
    expect((await get("admin", user.cookie)).status).toBe(403);
    expect((await post("bootstrap", { email }, user.cookie)).status).toBe(404);
    expect((await post("marketplace/rotate-mfa-session", {}, user.cookie)).status).toBe(404);
    expect((await post("sign-in/social", { provider: "google" }, user.cookie)).status).toBe(404);
    expect((await post("sign-in/email", { email }, user.cookie)).status).toBe(404);
    expect((await post("two-factor/disable", {}, user.cookie)).status).toBe(404);
    const directGrant = appDb.$executeRaw`INSERT INTO "UserRole" ("userId", "role") VALUES (${user.id}, 'ADMIN')`;
    await expect(directGrant).rejects.toThrow();
    expect(await db.userRole.count({ where: { userId: user.id, role: "ADMIN" } })).toBe(0);
  });

  test("per-method-admin-mfa denies every admin operation to first-factor-only sessions", async () => {
    const admin = await login();
    await grantAdmin(admin);
    expect((await get("admin", admin.cookie)).status).toBe(403);
    for (const action of ["admin-suspend", "admin-revoke", "admin-remove-seller"]) {
      expect((await post(action, { userId: admin.id }, admin.cookie)).status, action).toBe(403);
    }
    expect((await post("mfa-enroll", { ticket: "a".repeat(64) }, admin.cookie)).status).toBe(403);
  });

  test("raw bootstrap is unreachable and unknown backup codes never authorize", async () => {
    const user = await login();
    await grantAdmin(user);
    expect.soft((await post("bootstrap", { email: user.email }, user.cookie)).status).toBe(404);
    expect.soft((await post("mfa-recover", { code: "arbitrary-code" }, user.cookie)).status).toBe(403);
  });

  test("csrf-and-origin guards every mutation and GET cannot consume a magic link", async () => {
    const user = await login();
    const actions = ["enable-seller", "request-link", "verify-link", "sign-out", "sign-out-all",
      "mfa-enroll", "mfa-verify", "mfa-recover", "admin-suspend", "admin-revoke", "admin-remove-seller"];
    for (const action of actions) {
      const invalidHeaders: Record<string, string>[] = [
        { origin: "https://attacker.example" }, { "sec-fetch-site": "cross-site" },
        { "x-marketplace-csrf": "" }, { origin: "" },
      ];
      for (const header of invalidHeaders) {
        expect((await post(action, {}, user.cookie, header)).status, `${action} ${Object.keys(header)}`).toBe(403);
      }
      expect((await get(action, user.cookie)).status, action).toBe(405);
    }
    const email = address();
    const { link, token, intent } = await requestLink(email);
    expect((await fetch(link)).status).toBe(200);
    expect(await db.user.findUnique({ where: { email } })).toBeNull();
    expect((await get(`verify-link?token=${token}`)).status).toBe(405);
    expect((await post("verify-link", { token }, intent)).status).toBe(200);
    expect((await post("verify-link", { token }, intent)).status).toBe(401);
  });

  test("signout-all and single signout revoke persisted sessions", async () => {
    const first = await login();
    const second = await login(first.email);
    expect((await post("sign-out", {}, first.cookie)).status).toBe(200);
    expect((await get("session", first.cookie)).status).toBe(401);
    expect((await get("session", second.cookie)).status).toBe(200);
    const third = await login(first.email);
    expect((await post("sign-out-all", {}, second.cookie)).status).toBe(200);
    expect((await get("session", second.cookie)).status).toBe(401);
    expect((await get("session", third.cookie)).status).toBe(401);
    expect(await db.session.count({ where: { userId: first.id } })).toBe(0);
  });

  test("global sign-out invalidates pre-issued sign-in intents", async () => {
    const user = await login();
    const pending = await requestLink(user.email);
    expect((await post("sign-out-all", {}, user.cookie)).status).toBe(200);
    expect((await post("verify-link", { token: pending.token }, pending.intent)).status).toBe(401);
    expect(await db.session.count({ where: { userId: user.id } })).toBe(0);

    const again = await login(user.email);
    const competing = await requestLink(user.email);
    const [out, redemption] = await Promise.all([
      post("sign-out-all", {}, again.cookie),
      post("verify-link", { token: competing.token }, competing.intent),
    ]);
    expect(out.status).toBe(200);
    expect([200, 401]).toContain(redemption.status);
    if (redemption.ok) expect((await get("session", sessionCookie(redemption))).status).toBe(401);
    expect((await post("verify-link", { token: competing.token }, competing.intent)).status).toBe(401);
    expect(await db.session.count({ where: { userId: user.id } })).toBe(0);
  });

  test("foreign browser cannot redeem a link or switch its existing account", async () => {
    const browser = await chromium.launch();
    try {
      const a = await browser.newContext();
      const b = await browser.newContext();
      const request = (context: typeof a) => (email: string) => context.request.post(`${origin}/api/auth/request-link`, {
        headers: validHeaders, data: { email },
      }).then((r) => r.status());
      const victimEmail = address();
      const ownLink = await requestLink(victimEmail, request(b));
      expect((await b.request.post(`${origin}/api/auth/verify-link`, {
        headers: validHeaders, data: { token: ownLink.token },
      })).status()).toBe(200);
      const victim = await db.user.findUniqueOrThrow({ where: { email: victimEmail } });
      const intended = await requestLink(address(), request(a));
      const redeem = (context: typeof a) => context.request.post(`${origin}/api/auth/verify-link`, {
        headers: validHeaders, data: { token: intended.token },
      });
      expect((await redeem(b)).status()).toBe(401);
      expect((await b.request.get(`${origin}/api/auth/session`).then((r) => r.json())).id).toBe(victim.id);
      const unrelated = await requestLink(address(), request(b));
      const switchAttempt = await b.request.post(`${origin}/api/auth/verify-link`, {
        headers: validHeaders, data: { token: unrelated.token },
      });
      expect(switchAttempt.status()).toBe(409);
      expect((await b.request.get(`${origin}/api/auth/session`).then((r) => r.json())).id).toBe(victim.id);
      const concurrent = await Promise.all([redeem(a), redeem(a)]);
      expect(concurrent.map((r) => r.status()).sort()).toEqual([200, 401]);
      expect((await redeem(a)).status()).toBe(401);
    } finally {
      await browser.close();
    }
  }, 20_000);

  test("supported-login, cookie-and-csp in a real browser", async () => {
    const email = address();
    const browser = await chromium.launch();
    try {
      const page = await browser.newPage();
      const { link } = await requestLink(email, (value) => page.request.post(`${origin}/api/auth/request-link`, {
        headers: validHeaders, data: { email: value },
      }).then((r) => r.status()));
      expect(link.pathname).toBe("/confirm");
      expect(link.search).toBe("");
      const binding = (await page.context().cookies()).find((cookie) => cookie.name.endsWith("marketplace.intent"));
      expect(binding?.httpOnly).toBe(true);
      expect(binding?.sameSite).toBe("Lax");
      if (production) {
        expect(binding?.name).toBe("__Host-marketplace.intent");
        expect(binding?.secure).toBe(true);
      }
      const initial = await page.goto(link.toString());
      const csp = initial?.headers()["content-security-policy"];
      expect(csp).toMatch(/script-src 'self' 'nonce-[^']+'/);
      if (production) expect(csp).not.toContain("'unsafe-eval'");
      expect(initial?.headers()["x-content-type-options"]).toBe("nosniff");
      expect(initial?.headers()["referrer-policy"]).toBe("no-referrer");
      await page.getByRole("button", { name: "Confirm sign-in" }).click();
      await page.getByText("Signed in", { exact: true }).waitFor();
      const cookies = await page.context().cookies();
      const session = cookies.find((cookie) => cookie.name.endsWith("better-auth.session_token"));
      expect(session?.httpOnly).toBe(true);
      expect(session?.sameSite).toBe("Lax");
      if (production) expect(session?.secure).toBe(true);
      expect(cookies.some((cookie) => cookie.name.includes("session_data"))).toBe(false);
    } finally {
      await browser.close();
    }
  }, 20_000);

  test("operator bootstrap, server-mfa-evidence, mfa-recovery and audited admin operations", async () => {
    // The disposable test database may retain users from a previous test run.
    await db.userRole.deleteMany({ where: { role: "ADMIN" } });
    await db.auditEvent.deleteMany({ where: { kind: "ADMIN_BOOTSTRAPPED" } });
    const admin = await login();
    const ticket = randomBytes(32).toString("hex");
    secrets.push(ticket);
    const bootstrapEnv = { ...process.env, APP_LOCAL_ADMIN: "true", BETTER_AUTH_URL: origin,
      ADMIN_ENROLLMENT_TOKEN: ticket };
    const cli = ["scripts/bootstrap-admin.ts", admin.email];
    expect(() => execFileSync(process.execPath, cli, {
      env: { ...bootstrapEnv, NODE_ENV: "production" }, stdio: "pipe",
    })).toThrow();
    const bootstrap = execFileSync(process.execPath, cli, {
      env: { ...bootstrapEnv, NODE_ENV: "development" }, encoding: "utf8",
    });
    expect(bootstrap).toContain("Admin bootstrap recorded");
    expect(bootstrap).not.toContain(ticket);
    expect((await get("admin", admin.cookie)).status).toBe(403);
    const enrollmentResponse = await post("mfa-enroll", { ticket }, admin.cookie);
    expect(enrollmentResponse.status).toBe(200);
    const enrollment = await enrollmentResponse.json() as { totpURI: string; backupCodes: string[] };
    secrets.push(enrollment.totpURI, ...enrollment.backupCodes);
    const second = await login(admin.email);
    expect((await post("mfa-enroll", { ticket }, second.cookie)).status).toBe(403);
    expect((await post("mfa-recover", { code: enrollment.backupCodes[0] }, second.cookie)).status).toBe(403);
    const secret = new URL(enrollment.totpURI).searchParams.get("secret");
    if (!secret) throw new Error("Missing enrollment secret");
    const otp = createOTP(base32.decode(secret));
    const counter = Math.floor(Date.now() / 30_000);
    const code = await otp.hotp(counter);
    const result = await post("mfa-verify", { code }, admin.cookie);
    expect(result.status).toBe(200);
    const verified = sessionCookie(result);
    expect((await get("admin", admin.cookie)).status).toBe(401);
    expect((await get("admin", second.cookie)).status).toBe(403);
    expect((await get("admin", verified)).status).toBe(200);
    const offHost = await new Promise<number | undefined>((resolve, reject) => {
      rawGet(`${origin}/api/auth/admin`, {
        headers: { cookie: verified, host: "marketplace.example.test" },
      }, (response) => {
        response.resume();
        resolve(response.statusCode);
      }).on("error", reject);
    });
    expect(offHost).toBe(403);
    expect((await post("mfa-enroll", { ticket }, second.cookie)).status).toBe(403);
    expect((await post("mfa-verify", { code }, second.cookie)).status).toBe(401);

    const alternate = await otp.hotp(counter + 1);
    expect(alternate).not.toBe(code);
    const totpClients = [second, await login(admin.email)];
    const attempts = await Promise.all(totpClients.map((account) =>
      post("mfa-verify", { code: alternate }, account.cookie)));
    expect(attempts.map((r) => r.status).sort()).toEqual([200, 401]);
    const winnerIndex = attempts.findIndex((r) => r.ok);
    const stepped = attempts[winnerIndex];
    const originalTotpCookie = totpClients[winnerIndex].cookie;
    expect(await Promise.all([get("admin", originalTotpCookie), get("session", originalTotpCookie)].map(async (r) => (await r).status))).toEqual([401, 401]);
    expect((await post("admin-revoke", { userId: admin.id }, originalTotpCookie)).status).toBe(401);
    const totpReplacement = sessionCookie(stepped);
    expect(totpReplacement).not.toBe(originalTotpCookie);
    expect((await get("admin", totpReplacement)).status).toBe(200);
    const replayClient = await login(admin.email);
    expect((await post("mfa-verify", { code }, replayClient.cookie)).status, "A remains used after B").toBe(401);

    const target = await login();
    await post("enable-seller", {}, target.cookie);
    expect((await post("admin-remove-seller", { userId: target.id }, verified)).status).toBe(200);
    expect((await get("seller", target.cookie)).status).toBe(403);
    expect((await post("enable-seller", {}, target.cookie)).status).toBe(403);
    const revokeLink = await requestLink(target.email);
    expect((await post("admin-revoke", { userId: target.id }, verified)).status).toBe(200);
    expect((await post("verify-link", { token: revokeLink.token }, revokeLink.intent)).status, "pre-revocation link").toBe(401);
    expect((await get("session", target.cookie)).status).toBe(401);
    const targetAgain = await login(target.email);
    const preSuspension = await requestLink(target.email);
    expect((await post("admin-suspend", { userId: target.id }, verified)).status).toBe(200);
    expect((await post("verify-link", { token: preSuspension.token }, preSuspension.intent)).status).toBe(401);
    expect((await get("session", targetAgain.cookie)).status).toBe(401);
    const suspendedLink = await requestLink(target.email);
    expect((await post("verify-link", { token: suspendedLink.token }, suspendedLink.intent)).status).toBe(401);
    expect(await db.session.count({ where: { userId: target.id } })).toBe(0);

    const recoveryClients = [await login(admin.email), await login(admin.email)];
    const recovery = await Promise.all(recoveryClients.map((account) =>
      post("mfa-recover", { code: enrollment.backupCodes[0] }, account.cookie)));
    const winner = recovery.findIndex((response) => response.status === 200);
    expect(winner).toBeGreaterThanOrEqual(0);
    expect(recovery.map((response) => response.status).sort()).toEqual([200, 401]);
    const original = recoveryClients[winner].cookie;
    expect((await get("admin", original)).status, "recovery invalidated original cookie").toBe(401);
    expect((await post("admin-revoke", { userId: admin.id }, original)).status).toBe(401);
    const recoveredCookie = sessionCookie(recovery[winner]);
    expect(recoveredCookie).not.toBe(original);
    expect((await get("admin", recoveredCookie)).status).toBe(200);
    expect((await get("admin", verified)).status).toBe(401);
    const fresh = await login(admin.email);
    expect((await post("mfa-recover", { code: enrollment.backupCodes[0] }, fresh.cookie)).status).toBe(401);
    for (let i = 0; i < 4; i++) {
      expect((await post("mfa-recover", { code: "bad-backup-code" }, fresh.cookie)).status).toBe(401);
    }
    const other = await login(admin.email);
    expect((await post("mfa-recover", { code: enrollment.backupCodes[1] }, other.cookie)).status).toBe(429);
    expect(await db.twoFactor.findUniqueOrThrow({ where: { userId: admin.id } }).then((factor) => factor.backupCodes))
      .not.toContain(enrollment.backupCodes[1]);
    await db.userRole.delete({ where: { userId_role: { userId: admin.id, role: "ADMIN" } } });
    expect((await get("admin", recoveredCookie)).status).toBe(403);
    await grantAdmin(admin);
    expect((await get("admin", recoveredCookie)).status, "removed role must invalidate old MFA proof").toBe(403);
    await db.userRole.delete({ where: { userId_role: { userId: admin.id, role: "ADMIN" } } });
    const audit = await db.auditEvent.findMany({ where: { OR: [{ actorId: admin.id }, { subjectId: admin.id, kind: { in: ["ADMIN_BOOTSTRAPPED", "ADMIN_REMOVED"] } }] } });
    const kinds = audit.map((event) => event.kind);
    expect(kinds).toEqual(expect.arrayContaining([
      "ADMIN_BOOTSTRAPPED", "ADMIN_REMOVED", "MFA_ENROLLED", "MFA_VERIFIED", "MFA_RECOVERED", "MFA_REJECTED",
      "USER_SUSPENDED", "SESSIONS_REVOKED", "SELLER_REMOVED",
    ]));
    expect(kinds.filter((kind) => kind === "MFA_RECOVERED")).toHaveLength(1);
    for (const sensitive of secrets) {
      expect(log.some((line) => line.includes(sensitive)) || JSON.stringify(audit).includes(sensitive)).toBe(false);
    }
  }, 30_000);
});

const listingPath = "/api/listings/";
const privateMarker = "fictional-private-customer-8219";
const listingDraft = {
  category: "SERVICES", region: "WEST", askingPrice: 1_234_567, revenue: 2_345_678,
  revenuePeriod: "ANNUAL", businessName: "Fictional Example Business",
  exactLocation: "Fictional Lane 123", contact: "owner@example.test",
  operations: "Owner manages a small fictional team", ownerInvolvement: "Full time",
  saleStructure: "Proposed asset sale", obligations: "Seller reports equipment lease",
  saleReason: "Private family reasons", evidence: "Seller reports invoices",
  suppliers: "Fictional supplier", customers: privateMarker, ownerIdentity: "Fictional owner",
  liabilities: "Seller reports a lease", contracts: "Fictional lease",
};

function listingGet(action: string, id?: string, cookie?: string) {
  return fetch(origin + listingPath + action + (id ? `?id=${id}` : ""), { headers: cookie ? { cookie } : undefined });
}

function listingPost(action: string, body: object, cookie?: string, extra: Record<string, string> = {}) {
  return fetch(origin + listingPath + action, {
    method: "POST", headers: { ...validHeaders, ...(cookie ? { cookie } : {}), ...extra },
    body: JSON.stringify(body),
  });
}

async function listingSeller() {
  const seller = await login();
  expect((await post("enable-seller", {}, seller.cookie)).status).toBe(200);
  return seller;
}

async function createListing(seller: Account) {
  const response = await listingPost("create", {
    ...listingDraft, status: "PUBLISHED", verified: true, sellerId: "forged",
  }, seller.cookie);
  expect(response.status).toBe(201);
  const listing = await response.json();
  expect(listing.status).toBe("DRAFT");
  expect(listing.verified).toBeUndefined();
  return listing.id as string;
}

async function proveListingAdmin(account: Account) {
  const ticket = randomBytes(32).toString("hex");
  await db.adminEnrollment.create({ data: {
    userId: account.id, digest: createHash("sha256").update(ticket).digest("hex"),
    expiresAt: new Date(Date.now() + 60_000),
  } });
  const response = await post("mfa-enroll", { ticket }, account.cookie);
  expect(response.status).toBe(200);
  const { totpURI } = await response.json() as { totpURI: string };
  const secret = new URL(totpURI).searchParams.get("secret");
  if (!secret) throw new Error("Missing enrollment secret");
  const code = await createOTP(base32.decode(secret)).hotp(Math.floor(Date.now() / 30_000));
  const factor = await post("mfa-verify", { code }, account.cookie);
  expect(factor.status).toBe(200);
  account.cookie = sessionCookie(factor);
}

describe("M2 listings over real HTTP and PostgreSQL", () => {
  test("seller-own-listing, starter-only, private-detail-model and current authorization", async () => {
    const seller = await listingSeller();
    const outsider = await listingSeller();
    const buyer = await login();
    expect((await listingPost("create", listingDraft)).status).toBe(401);
    expect((await listingPost("create", listingDraft, buyer.cookie)).status).toBe(403);
    for (const askingPrice of [499_999, 5_000_001, 500_000.1]) {
      expect((await listingPost("create", { ...listingDraft, askingPrice }, seller.cookie)).status).toBe(400);
    }
    const id = await createListing(seller);
    const own = await listingGet("owner", id, seller.cookie);
    expect(own.headers.get("cache-control")).toBe("no-store");
    expect(await own.json()).toMatchObject({ detail: { customers: privateMarker, askingPrice: 1_234_567 } });
    expect((await listingGet("owner", id, outsider.cookie)).status).toBe(404);
    expect((await listingGet("owner", id, buyer.cookie)).status).toBe(403);
    expect((await listingPost("publish", { id, revision: 1, mutationVersion: 1 }, buyer.cookie)).status).toBe(403);
    expect((await listingGet("owner", id)).status).toBe(401);
    expect((await listingPost("edit", { id, revision: 1, mutationVersion: 1, ...listingDraft }, outsider.cookie)).status).toBe(404);
    expect(await db.listingConfidentialDetail.findUnique({ where: { listingId: id } })).toMatchObject({
      businessName: listingDraft.businessName, revenue: listingDraft.revenue, evidence: listingDraft.evidence,
      customers: listingDraft.customers, contracts: listingDraft.contracts, saleReason: listingDraft.saleReason,
    });
    expect(await db.businessListing.findUnique({ where: { id } })).toMatchObject({
      sellerId: seller.id, segment: "STARTER", askingPriceBand: "FROM_10L", revenueBand: "FROM_10L",
    });
    const edits = await Promise.all([1, 2].map(() => listingPost("edit", { id, revision: 1, mutationVersion: 1, ...listingDraft }, seller.cookie)));
    expect(edits.map((r) => r.status).sort()).toEqual([200, 409]);
    await db.userRole.delete({ where: { userId_role: { userId: seller.id, role: "SELLER" } } });
    expect((await listingGet("owner", id, seller.cookie)).status).toBe(403);
    expect((await listingPost("submit", { id, revision: 1, mutationVersion: 1 }, seller.cookie)).status).toBe(403);
    await db.user.update({ where: { id: seller.id }, data: { suspendedAt: new Date() } });
    expect((await listingGet("owner", id, seller.cookie)).status).toBe(401);
  }, 30_000);

  test("manual-risk-review, only-approved-public, no-self-approval and safe revisions", async () => {
    const seller = await listingSeller();
    const admin = await login();
    await grantAdmin(admin);
    await grantAdmin(seller);
    const id = await createListing(seller);
    const first = { id, revision: 1, mutationVersion: 1 };
    const submitted = { ...first, mutationVersion: 2 };
    const review = { ...submitted, checklist: { identifiers: true, combination: true, financialBands: true },
      suppressCategory: false, suppressRegion: true, suppressRevenue: true, residualRisk: "Broad region suppressed." };
    expect((await listingGet("public", id)).status).toBe(404);
    expect((await listingPost("submit", first, seller.cookie)).status).toBe(200);
    expect((await listingGet("review", id, admin.cookie)).status).toBe(403);
    expect((await listingGet("queue", undefined, admin.cookie)).status).toBe(403);
    for (const action of ["approve", "reject", "publish", "suspend"]) {
      expect((await listingPost(action, review, admin.cookie)).status, action).toBe(403);
    }
    await proveListingAdmin(admin);
    await proveListingAdmin(seller);
    expect((await listingPost("approve", review, seller.cookie)).status).toBe(403);
    expect((await listingPost("publish", first, seller.cookie)).status).toBe(403);
    expect((await listingPost("publish", submitted, admin.cookie)).status).toBe(409);
    expect((await listingPost("approve", { ...review, checklist: {} }, admin.cookie)).status).toBe(400);
    expect((await listingGet("owner", id, admin.cookie)).status).toBe(403);
    const candidate = await listingGet("review", id, admin.cookie);
    expect(candidate.status).toBe(200);
    expect(await candidate.text()).not.toContain(privateMarker);
    expect((await listingPost("reject", { ...submitted, reason: "Generalize identifying combinations." }, admin.cookie)).status).toBe(200);
    expect((await listingGet("public", id)).status).toBe(404);
    expect((await listingPost("submit", { ...first, mutationVersion: 3 }, seller.cookie)).status).toBe(409);
    expect((await listingPost("edit", { ...first, mutationVersion: 3, ...listingDraft }, seller.cookie)).status).toBe(200);
    expect((await listingPost("submit", { id, revision: 2, mutationVersion: 4 }, seller.cookie)).status).toBe(200);
    expect((await listingPost("approve", { ...review, mutationVersion: 5 }, admin.cookie)).status).toBe(409);
    const nextReview = { ...review, revision: 2, mutationVersion: 5, summary: privateMarker };
    const concurrent = await Promise.all([1, 2].map(() => listingPost("approve", nextReview, admin.cookie)));
    expect(concurrent.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await db.listingReview.count({ where: { listingId: id } })).toBe(2);
    expect(await db.teaserRiskReview.findUnique({ where: { listingId_revision: { listingId: id, revision: 2 } } }))
      .toMatchObject({ combination: true, suppressRegion: true, suppressRevenue: true, residualRisk: review.residualRisk });
    expect((await listingGet("public", id)).status).toBe(404);
    expect((await listingPost("publish", { id, revision: 2, mutationVersion: 6 }, admin.cookie)).status).toBe(200);
    const teaser = await listingGet("public", id);
    expect(teaser.status).toBe(200);
    expect(teaser.headers.get("cache-control")).toBe("no-store");
    const body = await teaser.json();
    expect(Object.keys(body).sort()).toEqual([
      "askingPriceBand", "category", "fictional", "id", "region", "revenueBand", "revenuePeriod", "status", "summary",
    ]);
    expect(body).toMatchObject({ id, status: "PUBLISHED", region: null, revenueBand: null, askingPriceBand: "₹10L–<₹25L" });
    expect(JSON.stringify(body)).not.toMatch(/fictional-private|1234567|2345678|@example.test/i);
    await db.user.update({ where: { id: seller.id }, data: { suspendedAt: new Date() } });
    expect((await listingGet("public", id)).status).toBe(404);
    expect((await listingGet("owner", id, seller.cookie)).status).toBe(401);
    expect((await listingPost("archive", { id, revision: 2, mutationVersion: 7 }, seller.cookie)).status).toBe(401);
    await db.user.update({ where: { id: seller.id }, data: { suspendedAt: null } });
    expect((await listingPost("edit", { id, revision: 2, mutationVersion: 7, ...listingDraft }, seller.cookie)).status).toBe(200);
    expect((await listingGet("public", id)).status).toBe(404);
    for (const finalAction of ["sold", "suspend", "archive"]) {
      const listingId = await createListing(seller);
      const version = { id: listingId, revision: 1, mutationVersion: 1 };
      expect((await listingPost("submit", version, seller.cookie)).status).toBe(200);
      expect((await listingPost("approve", { ...review, ...version, mutationVersion: 2 }, admin.cookie)).status).toBe(200);
      expect((await listingPost("publish", { ...version, mutationVersion: 3 }, admin.cookie)).status).toBe(200);
      expect((await listingGet("public", listingId)).status).toBe(200);
      const result = await listingPost(finalAction, { ...version, mutationVersion: 4 }, finalAction === "suspend" ? admin.cookie : seller.cookie);
      expect(result.status).toBe(200);
      expect(await result.json()).toMatchObject({
        status: finalAction === "suspend" ? "SUSPENDED" : "ARCHIVED",
        saleStatus: finalAction === "sold" ? "SOLD" : "AVAILABLE",
      });
      expect((await listingGet("public", listingId)).status).toBe(404);
      expect((await listingPost("publish", { ...version, mutationVersion: 5 }, admin.cookie)).status).toBe(409);
    }
    await db.userRole.delete({ where: { userId_role: { userId: admin.id, role: "ADMIN" } } });
    expect((await listingGet("review", id, admin.cookie)).status).toBe(403);
    const html = await fetch(origin + "/listings");
    expect(html.headers.get("cache-control")).toContain("no-store");
    const page = await html.text();
    expect(page).toContain("Revenue is seller-reported");
    expect(page).not.toMatch(/fictional-private-customer|Fictional Lane|1234567|2345678/);
    expect(log.join("")).not.toContain(privateMarker);
  }, 45_000);

  test("seller workspace loads confidential fields only after authorized interaction", async () => {
    const browser = await chromium.launch();
    try {
      const context = await browser.newContext();
      const send = (path: string, data: object) =>
        context.request.post(origin + path, { headers: validHeaders, data });
      const { token } = await requestLink(address(), async (email) =>
        (await send("/api/auth/request-link", { email })).status());
      expect((await send("/api/auth/verify-link", { token })).status()).toBe(200);
      expect((await send("/api/auth/enable-seller", {})).status()).toBe(200);
      const created = await send(listingPath + "create", listingDraft);
      expect(created.status()).toBe(201);
      const { id } = await created.json() as { id: string };
      const page = await context.newPage();
      page.setDefaultTimeout(6_000);
      await page.goto(origin + "/listings");
      await page.getByRole("button", { name: "Seller listings" }).click();
      await page.getByRole("button", { name: new RegExp(id.slice(0, 8)) }).click();
      const customers = page.getByLabel("Customers", { exact: true });
      expect(await customers.inputValue()).toBe(privateMarker);
      await customers.fill("Updated fictional customers");
      await page.getByRole("button", { name: "Save new revision" }).click();
      await page.getByText("Listing saved. Status draft.").waitFor();
      await page.getByRole("button", { name: new RegExp(id.slice(0, 8)) }).click();
      expect(await customers.inputValue()).toBe("Updated fictional customers");
      await page.getByRole("button", { name: "Submit for review" }).click();
      await page.getByText("Listing saved. Status submitted.").waitFor();

      const anonymous = await browser.newPage();
      anonymous.setDefaultTimeout(6_000);
      await anonymous.goto(origin + "/listings");
      await anonymous.getByRole("button", { name: "Seller listings" }).click();
      await anonymous.getByText("Sign in using Account and sign-in to open this workspace.").waitFor();
      expect(await anonymous.content()).not.toContain(privateMarker);
    } finally {
      await browser.close();
    }
  }, 30_000);

  test("fictional-seeds remain labeled and unpublished on repeated seed", async () => {
    const cli = ["scripts/seed.ts"];
    for (let attempt = 0; attempt < 2; attempt++) {
      expect(execFileSync(process.execPath, cli, { env: { ...process.env, NODE_ENV: "development" }, encoding: "utf8" }))
        .toContain("Fictional demo account and unpublished listing seeded.");
    }
    const seed = await db.businessListing.findUniqueOrThrow({ where: { id: "a13d6f27-dd4e-42a9-a23f-f57e5c1a0001" } });
    expect(seed).toMatchObject({ fictional: true, status: "DRAFT", segment: "STARTER" });
    expect((await listingGet("public", seed.id)).status).toBe(404);
    expect(() => execFileSync(process.execPath, cli, { env: { ...process.env, NODE_ENV: "production" }, stdio: "pipe" }))
      .toThrow();
  });

  test("listing mutations enforce CSRF, Origin and Fetch Metadata on direct requests", async () => {
    const seller = await listingSeller();
    for (const action of ["create", "edit", "submit", "approve", "reject", "publish", "suspend", "archive", "sold"]) {
      const invalidHeaders: Record<string, string>[] = [
        { origin: "https://example.test" }, { "sec-fetch-site": "cross-site" }, { "x-marketplace-csrf": "" },
      ];
      for (const headers of invalidHeaders) {
        expect((await listingPost(action, {}, seller.cookie, headers)).status, action).toBe(403);
      }
      expect((await listingGet(action, undefined, seller.cookie)).status, action).toBe(404);
    }
  }, 30_000);
});

const reviewChecklist = { identifiers: true, combination: true, financialBands: true };
function listingVersion(id: string, mutationVersion: number, revision = 1) {
  return { id, revision, mutationVersion };
}

async function reviewAdmin() {
  const admin = await login();
  await grantAdmin(admin);
  await proveListingAdmin(admin);
  return admin;
}

async function submitAndApprove(seller: Account, admin: Account, id: string) {
  expect((await listingPost("submit", listingVersion(id, 1), seller.cookie)).status).toBe(200);
  expect((await listingPost("approve", {
    ...listingVersion(id, 2), checklist: reviewChecklist,
    suppressCategory: false, suppressRegion: false, suppressRevenue: false, residualRisk: "Broad fields reviewed.",
  }, admin.cookie)).status).toBe(200);
}

describe("M2 adversarial remediation", () => {
  test("listing burst preserves M1 revocation under PostgreSQL pool contention", async () => {
    const seller = await listingSeller();
    const target = await listingSeller();
    const admin = await reviewAdmin();
    await createListing(seller); // Warm the route before measuring.
    let acquired!: () => void;
    let release!: () => void;
    const ready = new Promise<void>((resolve) => { acquired = resolve; });
    const barrier = new Promise<void>((resolve) => { release = resolve; });
    const held = db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(825966, 1)::text`;
      acquired();
      await barrier;
    }, { timeout: 12_000 });
    await ready;
    const start = performance.now();
    const writes = Array.from({ length: 12 }, () => listingPost("create", listingDraft, seller.cookie));
    const anonymous = Array.from({ length: 4 }, () => listingPost("create", listingDraft));
    const revoke = post("admin-revoke", { userId: target.id }, admin.cookie)
      .then((result) => ({ status: result.status, ms: Math.round(performance.now() - start) }));
    let waiters = 0;
    try {
      while (performance.now() - start < 2500 && waiters < 4) {
        const [row] = await db.$queryRaw<{ count: number }[]>`
          SELECT count(*)::int AS count FROM pg_locks
          WHERE locktype = 'advisory' AND classid = 825966 AND objid = 1 AND NOT granted
        `;
        waiters = row.count;
        if (waiters < 4) await delay(25);
      }
    } finally {
      release();
      await held;
    }
    const [writesResult, anonymousResult, revocation] = await Promise.all([Promise.all(writes), Promise.all(anonymous), revoke]);
    console.info("M2 pool contention", { waiters, revocation, burstMs: Math.round(performance.now() - start),
      writes: writesResult.map((r) => r.status), anonymous: anonymousResult.map((r) => r.status) });
    expect(waiters).toBeGreaterThanOrEqual(4);
    expect(waiters).toBeLessThanOrEqual(5);
    expect(revocation.status).toBe(200);
    expect(revocation.ms).toBeLessThan(5_000);
    expect(writesResult.map((r) => r.status)).toEqual(Array(12).fill(201));
    expect(anonymousResult.map((r) => r.status)).toEqual(Array(4).fill(401));
    expect((await listingGet("mine", undefined, target.cookie)).status).toBe(401);
  }, 40_000);

  test("stale draft edit cannot withdraw a newly published revision", async () => {
    const seller = await listingSeller();
    const admin = await reviewAdmin();
    const id = await createListing(seller);
    await submitAndApprove(seller, admin, id);
    expect((await listingPost("publish", listingVersion(id, 3), admin.cookie)).status).toBe(200);
    expect((await listingPost("edit", { ...listingDraft, ...listingVersion(id, 1) }, seller.cookie)).status).toBe(409);
    expect((await listingGet("public", id)).status).toBe(200);
    const current = listingVersion(id, 4);
    const results = await Promise.all([
      listingPost("edit", { ...listingDraft, ...current }, seller.cookie),
      listingPost("archive", current, seller.cookie),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect((await listingGet("public", id)).status).toBe(404);
    const another = await createListing(seller);
    await submitAndApprove(seller, admin, another);
    const publishRace = await Promise.all([
      listingPost("publish", listingVersion(another, 3), admin.cookie),
      listingPost("archive", listingVersion(another, 3), seller.cookie),
    ]);
    expect(publishRace.map((r) => r.status).sort()).toEqual([200, 409]);
    expect((await listingGet("public", another)).status).toBe(publishRace[0].ok ? 200 : 404);
    const explicitEdit = await createListing(seller);
    await submitAndApprove(seller, admin, explicitEdit);
    expect((await listingPost("publish", listingVersion(explicitEdit, 3), admin.cookie)).status).toBe(200);
    expect((await listingPost("edit", { ...listingDraft, ...listingVersion(explicitEdit, 4) }, seller.cookie)).status).toBe(200);
    expect((await listingGet("public", explicitEdit)).status).toBe(404);
  }, 30_000);

  test("review and public teaser distinguish annual revenue from shorter periods", async () => {
    const seller = await listingSeller();
    const admin = await reviewAdmin();
    for (const revenuePeriod of ["ANNUAL", "MONTHLY", "PARTIAL"]) {
      const created = await listingPost("create", { ...listingDraft, revenuePeriod }, seller.cookie);
      expect(created.status).toBe(201);
      const { id } = await created.json();
      await submitAndApprove(seller, admin, id);
      expect(await listingGet("review", id, admin.cookie).then((r) => r.json())).toMatchObject({
        candidateRevenuePeriod: revenuePeriod,
      });
      expect((await listingPost("publish", listingVersion(id, 3), admin.cookie)).status).toBe(200);
      const publicResult = await listingGet("public", id);
      expect(publicResult.status).toBe(200);
      expect(await publicResult.json()).toMatchObject(revenuePeriod === "ANNUAL"
        ? { revenuePeriod, revenueBand: "₹10L–<₹25L" }
        : { revenuePeriod: null, revenueBand: null });
    }
  }, 30_000);

  test("MFA review history preserves the coarse decision after withdrawal and edit", async () => {
    const seller = await listingSeller();
    const admin = await reviewAdmin();
    const id = await createListing(seller);
    await submitAndApprove(seller, admin, id);
    expect((await listingPost("publish", listingVersion(id, 3), admin.cookie)).status).toBe(200);
    expect((await listingPost("edit", { ...listingDraft, category: "RETAIL", revenue: 0, ...listingVersion(id, 4) }, seller.cookie)).status).toBe(200);
    const history = await listingGet("history", id, admin.cookie);
    expect(history.status).toBe(200);
    const body = await history.json();
    expect(body.reviews).toMatchObject([{
      revision: 1, decision: "APPROVED", snapshot: {
        candidateCategory: "SERVICES", candidateRegion: "WEST", candidateRevenueBand: "FROM_10L",
        candidateRevenuePeriod: "ANNUAL", publicCategory: "SERVICES", publicRevenuePeriod: "ANNUAL",
      },
    }]);
    expect(JSON.stringify(body)).not.toContain(privateMarker);
    await expect(appDb.$executeRaw`UPDATE "ListingReviewSnapshot" SET "publicCategory" = 'RETAIL' WHERE "listingId" = ${id}`)
      .rejects.toThrow();
    await expect(appDb.$executeRaw`DELETE FROM "ListingReviewSnapshot" WHERE "listingId" = ${id}`)
      .rejects.toThrow();
    expect((await listingGet("history", id, seller.cookie)).status).toBe(403);
    expect((await listingGet("history", id)).status).toBe(401);
    expect((await listingGet("public", id)).status).toBe(404);
  }, 30_000);

  test("public lookup fails closed on a mismatched historical teaser", async () => {
    const seller = await listingSeller();
    const admin = await reviewAdmin();
    const id = await createListing(seller);
    await submitAndApprove(seller, admin, id);
    expect((await listingPost("publish", listingVersion(id, 3), admin.cookie)).status).toBe(200);
    expect((await listingGet("public", id)).status).toBe(200);
    await db.businessListing.update({ where: { id }, data: { revision: 2 } });
    expect((await listingGet("public", id)).status).toBe(404);
    await db.businessListing.update({ where: { id }, data: { revision: 1 } });
    await db.teaserRiskReview.delete({ where: { listingId_revision: { listingId: id, revision: 1 } } });
    expect((await listingGet("public", id)).status).toBe(404);
  }, 30_000);

  test("revoked owner and administrator cookies deny valid listing requests and RSC excludes private data", async () => {
    const seller = await listingSeller();
    const admin = await reviewAdmin();
    const id = await createListing(seller);
    await submitAndApprove(seller, admin, id);
    for (const isRsc of [false, true]) {
      const headers = new Headers({ cookie: seller.cookie });
      if (isRsc) headers.set("RSC", "1");
      const page = await fetch(origin + "/listings", { headers });
      expect(page.status).toBe(200);
      expect(page.headers.get("content-type")).toContain(isRsc ? "text/x-component" : "text/html");
      expect(page.headers.get("cache-control")).toContain("no-store");
      expect(await page.text()).not.toMatch(/fictional-private-customer|Fictional Lane|1234567|2345678/);
    }
    expect((await post("sign-out-all", {}, seller.cookie)).status).toBe(200);
    expect((await listingGet("owner", id, seller.cookie)).status).toBe(401);
    expect((await listingPost("archive", listingVersion(id, 3), seller.cookie)).status).toBe(401);
    expect((await post("sign-out-all", {}, admin.cookie)).status).toBe(200);
    expect((await listingPost("publish", listingVersion(id, 3), admin.cookie)).status).toBe(401);
    expect((await listingGet("public", id)).status).toBe(404);
  }, 30_000);
});

test("forged cookies cannot occupy listing lock waiters ahead of revocation", async () => {
  const admin = await reviewAdmin();
  const target = await listingSeller();
  let release!: () => void;
  let acquired!: () => void;
  const ready = new Promise<void>((resolve) => { acquired = resolve; });
  const barrier = new Promise<void>((resolve) => { release = resolve; });
  const held = db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(825966, 1)::text`;
    acquired();
    await barrier;
  }, { timeout: 10_000 });
  await ready;
  const forged = Array.from({ length: 10 }, () => listingPost("create", listingDraft,
    (production ? "__Secure-" : "") + "better-auth.session_token=forged.signature"));
  await delay(300);
  const started = performance.now();
  const revoke = post("admin-revoke", { userId: target.id }, admin.cookie);
  await Promise.race([Promise.all(forged), delay(6000)]);
  release();
  await held;
  const response = await revoke;
  const elapsed = Math.round(performance.now() - started);
  const responses = await Promise.all(forged);
  console.info("Forged-cookie revocation", { status: response.status, elapsed });
  expect(response.status).toBe(200);
  expect(elapsed).toBeLessThan(5000);
  expect(responses.map((r) => r.status)).toEqual(Array(10).fill(401));
  expect((await listingGet("mine", undefined, target.cookie)).status).toBe(401);
}, 30_000);

test("restricted role cannot insert a contradictory annual snapshot", async () => {
  const seller = await listingSeller();
  const admin = await reviewAdmin();
  const id = await createListing(seller);
  await db.listingReview.create({ data: { listingId: id, revision: 1, reviewerId: admin.id, decision: "APPROVED" } });
  await expect(appDb.$executeRaw`
    INSERT INTO "ListingReviewSnapshot" (
      "listingId", revision, "candidateCategory", "candidateRegion", "candidateAskingPriceBand",
      "candidateRevenueBand", "candidateRevenuePeriod", "publicAskingPriceBand", "publicRevenueBand", "publicRevenuePeriod"
    ) VALUES (${id}, 1, 'SERVICES', 'WEST', 'FROM_10L', 'FROM_10L', 'MONTHLY', 'FROM_10L', 'FROM_10L', 'ANNUAL')
  `).rejects.toThrow();
  await db.listingReview.update({ where: { listingId_revision: { listingId: id, revision: 1 } },
    data: { snapshotEligible: false } });
  await expect(appDb.$executeRaw`
    INSERT INTO "ListingReviewSnapshot" (
      "listingId", revision, "candidateCategory", "candidateRegion", "candidateAskingPriceBand",
      "candidateRevenueBand", "candidateRevenuePeriod", "publicAskingPriceBand", "publicRevenueBand", "publicRevenuePeriod"
    ) VALUES (${id}, 1, 'SERVICES', 'WEST', 'FROM_10L', 'FROM_10L', 'ANNUAL', 'FROM_10L', 'FROM_10L', 'ANNUAL')
  `).rejects.toThrow();
  await expect(appDb.$executeRaw`UPDATE "ListingReview" SET "snapshotEligible" = true WHERE "listingId" = ${id}`)
    .rejects.toThrow();
  const published = await createListing(seller);
  await submitAndApprove(seller, admin, published);
  expect((await listingPost("publish", listingVersion(published, 3), admin.cookie)).status).toBe(200);
  await db.listingReview.update({ where: { listingId_revision: { listingId: published, revision: 1 } },
    data: { snapshotEligible: false } });
  expect((await listingGet("public", published)).status).toBe(404);

});


test("restricted role cannot shadow review eligibility or forge revenue bands", async () => {
  const seller = await listingSeller();
  const admin = await reviewAdmin();
  const id = await createListing(seller);
  await db.listingReview.create({
    data: { listingId: id, revision: 1, reviewerId: admin.id, decision: "APPROVED", snapshotEligible: false },
  });

  await expect(appDb.$transaction(async (tx) => {
    await tx.$executeRawUnsafe(
      'CREATE TEMP TABLE "ListingReview" ("listingId" TEXT, revision INTEGER, "snapshotEligible" BOOLEAN) ON COMMIT DROP',
    );
    await tx.$executeRaw`INSERT INTO pg_temp."ListingReview" ("listingId", revision, "snapshotEligible")
      VALUES (${id}, 1, true)`;
    await tx.$executeRaw`INSERT INTO public."ListingReviewSnapshot" (
      "listingId", revision, "candidateCategory", "candidateRegion", "candidateAskingPriceBand",
      "candidateRevenueBand", "candidateRevenuePeriod", "publicAskingPriceBand", "publicRevenueBand", "publicRevenuePeriod"
    ) VALUES (${id}, 1, 'SERVICES', 'WEST', 'FROM_10L', 'FROM_10L',
      'ANNUAL', 'FROM_10L', 'FROM_10L', 'ANNUAL')`;
  })).rejects.toThrow();

  await db.listingReview.update({
    where: { listingId_revision: { listingId: id, revision: 1 } },
    data: { snapshotEligible: true },
  });
  await expect(appDb.$executeRaw`INSERT INTO public."ListingReviewSnapshot" (
    "listingId", revision, "candidateCategory", "candidateRegion", "candidateAskingPriceBand",
    "candidateRevenueBand", "candidateRevenuePeriod", "publicAskingPriceBand", "publicRevenueBand", "publicRevenuePeriod"
  ) VALUES (${id}, 1, 'SERVICES', 'WEST', 'FROM_10L', 'FROM_10L',
    'ANNUAL', 'FROM_10L', 'FROM_50L', 'ANNUAL')`).rejects.toThrow();
});

// M3 fixtures are fictional and pass through the real M2 review/publication HTTP path.
describe("M3 discovery", () => {
  let seller: Account;
  let admin: Account;
  let visible: string;
  let suppressed: string;
  const fixtures: string[] = [];
  const query = (q = "", headers: Record<string, string> = {}) => fetch(`${origin}/api/discovery${q ? `?${q}` : ""}`, { headers });
  const ids = async (q = "") => {
    const response = await query(q);
    expect(response.status).toBe(200);
    return (await response.json()).items.map((x: { id: string }) => x.id) as string[];
  };
  beforeAll(async () => {
    await db.businessListing.updateMany({ where: { status: "PUBLISHED" }, data: { status: "ARCHIVED" } });
    seller = await listingSeller();
    admin = await login();
    await grantAdmin(admin);
    await proveListingAdmin(admin);
    for (let i = 0; i < 5; i++) {
      const id = await createListing(seller);
      fixtures.push(id);
      await db.businessListing.update({ where: { id }, data: { fictional: true } });
      expect((await listingPost("submit", { id, revision: 1, mutationVersion: 1 }, seller.cookie)).status).toBe(200);
      expect((await listingPost("approve", {
        id, revision: 1, mutationVersion: 2,
        checklist: { identifiers: true, combination: true, financialBands: true },
        suppressCategory: i === 1, suppressRegion: i === 1, suppressRevenue: i === 1,
        residualRisk: "Fictional M3 fixture. Outside knowledge remains a risk.",
      }, admin.cookie)).status).toBe(200);
      expect((await listingPost("publish", { id, revision: 1, mutationVersion: 3 }, admin.cookie)).status).toBe(200);
    }
    [visible, suppressed] = fixtures;
  }, 30_000);

  test("SEC-023 no-leak-surfaces: unauthenticated JSON HTML RSC metadata and caches", async () => {
    const response = await query();
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(response.headers.get("etag")).toBeNull();
    const body = await response.json();
    expect(Object.keys(body).sort()).toEqual(["items", "nextCursor"]);
    const teaser = body.items.find((x: { id: string }) => x.id === visible);
    expect(teaser).toEqual(await (await listingGet("public", visible)).json());
    expect(Object.keys(teaser).sort()).toEqual(["askingPriceBand", "category", "fictional", "id", "region", "revenueBand", "revenuePeriod", "status", "summary"]);
    for (const headers of [{}, { rsc: "1" }, { "cache-control": "max-age=3600", "if-none-match": "*" }]) {
      const page = await fetch(`${origin}/discovery`, { headers: headers as Record<string,string> });
      expect(page.status).toBe(200);
      expect(page.headers.get("cache-control")).toContain("no-store");
      if ("rsc" in headers) expect(page.headers.get("content-type")).toContain("text/x-component");
      const text = await page.text();
      expect(text).toContain(visible);
      expect(text).not.toMatch(/fictional-private-customer|1234567|2345678|Fictional Lane|owner@example.test|Fictional owner/);
      expect(text).not.toContain(seller.id);
      if (!("rsc" in headers)) {
        expect(text).toContain("Browse businesses | Starter Marketplace");
        expect(text).toMatch(/noindex/);
      }
    }
    expect(JSON.stringify(body)).not.toContain(privateMarker);
    expect(log.join("")).not.toContain(privateMarker);
  });

  test("SEC-024 malformed inputs reject uniformly without echo or precision probes", async () => {
    for (const q of ["askingPrice=1234567", "minPrice=1", "region=FictionalLane", "category=SERVICES&category=FOOD",
      "limit=0", "limit=25", "limit=1.5", "limit=999999999", "sort=revenue", "cursor=not-a-uuid",
      "revenueBand=2345678", "q=fictional-private-customer-8219", "category=SERVICES%27%20OR%201=1--"] ) {
      const response = await query(q);
      expect(response.status, q).toBe(400);
      expect(await response.json()).toEqual({ error: "Invalid request" });
      expect(response.headers.get("cache-control")).toContain("no-store");
    }
    const page = await fetch(`${origin}/discovery?askingPrice=1234567`);
    expect(page.status).toBe(400);
    expect(await page.text()).not.toContain("1234567");
    expect((await fetch(`${origin}/api/discovery`, { method: "POST" })).status).toBe(405);
  });

  test("SEC-024 SEC-025 no-filter-differentials and reidentification-regressions", async () => {
    // All 16 subsets exercise conjunctions; suppression must never match candidate fields.
    const filters = ["category=SERVICES", "region=WEST", "askingPriceBand=FROM_10L", "revenueBand=FROM_10L"];
    const before = [];
    for (let mask = 0; mask < 16; mask++) {
      const q = filters.filter((_, i) => mask & (1 << i)).join("&");
      const response = await query(q);
      expect(response.status).toBe(200);
      const body = await response.json();
      expect(body.items.map((x: { id: string }) => x.id)).toContain(visible);
      if (mask & 11) expect(body.items.map((x: { id: string }) => x.id)).not.toContain(suppressed);
      before.push({ q, body });
    }
    // Change only private figures/location: no count, order, cursor or response may change.
    await db.listingConfidentialDetail.update({ where: { listingId: visible }, data: {
      askingPrice: 1_999_991, revenue: 2_499_991, exactLocation: "Different fictional precise address",
    } });
    for (const { q, body } of before) expect(await (await query(q)).json()).toEqual(body);
    for (const q of ["category=FOOD", "region=NORTH", "askingPriceBand=FROM_5L", "revenueBand=BELOW_5L",
      "region=NORTH&category=FOOD&revenueBand=FROM_1CR"]) {
      expect(await ids(q)).not.toContain(visible);
    }
  });

  test("FUNC-010 FUNC-011 browse-filter pagination-sort is bounded and stable", async () => {
    for (const sort of ["id-asc", "id-desc"]) {
      let cursor: string | null = null;
      const seen: string[] = [];
      for (let page = 0; page < 30; page++) {
        const q = `limit=2&sort=${sort}${cursor ? `&cursor=${cursor}` : ""}`;
        const response = await query(q);
        expect(response.status).toBe(200);
        const body = await response.json();
        expect(body.items.length).toBeLessThanOrEqual(2);
        expect(await (await query(q)).json()).toEqual(body);
        seen.push(...body.items.map((x: { id: string }) => x.id));
        cursor = body.nextCursor;
        if (!cursor) break;
      }
      expect(cursor).toBeNull();
      expect(new Set(seen).size).toBe(seen.length);
      const ordered = [...seen].sort();
      expect(seen).toEqual(sort === "id-asc" ? ordered : ordered.reverse());
      expect(seen).toEqual(expect.arrayContaining(fixtures));
    }
    const empty = await query("cursor=ffffffff-ffff-4fff-bfff-ffffffffffff&sort=id-asc");
    expect(await empty.json()).toEqual({ items: [], nextCursor: null });
  });

  test("SEC-023 stale approvals suspended listings and sellers vanish from warmed responses", async () => {
    expect(await ids()).toContain(visible);
    const draft = await createListing(seller);
    expect(await ids()).not.toContain(draft);
    for (const status of ["DRAFT", "SUBMITTED", "APPROVED", "REJECTED", "SUSPENDED", "ARCHIVED"] as const) {
      await db.businessListing.update({ where: { id: visible }, data: { status } });
      expect(await ids()).not.toContain(visible);
    }
    await db.businessListing.update({ where: { id: visible }, data: { status: "PUBLISHED" } });
    await db.listingReview.update({ where: { listingId_revision: { listingId: visible, revision: 1 } }, data: { snapshotEligible: false } });
    expect(await ids()).not.toContain(visible);
    await db.listingReview.update({ where: { listingId_revision: { listingId: visible, revision: 1 } }, data: { snapshotEligible: true } });
    await db.userRole.delete({ where: { userId_role: { userId: seller.id, role: "SELLER" } } });
    expect((await ids()).filter(id => fixtures.includes(id))).toEqual([]);
    await db.userRole.create({ data: { userId: seller.id, role: "SELLER" } });
    await db.businessListing.update({ where: { id: visible }, data: { revision: { increment: 1 } } });
    expect(await ids()).not.toContain(visible);
    await db.businessListing.update({ where: { id: visible }, data: { revision: { decrement: 1 } } });
    expect((await listingPost("suspend", { id: fixtures[2], revision: 1, mutationVersion: 4 }, admin.cookie)).status).toBe(200);
    expect(await ids()).not.toContain(fixtures[2]);
    await db.user.update({ where: { id: seller.id }, data: { suspendedAt: new Date() } });
    expect((await ids()).filter(id => fixtures.includes(id))).toEqual([]);
    for (const headers of [{}, { rsc: "1" }]) {
      const response = await fetch(`${origin}/discovery`, { headers: headers as Record<string, string> });
      const text = await response.text();
      for (const id of fixtures) expect(text).not.toContain(id);
    }
    await db.user.update({ where: { id: seller.id }, data: { suspendedAt: null } });
  });

  test("SEC-023 query needs no confidential-table access and DB errors are generic", async () => {
    await db.$executeRawUnsafe('REVOKE SELECT ON "ListingConfidentialDetail" FROM marketplace_app');
    try { expect(await ids()).toContain(visible); }
    finally { await db.$executeRawUnsafe('GRANT SELECT ON "ListingConfidentialDetail" TO marketplace_app'); }
    await db.$executeRawUnsafe('REVOKE SELECT ON "ListingPublicTeaser" FROM marketplace_app');
    try {
      const response = await query();
      expect(response.status).toBe(503);
      expect(response.headers.get("cache-control")).toContain("no-store");
      expect(await response.json()).toEqual({ error: "Service unavailable" });
      const page = await fetch(`${origin}/discovery`);
      const text = await page.text();
      expect(text).toContain("Discovery is temporarily unavailable");
      expect(text).not.toMatch(/permission denied|SELECT |ListingPublicTeaser|PrismaClient/);
    } finally { await db.$executeRawUnsafe('GRANT SELECT ON "ListingPublicTeaser" TO marketplace_app'); }
  });

  test("FUNC-012 responsive-web: keyboard filters, paging, empty and error states", async () => {
    const expectedMatches = (await ids("category=SERVICES&region=WEST")).length;
    const browser = await chromium.launch({ headless: true });
    try {
      for (const viewport of [{ width: 1280, height: 900 }, { width: 768, height: 1024 }, { width: 390, height: 844 }, { width: 320, height: 740 }]) {
        const page = await browser.newPage({ viewport });
        page.setDefaultTimeout(5000);
        await page.goto(`${origin}/discovery?limit=2`);
        await page.getByRole("heading", { name: "Find your next business" }).waitFor();
        expect(await page.locator("article").count()).toBe(2);
        expect(await page.locator("body").evaluate(el => el.scrollWidth <= window.innerWidth)).toBe(true);
        await page.keyboard.press("Tab");
        expect(await page.getByRole("link", { name: "Skip to results" }).evaluate(el => el === document.activeElement)).toBe(true);
        await page.keyboard.press("Enter");
        expect(await page.locator("#results").evaluate(el => el === document.activeElement)).toBe(true);
        const first = await page.locator("article").allTextContents();
        await page.getByRole("link", { name: "Next page", exact: true }).click();
        expect(await page.locator("article").allTextContents()).not.toEqual(first);
        await page.getByRole("link", { name: "Back to first page" }).click();
        expect(await page.locator("article").allTextContents()).toEqual(first);
        await page.getByLabel("Category", { exact: true }).selectOption("SERVICES");
        await page.getByLabel("Broad region").selectOption("WEST");
        await page.getByRole("button", { name: "Apply filters" }).click();
        expect(page.url()).toContain("category=SERVICES");
        expect(await page.locator("article").count()).toBe(expectedMatches);
        expect(await page.locator("body").innerText()).toMatch(/fictional demo/i);
        await page.screenshot({ path: `/tmp/m3-discovery-${viewport.width}.png`, fullPage: true });
        await page.getByLabel("Category", { exact: true }).selectOption("FOOD");
        await page.getByRole("button", { name: "Apply filters" }).click();
        expect(await page.getByRole("status").innerText()).toContain("No published teasers");
        await page.goto(`${origin}/discovery?region=precise-address`);
        expect(await page.getByRole("heading", { name: "Invalid filters" }).count()).toBe(1);
        await page.close();
      }
    } finally { await browser.close(); }
  }, 30_000);

});
