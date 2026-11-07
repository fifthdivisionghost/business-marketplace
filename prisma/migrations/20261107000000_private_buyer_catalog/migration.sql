-- CreateTable
CREATE TABLE "CatalogPolicy" (
    "id" TEXT NOT NULL,
    "fictionalOnly" BOOLEAN NOT NULL DEFAULT true,
    "active" BOOLEAN NOT NULL DEFAULT false,
    "terms" TEXT NOT NULL,

    CONSTRAINT "CatalogPolicy_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BuyerApplication" (
    "userId" TEXT NOT NULL,
    "intent" TEXT NOT NULL,
    "state" TEXT NOT NULL DEFAULT 'PENDING',
    "version" INTEGER NOT NULL DEFAULT 1,
    "policyId" TEXT,
    "acceptedTerms" TEXT,
    "expiresAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BuyerApplication_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "BuyerDecision" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "state" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "method" TEXT NOT NULL,
    "scope" TEXT NOT NULL DEFAULT 'STARTER_CATALOG',
    "policyId" TEXT,
    "expiresAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BuyerDecision_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "QualifiedProfile" (
    "id" TEXT NOT NULL,
    "listingId" TEXT NOT NULL,
    "sellerId" TEXT NOT NULL,
    "revision" INTEGER NOT NULL,
    "data" JSONB NOT NULL,
    "digest" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "QualifiedProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProfileConsent" (
    "profileId" TEXT NOT NULL,
    "sellerId" TEXT NOT NULL,
    "digest" TEXT NOT NULL,
    "terms" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProfileConsent_pkey" PRIMARY KEY ("profileId")
);

-- CreateTable
CREATE TABLE "ProfileDecision" (
    "profileId" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "approved" BOOLEAN NOT NULL,
    "reason" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProfileDecision_pkey" PRIMARY KEY ("profileId")
);

-- CreateTable
CREATE TABLE "ProfileWithdrawal" (
    "profileId" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProfileWithdrawal_pkey" PRIMARY KEY ("profileId")
);

-- CreateIndex
CREATE INDEX "BuyerDecision_userId_createdAt_idx" ON "BuyerDecision"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "QualifiedProfile_listingId_revision_idx" ON "QualifiedProfile"("listingId", "revision");

-- AddForeignKey
ALTER TABLE "BuyerApplication" ADD CONSTRAINT "BuyerApplication_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BuyerApplication" ADD CONSTRAINT "BuyerApplication_policyId_fkey" FOREIGN KEY ("policyId") REFERENCES "CatalogPolicy"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BuyerDecision" ADD CONSTRAINT "BuyerDecision_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BuyerDecision" ADD CONSTRAINT "BuyerDecision_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BuyerDecision" ADD CONSTRAINT "BuyerDecision_policyId_fkey" FOREIGN KEY ("policyId") REFERENCES "CatalogPolicy"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QualifiedProfile" ADD CONSTRAINT "QualifiedProfile_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "BusinessListing"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QualifiedProfile" ADD CONSTRAINT "QualifiedProfile_sellerId_fkey" FOREIGN KEY ("sellerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProfileConsent" ADD CONSTRAINT "ProfileConsent_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "QualifiedProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProfileDecision" ADD CONSTRAINT "ProfileDecision_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "QualifiedProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProfileDecision" ADD CONSTRAINT "ProfileDecision_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProfileWithdrawal" ADD CONSTRAINT "ProfileWithdrawal_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "QualifiedProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


ALTER TABLE "BuyerApplication" ADD CONSTRAINT "BuyerApplication_state" CHECK (state IN ('PENDING','APPROVED','REJECTED','REVOKED','EXPIRED'));
ALTER TABLE "BuyerApplication" ADD CONSTRAINT "BuyerApplication_expiry" CHECK (state <> 'APPROVED' OR ("expiresAt" IS NOT NULL AND "policyId" IS NOT NULL AND "acceptedTerms" IS NOT NULL));
REVOKE ALL ON "CatalogPolicy", "BuyerApplication", "BuyerDecision", "QualifiedProfile", "ProfileConsent", "ProfileDecision", "ProfileWithdrawal" FROM marketplace_app;
GRANT SELECT ON "CatalogPolicy" TO marketplace_app;
GRANT SELECT, INSERT, UPDATE ON "BuyerApplication" TO marketplace_app;
GRANT SELECT, INSERT ON "BuyerDecision", "QualifiedProfile", "ProfileConsent", "ProfileDecision", "ProfileWithdrawal" TO marketplace_app;
