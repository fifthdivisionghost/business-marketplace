-- v1.3 platform acceptance is independent of approval. Retire the old string-consent constraint.
ALTER TABLE "BuyerApplication" DROP CONSTRAINT "BuyerApplication_expiry";
ALTER TABLE "BuyerApplication" ADD CONSTRAINT "BuyerApplication_expiry" CHECK (
  state <> 'APPROVED' OR ("expiresAt" IS NOT NULL AND "policyId" IS NOT NULL
  AND "approvedAt" IS NOT NULL AND "identityIntentReviewed" AND "affiliationsDeclared"
  AND ("applicantKind" <> 'ORGANIZATION' OR "organizationReviewed"))
);
