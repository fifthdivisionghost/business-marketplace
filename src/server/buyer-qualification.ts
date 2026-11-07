import type { Prisma } from "../generated/prisma/client.ts";
import { makeAuth } from "./auth.ts";
import { currentSession, hasRole, localAdminRequest } from "./security.ts";

// Explicit fail-closed bridge while real eligibility, confidentiality and
// retention policy is pending. No environment flag can enable real admissions.
export function fictionalTestContext(headers: Headers) {
  const url = new URL(process.env.DATABASE_URL ?? "postgresql://invalid/invalid");
  return localAdminRequest(headers) && url.hostname === "127.0.0.1" && url.pathname === "/marketplace_m1_test";
}
export async function qualifiedSession(tx: Prisma.TransactionClient, headers: Headers) {
  const session = await currentSession(tx, makeAuth(tx), headers);
  if (!session || !hasRole(session, "BUYER")) return null;
  const approval = await tx.buyerApplication.findUnique({where:{userId:session.user.id},include:{policy:true}});
  if (!approval || approval.state !== "APPROVED" || !approval.expiresAt || approval.expiresAt <= new Date()
    || !approval.policy?.active || !approval.policy.fictionalOnly || approval.acceptedTerms !== approval.policy.terms
    || !fictionalTestContext(headers) || !session.user.email.endsWith("@example.test")) return null;
  const decision = await tx.buyerDecision.findFirst({where:{userId:session.user.id},orderBy:{version:"desc"}});
  if (!decision || decision.state !== "APPROVED" || decision.scope !== "STARTER_CATALOG"
    || decision.policyId !== approval.policyId || decision.actorId === session.user.id) return null;
  return session;
}
