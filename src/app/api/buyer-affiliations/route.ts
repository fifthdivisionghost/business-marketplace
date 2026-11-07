import { z } from "zod";
import { affiliationsInput } from "../../../qualification-fields.ts";
import { auth, makeAuth } from "../../../server/auth.ts";
import { db } from "../../../server/db.ts";
import { fictionalTestContext } from "../../../server/buyer-qualification.ts";
import { admitListing } from "../../../server/listings/admission.ts";
import { allowedMutation, audit, currentSession, failure, hasRole, json, readJson, writeAuth } from "../../../server/security.ts";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  try {
    const session = await currentSession(db(), auth(), request.headers); if (!session) return failure(401);
    if (!fictionalTestContext(request.headers) || (!hasRole(session, "BUYER") && !hasRole(session, "SELLER"))) return failure(403);
    return json({ businesses: await db().businessIdentity.findMany({ where: { fictional: true }, orderBy: { name: "asc" }, take: 100, select: { id: true, name: true } }) });
  } catch { return failure(503); }
}
export async function POST(request: Request) {
  try {
    if (!allowedMutation(request)) return failure(403);
    if (!(await auth().api.authenticSessionCookie({ headers: request.headers })).authentic) return failure(401);
    const body = await readJson(request, 12000); if (body instanceof Response) return body;
    return await admitListing(() => writeAuth(async tx => {
      const session = await currentSession(tx, makeAuth(tx), request.headers); if (!session) return failure(401);
      if (!hasRole(session, "BUYER") || !fictionalTestContext(request.headers) || !session.user.email.endsWith("@example.test")) return failure(403);
      const parsed = z.strictObject({ version: z.int().positive(), affiliations: affiliationsInput, declaredComplete: z.literal(true) }).safeParse(body.value);
      if (!parsed.success) return failure(400);
      const { version, affiliations } = parsed.data;
      const ids = [...new Set(affiliations.map(x => x.businessId))];
      if (await tx.businessIdentity.count({ where: { id: { in: ids }, fictional: true } }) !== ids.length) return failure(400);
      const changed = await tx.buyerApplication.updateMany({ where: { userId: session.user.id, version }, data: {
        affiliations, affiliationsDeclared: true, identityIntentReviewed: false, organizationReviewed: false,
        state: "PENDING", approvedAt: null, expiresAt: null, version: { increment: 1 },
      } });
      if (!changed.count) return failure(409);
      await tx.buyerDecision.create({ data: { userId: session.user.id, actorId: session.user.id, version, state: "AFFILIATIONS_CHANGED", reason: "APPLICANT_UPDATE", method: "SELF_DECLARATION_REQUIRES_REVIEW", affiliations } });
      await audit(tx, "BUYER_AFFILIATIONS_CHANGED", session.user.id); return json({ state: "PENDING", reviewRequired: true });
    }));
  } catch { return failure(503); }
}
