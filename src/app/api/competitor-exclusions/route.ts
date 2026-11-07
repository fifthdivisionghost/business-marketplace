import { z } from "zod";
import { auth, makeAuth } from "../../../server/auth.ts";
import { db } from "../../../server/db.ts";
import { fictionalTestContext } from "../../../server/buyer-qualification.ts";
import { admitListing } from "../../../server/listings/admission.ts";
import { allowedMutation, audit, currentSession, failure, hasRole, json, readJson, writeAuth } from "../../../server/security.ts";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  try {
    const session = await currentSession(db(), auth(), request.headers); if (!session) return failure(401);
    if (!hasRole(session, "SELLER") || session.user.sellerBlockedAt) return failure(403);
    const id = z.uuid().safeParse(new URL(request.url).searchParams.get("listingId")); if (!id.success) return failure(404);
    if (!await db().businessListing.findFirst({ where: { id: id.data, sellerId: session.user.id } })) return failure(404);
    return json({ exclusions: await db().competitorExclusion.findMany({ where: { listingId: id.data }, take: 100, orderBy: { businessId: "asc" }, select: { businessId: true, excluded: true, version: true } }) });
  } catch { return failure(503); }
}
export async function POST(request: Request) {
  try {
    if (!allowedMutation(request)) return failure(403);
    if (!(await auth().api.authenticSessionCookie({ headers: request.headers })).authentic) return failure(401);
    const body = await readJson(request); if (body instanceof Response) return body;
    return await admitListing(() => writeAuth(async tx => {
      const session = await currentSession(tx, makeAuth(tx), request.headers); if (!session) return failure(401);
      if (!hasRole(session, "SELLER") || session.user.sellerBlockedAt || !fictionalTestContext(request.headers)) return failure(403);
      const parsed = z.strictObject({ listingId: z.uuid(), businessId: z.uuid(), excluded: z.boolean(), version: z.int().nonnegative() }).safeParse(body.value);
      if (!parsed.success) return failure(400);
      const v = parsed.data;
      const listing = await tx.businessListing.findFirst({ where: { id: v.listingId, sellerId: session.user.id, fictional: true } });
      if (!listing) return failure(404);
      if (!await tx.businessIdentity.findFirst({ where: { id: v.businessId, fictional: true } })) return failure(400);
      const old = await tx.competitorExclusion.findUnique({ where: { listingId_businessId: { listingId: v.listingId, businessId: v.businessId } } });
      if ((old?.version ?? 0) !== v.version) return failure(409);
      const row = old ? await tx.competitorExclusion.update({ where: { listingId_businessId: { listingId: v.listingId, businessId: v.businessId } }, data: { excluded: v.excluded, version: { increment: 1 } } })
        : await tx.competitorExclusion.create({ data: { listingId: v.listingId, businessId: v.businessId, excluded: v.excluded } });
      await audit(tx, v.excluded ? "COMPETITOR_EXCLUDED" : "COMPETITOR_EXCLUSION_REMOVED", session.user.id, `${v.listingId}:${v.businessId}:${row.version}`);
      return json({ businessId: row.businessId, excluded: row.excluded, version: row.version });
    }));
  } catch { return failure(503); }
}
