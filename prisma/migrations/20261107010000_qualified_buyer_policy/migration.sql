-- AlterTable
ALTER TABLE "CatalogPolicy" ADD COLUMN     "agreementId" TEXT;

-- AlterTable
ALTER TABLE "BuyerApplication" ADD COLUMN     "affiliations" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN     "affiliationsDeclared" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "applicantKind" TEXT NOT NULL DEFAULT 'INDIVIDUAL',
ADD COLUMN     "approvedAt" TIMESTAMP(3),
ADD COLUMN     "declaredBudget" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "identityIntentReviewed" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "organizationReviewed" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "BuyerDecision" ADD COLUMN     "affiliations" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN     "affiliationsDeclared" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "applicantKind" TEXT NOT NULL DEFAULT 'INDIVIDUAL',
ADD COLUMN     "capacityReference" TEXT,
ADD COLUMN     "capacityReviewed" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "declaredBudget" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "identityIntentReviewed" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "organizationReviewed" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "PlatformAgreement" (
    "id" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "hash" TEXT NOT NULL,
    "fictionalOnly" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PlatformAgreement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlatformAcceptance" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "agreementId" TEXT NOT NULL,
    "hash" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "method" TEXT NOT NULL DEFAULT 'EXPLICIT_POST',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PlatformAcceptance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlatformAcceptanceRevocation" (
    "acceptanceId" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PlatformAcceptanceRevocation_pkey" PRIMARY KEY ("acceptanceId")
);

-- CreateTable
CREATE TABLE "VerificationAdministrator" (
    "userId" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "VerificationAdministrator_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "BusinessIdentity" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "fictional" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "BusinessIdentity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CompetitorExclusion" (
    "listingId" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "excluded" BOOLEAN NOT NULL DEFAULT true,
    "version" INTEGER NOT NULL DEFAULT 1,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CompetitorExclusion_pkey" PRIMARY KEY ("listingId","businessId")
);

-- CreateIndex
CREATE UNIQUE INDEX "PlatformAgreement_version_key" ON "PlatformAgreement"("version");

-- CreateIndex
CREATE INDEX "PlatformAcceptance_userId_agreementId_idx" ON "PlatformAcceptance"("userId", "agreementId");

-- CreateIndex
CREATE UNIQUE INDEX "BusinessIdentity_name_key" ON "BusinessIdentity"("name");

-- AddForeignKey
ALTER TABLE "CatalogPolicy" ADD CONSTRAINT "CatalogPolicy_agreementId_fkey" FOREIGN KEY ("agreementId") REFERENCES "PlatformAgreement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlatformAcceptance" ADD CONSTRAINT "PlatformAcceptance_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlatformAcceptance" ADD CONSTRAINT "PlatformAcceptance_agreementId_fkey" FOREIGN KEY ("agreementId") REFERENCES "PlatformAgreement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlatformAcceptanceRevocation" ADD CONSTRAINT "PlatformAcceptanceRevocation_acceptanceId_fkey" FOREIGN KEY ("acceptanceId") REFERENCES "PlatformAcceptance"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VerificationAdministrator" ADD CONSTRAINT "VerificationAdministrator_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CompetitorExclusion" ADD CONSTRAINT "CompetitorExclusion_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "BusinessListing"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CompetitorExclusion" ADD CONSTRAINT "CompetitorExclusion_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "BusinessIdentity"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Old application-string consent and arbitrary expiry cannot authorize v1.3 browsing.
UPDATE "BuyerApplication" SET state='PENDING', "expiresAt"=NULL, "approvedAt"=NULL,
  "identityIntentReviewed"=false, "organizationReviewed"=false, version=version+1
WHERE state='APPROVED';
REVOKE ALL ON "PlatformAgreement", "PlatformAcceptance", "PlatformAcceptanceRevocation", "VerificationAdministrator", "BusinessIdentity", "CompetitorExclusion" FROM marketplace_app;
GRANT SELECT ON "PlatformAgreement", "VerificationAdministrator", "BusinessIdentity" TO marketplace_app;
GRANT SELECT, INSERT ON "PlatformAcceptance", "PlatformAcceptanceRevocation" TO marketplace_app;
GRANT SELECT, INSERT, UPDATE ON "CompetitorExclusion" TO marketplace_app;
ALTER TABLE "BuyerApplication" ADD CONSTRAINT "BuyerApplication_kind" CHECK ("applicantKind" IN ('INDIVIDUAL','ORGANIZATION'));
ALTER TABLE "BuyerApplication" ADD CONSTRAINT "BuyerApplication_budget" CHECK ("declaredBudget">=0);
-- Owner and runtime roles must create a new agreement, never rewrite an accepted artifact.
CREATE FUNCTION immutable_platform_agreement() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'Platform agreements are immutable'; END; $$;
CREATE TRIGGER "PlatformAgreement_immutable" BEFORE UPDATE OR DELETE ON "PlatformAgreement"
FOR EACH ROW EXECUTE FUNCTION immutable_platform_agreement();
