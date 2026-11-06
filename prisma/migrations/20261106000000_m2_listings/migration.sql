-- CreateEnum
CREATE TYPE "ListingSegment" AS ENUM ('STARTER');

-- CreateEnum
CREATE TYPE "ListingStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'APPROVED', 'REJECTED', 'PUBLISHED', 'SUSPENDED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "ListingSaleStatus" AS ENUM ('AVAILABLE', 'SOLD');

-- CreateEnum
CREATE TYPE "ListingCategory" AS ENUM ('RETAIL', 'SERVICES', 'MANUFACTURING', 'FOOD', 'OTHER');

-- CreateEnum
CREATE TYPE "ListingRegion" AS ENUM ('NORTH', 'SOUTH', 'EAST', 'WEST', 'CENTRAL', 'NORTHEAST');

-- CreateEnum
CREATE TYPE "ListingBand" AS ENUM ('BELOW_5L', 'FROM_5L', 'FROM_10L', 'FROM_25L', 'FROM_50L', 'FROM_1CR');

-- CreateEnum
CREATE TYPE "ListingReviewDecision" AS ENUM ('APPROVED', 'REJECTED');

-- CreateTable
CREATE TABLE "BusinessListing" (
    "id" TEXT NOT NULL,
    "sellerId" TEXT NOT NULL,
    "segment" "ListingSegment" NOT NULL DEFAULT 'STARTER',
    "status" "ListingStatus" NOT NULL DEFAULT 'DRAFT',
    "saleStatus" "ListingSaleStatus" NOT NULL DEFAULT 'AVAILABLE',
    "revision" INTEGER NOT NULL DEFAULT 1,
    "category" "ListingCategory" NOT NULL,
    "region" "ListingRegion" NOT NULL,
    "askingPriceBand" "ListingBand" NOT NULL,
    "revenueBand" "ListingBand" NOT NULL,
    "fictional" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BusinessListing_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ListingConfidentialDetail" (
    "listingId" TEXT NOT NULL,
    "askingPrice" INTEGER NOT NULL,
    "revenue" INTEGER NOT NULL,
    "revenuePeriod" TEXT NOT NULL,
    "businessName" TEXT NOT NULL,
    "exactLocation" TEXT NOT NULL,
    "contact" TEXT NOT NULL,
    "operations" TEXT NOT NULL,
    "ownerInvolvement" TEXT NOT NULL,
    "saleStructure" TEXT NOT NULL,
    "obligations" TEXT NOT NULL,
    "saleReason" TEXT NOT NULL,
    "evidence" TEXT NOT NULL,
    "suppliers" TEXT NOT NULL,
    "customers" TEXT NOT NULL,
    "ownerIdentity" TEXT NOT NULL,
    "liabilities" TEXT NOT NULL,
    "contracts" TEXT NOT NULL,

    CONSTRAINT "ListingConfidentialDetail_pkey" PRIMARY KEY ("listingId")
);

-- CreateTable
CREATE TABLE "ListingReview" (
    "listingId" TEXT NOT NULL,
    "revision" INTEGER NOT NULL,
    "reviewerId" TEXT NOT NULL,
    "decision" "ListingReviewDecision" NOT NULL,
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ListingReview_pkey" PRIMARY KEY ("listingId","revision")
);

-- CreateTable
CREATE TABLE "TeaserRiskReview" (
    "listingId" TEXT NOT NULL,
    "revision" INTEGER NOT NULL,
    "identifiers" BOOLEAN NOT NULL,
    "combination" BOOLEAN NOT NULL,
    "financialBands" BOOLEAN NOT NULL,
    "suppressCategory" BOOLEAN NOT NULL,
    "suppressRegion" BOOLEAN NOT NULL,
    "suppressRevenue" BOOLEAN NOT NULL,
    "residualRisk" TEXT NOT NULL,

    CONSTRAINT "TeaserRiskReview_pkey" PRIMARY KEY ("listingId","revision")
);

-- CreateTable
CREATE TABLE "ListingPublicTeaser" (
    "listingId" TEXT NOT NULL,
    "revision" INTEGER NOT NULL,
    "category" "ListingCategory",
    "region" "ListingRegion",
    "askingPriceBand" "ListingBand" NOT NULL,
    "revenueBand" "ListingBand",

    CONSTRAINT "ListingPublicTeaser_pkey" PRIMARY KEY ("listingId")
);

-- CreateIndex
CREATE INDEX "BusinessListing_sellerId_createdAt_idx" ON "BusinessListing"("sellerId", "createdAt");

-- CreateIndex
CREATE INDEX "BusinessListing_status_createdAt_idx" ON "BusinessListing"("status", "createdAt");

-- CreateIndex
CREATE INDEX "ListingReview_reviewerId_idx" ON "ListingReview"("reviewerId");

-- CreateIndex
CREATE UNIQUE INDEX "ListingPublicTeaser_listingId_revision_key" ON "ListingPublicTeaser"("listingId", "revision");

-- AddForeignKey
ALTER TABLE "BusinessListing" ADD CONSTRAINT "BusinessListing_sellerId_fkey" FOREIGN KEY ("sellerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ListingConfidentialDetail" ADD CONSTRAINT "ListingConfidentialDetail_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "BusinessListing"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ListingReview" ADD CONSTRAINT "ListingReview_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "BusinessListing"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ListingReview" ADD CONSTRAINT "ListingReview_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeaserRiskReview" ADD CONSTRAINT "TeaserRiskReview_listingId_revision_fkey" FOREIGN KEY ("listingId", "revision") REFERENCES "ListingReview"("listingId", "revision") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ListingPublicTeaser" ADD CONSTRAINT "ListingPublicTeaser_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "BusinessListing"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ListingPublicTeaser" ADD CONSTRAINT "ListingPublicTeaser_listingId_revision_fkey" FOREIGN KEY ("listingId", "revision") REFERENCES "ListingReview"("listingId", "revision") ON DELETE RESTRICT ON UPDATE CASCADE;


ALTER TABLE "BusinessListing" ADD CONSTRAINT "BusinessListing_revision_check" CHECK ("revision" >= 1),
    ADD CONSTRAINT "BusinessListing_sold_check" CHECK ("saleStatus" <> 'SOLD' OR "status" = 'ARCHIVED');
ALTER TABLE "ListingConfidentialDetail" ADD CONSTRAINT "ListingConfidentialDetail_starter_price_check"
    CHECK ("askingPrice" BETWEEN 500000 AND 5000000 AND "revenue" >= 0);
ALTER TABLE "ListingReview" ADD CONSTRAINT "ListingReview_reason_check"
    CHECK (("decision" = 'REJECTED') = ("reason" IS NOT NULL));
ALTER TABLE "TeaserRiskReview" ADD CONSTRAINT "TeaserRiskReview_checklist_check"
    CHECK ("identifiers" AND "combination" AND "financialBands" AND length(trim("residualRisk")) > 0);

GRANT SELECT, INSERT ON "BusinessListing", "ListingConfidentialDetail", "ListingReview",
    "TeaserRiskReview", "ListingPublicTeaser" TO marketplace_app;
GRANT UPDATE ("status", "saleStatus", "revision", "category", "region", "askingPriceBand", "revenueBand", "updatedAt")
    ON "BusinessListing" TO marketplace_app;
GRANT UPDATE ("askingPrice", "revenue", "revenuePeriod", "businessName", "exactLocation", "contact", "operations",
    "ownerInvolvement", "saleStructure", "obligations", "saleReason", "evidence", "suppliers", "customers",
    "ownerIdentity", "liabilities", "contracts") ON "ListingConfidentialDetail" TO marketplace_app;
GRANT DELETE ON "ListingPublicTeaser" TO marketplace_app;
