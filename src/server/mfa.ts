import { createHmac, timingSafeEqual } from "node:crypto";
import type { Prisma } from "../generated/prisma/client.ts";
import { makeAuth } from "./auth.ts";
import {
  audit, authCookies, currentSession, enrollmentDigest, failure, json,
} from "./security.ts";
import type { CurrentSession } from "./security.ts";

type ServerAuth = ReturnType<typeof makeAuth>;
const maxAttempts = 5;
const attemptWindowMs = 15 * 60 * 1000;
const replayWindowMs = 90 * 1000;

export async function enroll(
  tx: Prisma.TransactionClient,
  auth: ServerAuth,
  session: CurrentSession,
  headers: Headers,
  ticket: string,
) {
  const userId = session.user.id;
  const record = await tx.adminEnrollment.findUnique({ where: { userId } });
  if (session.user.twoFactorEnabled || !record || record.sessionId || record.expiresAt <= new Date()) {
    return failure(403);
  }
  if (!timingSafeEqual(Buffer.from(record.digest, "hex"), Buffer.from(enrollmentDigest(ticket), "hex"))) {
    return failure(403);
  }

  const setup = await auth.api.enableTwoFactor({ headers, body: { method: "totp" } });
  if (!("totpURI" in setup) || !setup.totpURI || !setup.backupCodes) {
    throw new Error("TOTP enrollment did not return credentials.");
  }
  await tx.adminEnrollment.update({ where: { userId }, data: { sessionId: session.id } });
  await audit(tx, "MFA_ENROLLED", userId);
  return json({ totpURI: setup.totpURI, backupCodes: setup.backupCodes });
}

export async function verifyFactor(
  tx: Prisma.TransactionClient,
  auth: ServerAuth,
  session: CurrentSession,
  headers: Headers,
  method: "totp" | "backup",
  code: string,
) {
  const userId = session.user.id;
  const now = new Date();
  if (!session.user.twoFactorEnabled) {
    const record = await tx.adminEnrollment.findUnique({ where: { userId } });
    if (method === "backup" || record?.sessionId !== session.id || record.expiresAt <= now) {
      return failure(403);
    }
  }

  const budget = await tx.mfaBudget.findUnique({ where: { userId } });
  const activeWindow = budget && budget.resetsAt > now;
  if (activeWindow && budget.attempts >= maxAttempts) return failure(429);
  const resetsAt = activeWindow ? budget.resetsAt : new Date(now.getTime() + attemptWindowMs);
  const attempts = activeWindow ? budget.attempts + 1 : 1;
  await tx.mfaBudget.upsert({ where: { userId }, create: { userId, attempts, resetsAt }, update: { attempts, resetsAt } });

  const digest = method === "totp" ? createHmac("sha256", process.env.BETTER_AUTH_SECRET!)
    .update(userId).update(":").update(code).digest("hex") : null;
  const repeated = digest && budget?.lastTotpDigest === digest && budget.lastTotpAt
    && now.getTime() - budget.lastTotpAt.getTime() < replayWindowMs;
  if (repeated) {
    await audit(tx, "MFA_REJECTED", userId);
    return failure(401);
  }

  const options = { headers, body: { code, trustDevice: false }, asResponse: true } as const;
  const response = method === "totp" ? await auth.api.verifyTOTP(options) : await auth.api.verifyBackupCode(options);
  if (!response.ok) {
    if (response.status >= 500) throw new Error("Factor verification failed.");
    await audit(tx, "MFA_REJECTED", userId);
    return failure(401);
  }

  const cookies = authCookies(response);
  let proofSessionId = session.id;
  if (cookies.length) {
    // Enrollment can rotate the cookie. The response body still names the old session.
    const rotated = await currentSession(tx, auth, new Headers({ cookie: cookies[0].split(";")[0] }));
    if (!rotated || rotated.user.id !== userId || !rotated.user.twoFactorEnabled) {
      throw new Error("Invalid enrollment session rotation.");
    }
    proofSessionId = rotated.id;
  } else if (!session.user.twoFactorEnabled) {
    throw new Error("Missing enrollment session rotation.");
  }

  await tx.mfaProof.upsert({
    where: { sessionId: proofSessionId },
    create: { sessionId: proofSessionId, method },
    update: { method, checkedAt: now },
  });
  await tx.mfaBudget.update({
    where: { userId },
    data: { attempts: 0, ...(digest ? { lastTotpDigest: digest, lastTotpAt: now } : {}) },
  });
  if (method === "backup") {
    await tx.session.deleteMany({ where: { userId, id: { not: proofSessionId } } });
  }
  await audit(tx, method === "backup" ? "MFA_RECOVERED" : "MFA_VERIFIED", userId);
  return json({ ok: true }, 200, cookies);
}
