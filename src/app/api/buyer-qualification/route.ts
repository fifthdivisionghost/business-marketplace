import { z } from "zod";
import { affiliationsInput, applicationInput } from "../../../qualification-fields.ts";
import { auth, makeAuth } from "../../../server/auth.ts";
import { db } from "../../../server/db.ts";
import { currentAgreement, fictionalTestContext, sixCalendarMonths, verificationAdministrator } from "../../../server/buyer-qualification.ts";
import { admitListing } from "../../../server/listings/admission.ts";
import { allowedMutation, audit, currentSession, failure, hasRole, json, readJson, writeAuth } from "../../../server/security.ts";
export const dynamic = "force-dynamic";
const reviewInput = z.strictObject({
  action: z.enum(["screen", "decide"]), userId: z.string().min(1).max(100), version: z.int().positive(),
  status: z.enum(["APPROVED", "REJECTED", "REVOKED"]).optional(),
  reason: z.enum(["FICTIONAL_TEST", "INSUFFICIENT_EVIDENCE", "SECURITY_REVIEW", "APPLICANT_WITHDRAWAL"]),
  policyId: z.string().min(1).max(100).optional(),
  identityReviewed: z.boolean().optional(), intentReviewed: z.boolean().optional(), affiliationsReviewed: z.boolean().optional(),
  organizationReviewed: z.boolean().optional(), capacityReviewed: z.boolean().optional(), entryCapacityReviewed: z.boolean().optional(),
  capacityReference: z.string().regex(/^FICTIONAL_[A-Za-z0-9_-]{1,100}$/).optional(),
});
const acceptanceInput = z.strictObject({ action: z.literal("accept-terms"), policyId: z.string().min(1).max(100), agreementId: z.uuid(), hash: z.string().regex(/^[a-f0-9]{64}$/), accept: z.literal(true) });
const withdrawInput = z.strictObject({ action: z.literal("withdraw-terms"), acceptanceId: z.uuid() });
export async function GET(request: Request) {
  try {
    const session = await currentSession(db(), auth(), request.headers);
    if (!session) return failure(401);
    if (new URL(request.url).searchParams.get("queue") === "1") {
      if (!await verificationAdministrator(db(), session, request.headers)) return failure(403);
      return json({ applications: await db().buyerApplication.findMany({ take: 24, orderBy: { userId: "asc" }, select: {
        userId: true, intent: true, state: true, version: true, expiresAt: true, applicantKind: true, declaredBudget: true,
        affiliations: true, affiliationsDeclared: true, identityIntentReviewed: true, organizationReviewed: true,
      } }) });
    }
    const application = await db().buyerApplication.findUnique({ where: { userId: session.user.id }, select: {
      state: true, version: true, expiresAt: true, applicantKind: true, declaredBudget: true, affiliations: true,
    } });
    const policy = fictionalTestContext(request.headers) ? await db().catalogPolicy.findFirst({ where: { active: true, fictionalOnly: true }, orderBy: { id: "asc" }, select: { id: true } }) : null;
    const agreement = policy ? await currentAgreement(db(), policy.id) : null;
    const acceptances = agreement ? await db().platformAcceptance.findMany({ where: { userId: session.user.id, agreementId: agreement.id, revocation: null }, select: { id: true, hash: true, createdAt: true } }) : [];
    return json({ application: application && { ...application, state: application.state === "APPROVED" && application.expiresAt! <= new Date() ? "EXPIRED" : application.state }, policy, agreement, acceptances, realAdmissions: "DISABLED_LEGAL_EVIDENCE_AND_RELEASE_PENDING" });
  } catch { return failure(503); }
}
export async function POST(request: Request) {
  try {
    if (!allowedMutation(request)) return failure(403);
    if (!(await auth().api.authenticSessionCookie({ headers: request.headers })).authentic) return failure(401);
    const body = await readJson(request, 12000); if (body instanceof Response) return body;
    return await admitListing(() => writeAuth(async tx => {
      const session = await currentSession(tx, makeAuth(tx), request.headers); if (!session) return failure(401);
      const action = (body.value as { action?: unknown })?.action;
      if (["decide", "screen"].includes(String(action)) && !await verificationAdministrator(tx, session, request.headers)) return failure(403);
      if (action === "apply" || action === "renew") {
        if (!hasRole(session, "BUYER")) return failure(403);
        const parsed = applicationInput.safeParse(body.value); if (!parsed.success) return failure(400);
        const v = parsed.data;
        const old = await tx.buyerApplication.findUnique({ where: { userId: session.user.id } });
        if (old?.state === "PENDING" || (action === "apply" && old?.state === "APPROVED" && old.expiresAt! > new Date()) || (action === "renew" && !old)) return failure(409);
        const ids = [...new Set(v.affiliations.map(x => x.businessId))];
        if (await tx.businessIdentity.count({ where: { id: { in: ids }, fictional: true } }) !== ids.length) return failure(400);
        const data = { intent: v.intent, applicantKind: v.applicantKind, declaredBudget: v.declaredBudget, affiliations: v.affiliations,
          affiliationsDeclared: v.affiliationsDeclared, state: "PENDING", policyId: null, acceptedTerms: null, expiresAt: null, approvedAt: null, identityIntentReviewed: false, organizationReviewed: false };
        await tx.buyerApplication.upsert({ where: { userId: session.user.id }, create: { userId: session.user.id, ...data }, update: { ...data, version: { increment: 1 } } });
        await audit(tx, action === "renew" ? "BUYER_RENEWAL_REQUESTED" : "BUYER_APPLIED", session.user.id); return json({ state: "PENDING" });
      }
      if (action === "accept-terms") {
        const parsed = acceptanceInput.safeParse(body.value); if (!parsed.success) return failure(400);
        const v = parsed.data;
        const agreement = await currentAgreement(tx, v.policyId);
        if (!agreement || agreement.id !== v.agreementId || agreement.hash !== v.hash || !fictionalTestContext(request.headers) || !session.user.email.endsWith("@example.test") || !hasRole(session, "BUYER")) return failure(409);
        const existing = await tx.platformAcceptance.findFirst({ where: { userId: session.user.id, agreementId: agreement.id, hash: agreement.hash, revocation: null } });
        const acceptance = existing ?? await tx.platformAcceptance.create({ data: { userId: session.user.id, agreementId: agreement.id, hash: agreement.hash, sessionId: session.id } });
        if (!existing) await audit(tx, "PLATFORM_CONFIDENTIALITY_ACCEPTED", session.user.id, agreement.id);
        return json({ accepted: true, acceptanceId: acceptance.id });
      }
      if (action === "withdraw-terms") {
        const parsed = withdrawInput.safeParse(body.value); if (!parsed.success) return failure(400);
        const acceptance = await tx.platformAcceptance.findUnique({ where: { id: parsed.data.acceptanceId } });
        if (!acceptance || acceptance.userId !== session.user.id) return failure(404);
        await tx.platformAcceptanceRevocation.upsert({ where: { acceptanceId: acceptance.id }, create: { acceptanceId: acceptance.id, actorId: session.user.id }, update: {} });
        await audit(tx, "PLATFORM_CONFIDENTIALITY_WITHDRAWN", session.user.id, acceptance.agreementId); return json({ withdrawn: true });
      }
      const parsed = reviewInput.safeParse(body.value); if (!parsed.success) return failure(400);
      const v = parsed.data;
      if (v.userId === session.user.id) return failure(403);
      const application = await tx.buyerApplication.findUnique({ where: { userId: v.userId }, include: { user: { include: { roles: true } } } });
      if (!application || application.version !== v.version) return failure(409);
      if (v.action === "screen") {
        if ((application.applicantKind === "ORGANIZATION" && !affiliationsInput.parse(application.affiliations).some(x=>x.relationship === "REPRESENT")) || !fictionalTestContext(request.headers) || !application.user.email.endsWith("@example.test") || application.state !== "PENDING" || !application.affiliationsDeclared || !v.identityReviewed || !v.intentReviewed || !v.affiliationsReviewed || (application.applicantKind === "ORGANIZATION" && !v.organizationReviewed)) return failure(409);
        await tx.buyerApplication.update({ where: { userId: v.userId }, data: { identityIntentReviewed: true, organizationReviewed: application.applicantKind === "ORGANIZATION" && !!v.organizationReviewed, version: { increment: 1 } } });
        await tx.buyerDecision.create({ data: { userId: v.userId, actorId: session.user.id, version: v.version, state: "SCREENED", reason: v.reason, method: "FICTIONAL_IDENTITY_INTENT_AFFILIATION_REVIEW", applicantKind: application.applicantKind, declaredBudget: application.declaredBudget, affiliations: application.affiliations!, identityIntentReviewed: true, organizationReviewed: !!v.organizationReviewed } });
        await audit(tx, "BUYER_SCREENED", session.user.id, v.userId); return json({ screened: true });
      }
      if (!v.status) return failure(400);
      const approvedAt = new Date();
      if (v.status === "APPROVED") {
        const policy = v.policyId ? await tx.catalogPolicy.findUnique({ where: { id: v.policyId } }) : null;
        const reused = v.capacityReference && await tx.buyerDecision.count({ where: { userId: v.userId, state: "APPROVED", capacityReference: v.capacityReference } });
        if (application.state !== "PENDING" || !fictionalTestContext(request.headers) || !application.user.email.endsWith("@example.test")
          || application.user.suspendedAt || !application.user.emailVerified || !application.user.roles.some(r => r.role === "BUYER")
          || !policy?.active || !policy.fictionalOnly || !application.identityIntentReviewed || !application.affiliationsDeclared
          || (application.applicantKind === "ORGANIZATION" && !application.organizationReviewed)
          || !v.capacityReviewed || !v.entryCapacityReviewed || !v.capacityReference || !!reused) return failure(409);
      } else if (v.status === "REVOKED" ? application.state !== "APPROVED" : application.state !== "PENDING") return failure(409);
      const expiresAt = v.status === "APPROVED" ? sixCalendarMonths(approvedAt) : null;
      await tx.buyerApplication.update({ where: { userId: v.userId }, data: { state: v.status, approvedAt: v.status === "APPROVED" ? approvedAt : null, policyId: v.status === "APPROVED" ? v.policyId : application.policyId, expiresAt, version: { increment: 1 } } });
      await tx.buyerDecision.create({ data: { userId: v.userId, actorId: session.user.id, version: v.version, state: v.status, reason: v.reason, method: "FICTIONAL_MANUAL_CAPACITY_REVIEW", policyId: v.policyId ?? application.policyId, expiresAt, createdAt: approvedAt,
        capacityReference: v.capacityReference, capacityReviewed: !!v.capacityReviewed && !!v.entryCapacityReviewed, identityIntentReviewed: application.identityIntentReviewed, organizationReviewed: application.organizationReviewed, applicantKind: application.applicantKind, declaredBudget: application.declaredBudget, affiliations: application.affiliations! } });
      await audit(tx, `BUYER_${v.status}`, session.user.id, v.userId); return json({ state: v.status, expiresAt });
    }));
  } catch { return failure(503); }
}
