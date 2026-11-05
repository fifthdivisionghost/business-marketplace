import { z } from "zod";
import { auth, makeAuth } from "../../../../server/auth.ts";
import { db } from "../../../../server/db.ts";
import { enroll, verifyFactor } from "../../../../server/mfa.ts";
import {
  allowedMutation, audit, authCookies, currentSession, failure, hasAdminProof,
  hasRole, json, localAdminRequest, readJson, writeAuth,
} from "../../../../server/security.ts";

export const runtime = "nodejs";
type Context = { params: Promise<{ action: string }> };

const empty = z.strictObject({});
const target = z.strictObject({ userId: z.string().min(1).max(128) });
const schemas = {
  "request-link": z.strictObject({ email: z.string().trim().toLowerCase().pipe(z.email().max(254)) }),
  "verify-link": z.strictObject({ token: z.string().regex(/^[A-Za-z0-9_-]{16,128}$/) }),
  "enable-seller": empty,
  "sign-out": empty,
  "sign-out-all": empty,
  "mfa-enroll": z.strictObject({ ticket: z.string().regex(/^[0-9a-f]{64}$/) }),
  "mfa-verify": z.strictObject({ code: z.string().regex(/^\d{6}$/) }),
  "mfa-recover": z.strictObject({ code: z.string().regex(/^[A-Za-z0-9-]{8,64}$/) }),
  "admin-suspend": target,
  "admin-revoke": target,
  "admin-remove-seller": target,
} satisfies Record<string, z.ZodType>;
const readActions = new Set(["session", "seller", "admin"]);

export async function GET(request: Request, context: Context) {
  const { action } = await context.params;
  if (!readActions.has(action)) return failure(Object.hasOwn(schemas, action) ? 405 : 404);
  try {
    const session = await currentSession(db(), auth(), request.headers);
    if (!session) return failure(401);
    if (action === "admin" && (!localAdminRequest(request.headers) || !hasAdminProof(session))) return failure(403);
    if (action === "seller" && !hasRole(session, "SELLER")) return failure(403);
    return json({
      id: session.user.id,
      roles: session.user.roles.map((row) => row.role),
      adminVerified: localAdminRequest(request.headers) && hasAdminProof(session),
    });
  } catch {
    console.error("auth_read_failed");
    return failure(503);
  }
}

export async function POST(request: Request, context: Context) {
  const { action } = await context.params;
  if (!Object.hasOwn(schemas, action)) return failure(readActions.has(action) ? 405 : 404);
  try {
    if (!allowedMutation(request)) return failure(403);
    const body = await readJson(request);
    if (body instanceof Response) return body;
    const schema = schemas[action as keyof typeof schemas];
    const parsed = schema.safeParse(body.value);
    if (!parsed.success) return failure(400);

    if (action === "request-link" && "email" in parsed.data) {
      await auth().api.signInMagicLink({ headers: request.headers, body: { email: parsed.data.email } });
      return json({ ok: true });
    }

    const input = parsed.data;
    return await writeAuth(async (tx) => {
      const instance = makeAuth(tx);
      if (action === "verify-link" && "token" in input) {
        const response = await instance.api.magicLinkVerify({
          query: { token: input.token },
          headers: request.headers,
          asResponse: true,
        });
        if (!response.ok) return failure(response.status >= 500 ? 503 : 401);
        const { session: verified } = await response.json() as { session: { id: string; userId: string } };
        const user = await tx.user.findUniqueOrThrow({
          where: { id: verified.userId }, select: { id: true, suspendedAt: true },
        });
        if (user.suspendedAt) {
          await tx.session.delete({ where: { id: verified.id } });
          return failure(401);
        }
        return json({ ok: true }, 200, authCookies(response));
      }

      const session = await currentSession(tx, instance, request.headers);
      if (!session) return failure(401);
      const userId = session.user.id;
      if (action === "sign-out" || action === "sign-out-all") {
        const response = await instance.api.signOut({ headers: request.headers, asResponse: true });
        await tx.session.deleteMany({ where: action === "sign-out-all" ? { userId } : { id: session.id } });
        await audit(tx, action === "sign-out-all" ? "SIGNED_OUT_ALL" : "SIGNED_OUT", userId);
        return json({ ok: true }, 200, authCookies(response));
      }
      if (action === "enable-seller") {
        if (session.user.sellerBlockedAt || !hasRole(session, "BUYER")) return failure(403);
        await tx.userRole.createMany({ data: { userId, role: "SELLER" }, skipDuplicates: true });
        return json({ ok: true });
      }

      if (!localAdminRequest(request.headers) || !hasRole(session, "ADMIN")) return failure(403);
      if (action === "mfa-enroll" && "ticket" in input) {
        return enroll(tx, instance, session, request.headers, input.ticket);
      }
      if ((action === "mfa-verify" || action === "mfa-recover") && "code" in input) {
        return verifyFactor(tx, instance, session, request.headers, action === "mfa-verify" ? "totp" : "backup", input.code);
      }
      if (!hasAdminProof(session)) return failure(403);
      if (!("userId" in input)) return failure(400);
      if (input.userId === userId) return failure(409);
      const subject = await tx.user.findUnique({ where: { id: input.userId }, select: { id: true } });
      if (!subject) return failure(404);

      switch (action) {
        case "admin-suspend":
          await tx.user.update({ where: { id: subject.id }, data: { suspendedAt: new Date() } });
          await tx.session.deleteMany({ where: { userId: subject.id } });
          await audit(tx, "USER_SUSPENDED", userId, subject.id);
          break;
        case "admin-revoke":
          await tx.session.deleteMany({ where: { userId: subject.id } });
          await audit(tx, "SESSIONS_REVOKED", userId, subject.id);
          break;
        case "admin-remove-seller":
          await tx.user.update({ where: { id: subject.id }, data: { sellerBlockedAt: new Date() } });
          await tx.userRole.deleteMany({ where: { userId: subject.id, role: "SELLER" } });
          await audit(tx, "SELLER_REMOVED", userId, subject.id);
          break;
        default:
          return failure(404);
      }
      return json({ ok: true });
    });
  } catch {
    console.error("auth_write_failed");
    return failure(503);
  }
}
