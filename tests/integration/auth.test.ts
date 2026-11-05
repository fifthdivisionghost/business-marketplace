import { randomBytes, randomUUID } from "node:crypto";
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

async function requestLink(email: string) {
  const prior = await fetch(`${mail}/api/v1/messages`).then((r) => r.json() as Promise<MailSummary>);
  const seen = new Set(prior.messages?.map((message) => message.ID));
  expect((await post("request-link", { email })).status).toBe(200);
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
  return { link, token };
}

async function login(email = address()): Promise<Account> {
  const { token } = await requestLink(email);
  const response = await post("verify-link", { token });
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
    const { link, token } = await requestLink(email);
    expect((await fetch(link)).status).toBe(200);
    expect(await db.user.findUnique({ where: { email } })).toBeNull();
    expect((await get(`verify-link?token=${token}`)).status).toBe(405);
    expect((await post("verify-link", { token })).status).toBe(200);
    expect((await post("verify-link", { token })).status).toBe(401);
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

  test("supported-login, cookie-and-csp in a real browser", async () => {
    const email = address();
    const { link } = await requestLink(email);
    expect(link.pathname).toBe("/confirm");
    expect(link.search).toBe("");
    const browser = await chromium.launch();
    try {
      const page = await browser.newPage();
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
    const code = await createOTP(base32.decode(secret)).totp();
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

    const target = await login();
    await post("enable-seller", {}, target.cookie);
    expect((await post("admin-remove-seller", { userId: target.id }, verified)).status).toBe(200);
    expect((await get("seller", target.cookie)).status).toBe(403);
    expect((await post("enable-seller", {}, target.cookie)).status).toBe(403);
    expect((await post("admin-revoke", { userId: target.id }, verified)).status).toBe(200);
    expect((await get("session", target.cookie)).status).toBe(401);
    const targetAgain = await login(target.email);
    expect((await post("admin-suspend", { userId: target.id }, verified)).status).toBe(200);
    expect((await get("session", targetAgain.cookie)).status).toBe(401);
    const suspendedLink = await requestLink(target.email);
    expect((await post("verify-link", { token: suspendedLink.token })).status).toBe(401);
    expect(await db.session.count({ where: { userId: target.id } })).toBe(0);

    const fourth = await login(admin.email);
    const recovery = await Promise.all([second, fourth].map((account) =>
      post("mfa-recover", { code: enrollment.backupCodes[0] }, account.cookie)));
    const winner = recovery.findIndex((response) => response.status === 200);
    expect(winner).toBeGreaterThanOrEqual(0);
    expect(recovery.map((response) => response.status).sort()).toEqual([200, 401]);
    const recoveredCookie = [second, fourth][winner].cookie;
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
