import { createHash } from "node:crypto";
import type { Prisma } from "../generated/prisma/client.ts";
import { adminEnabled, authOrigin, makeAuth } from "./auth.ts";
import { db } from "./db.ts";

type ServerAuth = ReturnType<typeof makeAuth>;
const SESSION_COOKIE = /^(?:__Secure-)?better-auth\.session_token=/;

export function json(body: object, status = 200, cookies: string[] = []) {
  const headers = new Headers({ "cache-control": "no-store" });
  for (const cookie of cookies) headers.append("set-cookie", cookie);
  return Response.json(body, { status, headers });
}

export const failure = (status: number) => json({ error: {
  400: "Invalid request",
  401: "Authentication required or verification failed",
  403: "Access denied",
  404: "Not found",
  405: "Method not allowed",
  409: "Operation not permitted",
  413: "Request too large",
  415: "Use application/json",
  429: "Too many attempts",
  503: "Service unavailable",
}[status] ?? "Request failed" }, status);

export function allowedMutation(request: Request) {
  const site = request.headers.get("sec-fetch-site");
  return request.headers.get("origin") === authOrigin().origin
    && request.headers.get("x-marketplace-csrf") === "1"
    && (site === null || site === "same-origin");
}

export function localAdminRequest(headers: Headers) {
  return adminEnabled() && headers.get("host") === authOrigin().host;
}

export async function readJson(request: Request, maxBytes = 4096) {
  if (request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !== "application/json") {
    return failure(415);
  }
  const reader = request.body?.getReader();
  if (!reader) return failure(400);
  try {
    const decoder = new TextDecoder("utf-8", { fatal: true });
    let size = 0;
    let body = "";
    for (;;) {
      const part = await reader.read();
      if (part.done) break;
      size += part.value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        return failure(413);
      }
      body += decoder.decode(part.value, { stream: true });
    }
    return { value: JSON.parse(body + decoder.decode()) as unknown };
  } catch {
    return failure(400);
  } finally {
    reader.releaseLock();
  }
}

export function hasSessionCookie(headers: Headers) {
  return headers.get("cookie")?.split(";").some((entry) => {
    const cookie = entry.trim();
    return SESSION_COOKIE.test(cookie) && cookie.indexOf("=") < cookie.length - 1;
  }) ?? false;
}

export function authCookies(response: Response) {
  return response.headers.getSetCookie().filter((value) => SESSION_COOKIE.test(value));
}

export async function currentSession(tx: Prisma.TransactionClient, auth: ServerAuth, headers: Headers) {
  const signed = await auth.api.getSession({
    headers,
    query: { disableCookieCache: true, disableRefresh: true },
  });
  if (!signed) return null;
  const current = await tx.session.findUnique({
    where: { id: signed.session.id },
    select: {
      id: true,
      expiresAt: true,
      mfaProof: { select: { checkedAt: true } },
      user: {
        select: {
          id: true,
          email: true,
          suspendedAt: true,
          sellerBlockedAt: true,
          emailVerified: true,
          twoFactorEnabled: true,
          roles: { select: { role: true }, orderBy: { role: "asc" } },
        },
      },
    },
  });
  if (!current || current.expiresAt <= new Date() || current.user.suspendedAt || !current.user.emailVerified) {
    return null;
  }
  return current;
}

export type CurrentSession = NonNullable<Awaited<ReturnType<typeof currentSession>>>;

export function hasRole(session: CurrentSession, role: "BUYER" | "SELLER" | "ADMIN") {
  return session.user.roles.some((item) => item.role === role);
}

export function hasAdminProof(session: CurrentSession) {
  return hasRole(session, "ADMIN") && session.user.twoFactorEnabled && session.mfaProof !== null;
}

export async function authLock(tx: Prisma.TransactionClient) {
  // Account and privilege changes share one transaction lock for the private M1 environment.
  await tx.$queryRaw`SELECT pg_advisory_xact_lock(825966, 1)::text`;
}

export function writeAuth<T>(action: (tx: Prisma.TransactionClient) => Promise<T>) {
  return db().$transaction(async (tx) => {
    await authLock(tx);
    return action(tx);
  }, { maxWait: 5000, timeout: 15000 });
}

export function audit(tx: Prisma.TransactionClient, kind: string, actorId: string, subjectId = actorId) {
  return tx.auditEvent.create({ data: { kind, actorId, subjectId }, select: { id: true } });
}

export function enrollmentDigest(ticket: string) {
  return createHash("sha256").update(ticket).digest("hex");
}
