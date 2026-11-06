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
  if (digest) await tx.consumedTotp.deleteMany({ where: { expiresAt: { lte: now } } });
  const repeated = digest && await tx.consumedTotp.findUnique({
    where: { userId_digest: { userId, digest } },
  });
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

  let cookies = authCookies(response);
  if (!cookies.length && session.user.twoFactorEnabled) {
    const replacement = await auth.api.rotateMfaSession({ headers, asResponse: true });
    if (!replacement.ok) throw new Error("MFA session rotation failed.");
    cookies = authCookies(replacement);
  }
  // Enrollment already rotates inside Better Auth. Validate either replacement
  // through the normal signed cookie and database lookup before granting proof.
  const replacement = cookies[0] && await currentSession(tx, auth, new Headers({
    cookie: cookies[0].split(";")[0],
  }));
  if (!replacement || replacement.id === session.id || replacement.user.id !== userId
    || !replacement.user.twoFactorEnabled || await tx.session.findUnique({ where: { id: session.id } })) {
    throw new Error("MFA did not replace the original session.");
  }
  await tx.mfaProof.create({ data: { sessionId: replacement.id, method, checkedAt: now } });
  if (digest) {
    // Better Auth 1.7.18 verifies a 30-second TOTP with one adjacent step
    // on either side. Retain every accepted digest for the full 90 seconds.
    await tx.consumedTotp.create({
      data: { userId, digest, expiresAt: new Date(Date.now() + replayWindowMs) },
    });
  }
  await tx.mfaBudget.update({ where: { userId }, data: { attempts: 0 } });
  if (method === "backup") {
    await tx.session.deleteMany({ where: { userId, id: { not: replacement.id } } });
    await tx.signInIntent.deleteMany({ where: { email: session.user.email } });
  }
  await audit(tx, method === "backup" ? "MFA_RECOVERED" : "MFA_VERIFIED", userId);
  return json({ ok: true }, 200, cookies);
}
