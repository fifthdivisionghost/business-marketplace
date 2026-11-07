import { createHash } from "node:crypto";
import type { Prisma } from "../generated/prisma/client.ts";
import { affiliationsInput } from "../qualification-fields.ts";
import { makeAuth } from "./auth.ts";
import { currentSession, hasAdminProof, hasRole, localAdminRequest, type CurrentSession } from "./security.ts";

export function fictionalTestContext(headers: Headers) {
  const url = new URL(process.env.DATABASE_URL ?? "postgresql://invalid/invalid");
  return localAdminRequest(headers) && url.hostname === "127.0.0.1" && url.pathname === "/marketplace_m1_test";
}
// Calendar arithmetic in UTC, preserving time and clamping to the target month's last day.
export function sixCalendarMonths(from: Date) {
  const result = new Date(from);
  const day = result.getUTCDate();
  result.setUTCDate(1);
  result.setUTCMonth(result.getUTCMonth() + 6);
  const last = new Date(Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0)).getUTCDate();
  result.setUTCDate(Math.min(day, last));
  return result;
}
export const agreementHash = (content: string) => createHash("sha256").update(content, "utf8").digest("hex");
export async function verificationAdministrator(tx: Prisma.TransactionClient, session: CurrentSession, headers: Headers) {
  return localAdminRequest(headers) && hasAdminProof(session)
    && !!(await tx.verificationAdministrator.findUnique({ where: { userId: session.user.id } }))?.active;
}
export async function currentAgreement(tx: Prisma.TransactionClient, policyId: string) {
  const policy = await tx.catalogPolicy.findUnique({ where: { id: policyId }, include: { agreement: true } });
  const agreement = policy?.agreement;
  if (!policy?.active || !policy.fictionalOnly || !agreement?.fictionalOnly || agreement.hash !== agreementHash(agreement.content)) return null;
  return agreement;
}
export async function qualifiedSession(tx: Prisma.TransactionClient, headers: Headers) {
  const session = await currentSession(tx, makeAuth(tx), headers);
  if (!session || !hasRole(session, "BUYER") || !fictionalTestContext(headers) || !session.user.email.endsWith("@example.test")) return null;
  const approval = await tx.buyerApplication.findUnique({ where: { userId: session.user.id } });
  if (!approval || approval.state !== "APPROVED" || !approval.expiresAt || approval.expiresAt <= new Date() || !approval.approvedAt
    || !approval.policyId || !approval.affiliationsDeclared || !approval.identityIntentReviewed
    || (approval.applicantKind === "ORGANIZATION" && !approval.organizationReviewed)) return null;
  const decision = await tx.buyerDecision.findFirst({ where: { userId: session.user.id }, orderBy: { version: "desc" } });
  if (!decision || decision.state !== "APPROVED" || decision.scope !== "STARTER_CATALOG"
    || decision.policyId !== approval.policyId || decision.actorId === session.user.id || !decision.capacityReviewed || !decision.identityIntentReviewed
    || decision.createdAt.getTime() !== approval.approvedAt.getTime()
    || decision.expiresAt?.getTime() !== approval.expiresAt.getTime()
    || sixCalendarMonths(decision.createdAt).getTime() !== approval.expiresAt.getTime()
    || !decision.capacityReference || decision.version !== approval.version - 1
    || decision.applicantKind !== approval.applicantKind || decision.declaredBudget !== approval.declaredBudget
    || JSON.stringify(decision.affiliations) !== JSON.stringify(approval.affiliations)) return null;
  const agreement = await currentAgreement(tx, approval.policyId);
  if (!agreement) return null;
  const acceptance = await tx.platformAcceptance.findFirst({ where: {
    userId: session.user.id, agreementId: agreement.id, hash: agreement.hash, revocation: null,
  } });
  if (!acceptance) return null;
  const affiliations = affiliationsInput.safeParse(approval.affiliations);
  if (!affiliations.success) return null;
  return { ...session, affiliationIds: affiliations.data.map(x => x.businessId) };
}
