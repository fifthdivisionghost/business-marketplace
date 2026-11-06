import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { createOTP } from "@better-auth/utils/otp";
import { symmetricEncrypt } from "better-auth/crypto";
import { Client } from "pg";
import { expect, test, vi } from "vitest";
import { POST, GET } from "../../src/app/api/auth/[action]/route.ts";
import { makeAuth } from "../../src/server/auth.ts";
import { connect, db } from "../../src/server/db.ts";
import { writeAuth } from "../../src/server/security.ts";

test("legacy TOTP A → B → migration → A cannot authorize an administrator", async () => {
  const testUrl = (value: string | undefined) => {
    const url = new URL(value ?? "");
    if (url.hostname !== "127.0.0.1" || url.pathname !== "/marketplace_m1_test") {
      throw new Error("Use the disposable loopback marketplace_m1_test database.");
    }
    return url;
  };
  const operatorUrl = testUrl(process.env.OPERATOR_DATABASE_URL);
  const appUrl = testUrl(process.env.DATABASE_URL);
  const database = "m1_totp_" + randomBytes(8).toString("hex");
  const maintenance = new Client({ connectionString: operatorUrl.href });
  operatorUrl.pathname = appUrl.pathname = "/" + database;
  const sql = new Client({ connectionString: operatorUrl.href });
  const operator = connect(operatorUrl.href);
  const secret = randomBytes(32).toString("hex");
  const origin = "http://127.0.0.1:3217";
  const headers = new Headers({
    origin, host: new URL(origin).host, "content-type": "application/json",
    "x-marketplace-csrf": "1", "sec-fetch-site": "same-origin",
  });
  const userId = randomUUID();
  const email = `upgrade-${userId}@example.test`;
  const key = randomBytes(24).toString("hex");
  const migrations = "prisma/migrations";
  const apply = async (name: string) => sql.query(await readFile(`${migrations}/${name}/migration.sql`, "utf8"));
  const login = () => writeAuth(async (tx) => {
    const token = randomBytes(32).toString("hex");
    const auth = makeAuth(tx, token);
    await auth.api.signInMagicLink({ headers, body: { email } });
    const response = await auth.api.magicLinkVerify({ headers, query: { token }, asResponse: true });
    expect(response.status).toBe(200);
    const cookie = response.headers.getSetCookie().find((value) => value.includes("better-auth.session_token="));
    expect(cookie).toBeDefined();
    return cookie!.split(";")[0];
  });

  await maintenance.connect();
  try {
    await maintenance.query(`CREATE DATABASE "${database}"`);
    await sql.connect();
    vi.stubEnv("DATABASE_URL", appUrl.href);
    vi.stubEnv("BETTER_AUTH_URL", origin);
    vi.stubEnv("BETTER_AUTH_SECRET", secret);
    vi.stubEnv("APP_LOCAL_ADMIN", "true");
    await apply("20261105000000_m1_auth");
    await operator.user.create({ data: {
      id: userId, email, name: "Fictional upgrade admin", emailVerified: true, twoFactorEnabled: true,
      roles: { create: { role: "ADMIN" } },
      twoFactor: { create: {
        id: randomUUID(), verified: true,
        secret: await symmetricEncrypt({ key: secret, data: key }),
        backupCodes: await symmetricEncrypt({ key: secret, data: "[]" }),
      } },
    } });

    const legacyHeaders = new Headers(headers);
    legacyHeaders.set("cookie", await login());
    const otp = createOTP(key);
    const step = Math.floor(Date.now() / 30_000);
    const a = await otp.hotp(step);
    const b = await otp.hotp(step + 1);
    expect(a).not.toBe(b);
    for (const code of [a, b]) {
      await writeAuth(async (tx) => {
        const response = await makeAuth(tx).api.verifyTOTP({
          headers: legacyHeaders, body: { code, trustDevice: false }, asResponse: true,
        });
        expect(response.status).toBe(200);
        const digest = createHmac("sha256", secret).update(userId).update(":").update(code).digest("hex");
        // Reproduce the legacy verifier's single last-code slot.
        await tx.$executeRaw`INSERT INTO "MfaBudget" ("userId", attempts, "resetsAt", "lastTotpDigest", "lastTotpAt")
          VALUES (${userId}, 0, now() + interval '15 minutes', ${digest}, now())
          ON CONFLICT ("userId") DO UPDATE SET "lastTotpDigest" = ${digest}, "lastTotpAt" = now()`;
      });
    }

    for (const name of (await readdir(migrations)).filter((name) => /^\d/.test(name)).sort().slice(1)) {
      await apply(name);
    }
    expect(await operator.session.count({ where: { userId } })).toBe(0);
    const freshHeaders = new Headers(headers);
    freshHeaders.set("cookie", await login());
    // Prove the replay is still valid cryptographically so expiry cannot make the test pass.
    expect(await otp.verify(a)).toBe(true);
    const replay = await POST(new Request(origin + "/api/auth/mfa-verify", {
      method: "POST", headers: freshHeaders, body: JSON.stringify({ code: a }),
    }), { params: Promise.resolve({ action: "mfa-verify" }) });
    expect(replay.status).toBe(503);
    expect(replay.headers.getSetCookie()).toEqual([]);
    expect(await operator.mfaProof.count()).toBe(0);
    expect(await operator.session.count({ where: { userId } })).toBe(1);
    const admin = await GET(new Request(origin + "/api/auth/admin", { headers: freshHeaders }),
      { params: Promise.resolve({ action: "admin" }) });
    expect(admin.status).toBe(403);
  } finally {
    await operator.$disconnect();
    await db().$disconnect();
    await sql.end();
    await maintenance.query(`DROP DATABASE IF EXISTS "${database}"`);
    await maintenance.end();
    vi.unstubAllEnvs();
  }
}, 20_000);
