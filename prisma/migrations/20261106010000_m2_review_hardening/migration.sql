CREATE TYPE "ListingRevenuePeriod" AS ENUM ('ANNUAL', 'MONTHLY', 'PARTIAL', 'LEGACY_UNCLASSIFIED');

ALTER TABLE "BusinessListing"
    ADD COLUMN "mutationVersion" INTEGER NOT NULL DEFAULT 1,
    ADD COLUMN "revenuePeriod" "ListingRevenuePeriod" NOT NULL DEFAULT 'LEGACY_UNCLASSIFIED',
    ADD CONSTRAINT "BusinessListing_mutation_version_check" CHECK ("mutationVersion" >= 1);

-- Preserve legacy text privately without inferring a period from free text.
ALTER TABLE "ListingConfidentialDetail" RENAME COLUMN "revenuePeriod" TO "legacyRevenuePeriod";
ALTER TABLE "ListingConfidentialDetail" ALTER COLUMN "legacyRevenuePeriod" DROP NOT NULL,
    ADD COLUMN "revenuePeriod" "ListingRevenuePeriod" NOT NULL DEFAULT 'LEGACY_UNCLASSIFIED';

CREATE TABLE "ListingReviewSnapshot" (
    "listingId" TEXT NOT NULL,
    "revision" INTEGER NOT NULL,
    "candidateCategory" "ListingCategory" NOT NULL,
    "candidateRegion" "ListingRegion" NOT NULL,
    "candidateAskingPriceBand" "ListingBand" NOT NULL,
    "candidateRevenueBand" "ListingBand" NOT NULL,
    "candidateRevenuePeriod" "ListingRevenuePeriod" NOT NULL,
    "publicCategory" "ListingCategory",
    "publicRegion" "ListingRegion",
    "publicAskingPriceBand" "ListingBand",
    "publicRevenueBand" "ListingBand",
    "publicRevenuePeriod" "ListingRevenuePeriod",
    CONSTRAINT "ListingReviewSnapshot_pkey" PRIMARY KEY ("listingId", "revision"),
    CONSTRAINT "ListingReviewSnapshot_listingId_revision_fkey" FOREIGN KEY ("listingId", "revision")
        REFERENCES "ListingReview"("listingId", "revision") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "ListingReviewSnapshot_period_check" CHECK (
        ("publicRevenueBand" IS NULL AND "publicRevenuePeriod" IS NULL)
        OR ("publicRevenueBand" IS NOT NULL AND "publicRevenuePeriod" IS NOT DISTINCT FROM 'ANNUAL')
    )
);

-- Earlier approvals cannot establish the exact new projection. Require fresh review.
DELETE FROM "ListingPublicTeaser";
WITH reset AS (
    UPDATE "BusinessListing"
    SET "status" = 'DRAFT', "revision" = "revision" + 1,
        "mutationVersion" = "mutationVersion" + 1, "updatedAt" = CURRENT_TIMESTAMP
    WHERE "status" IN ('APPROVED', 'PUBLISHED')
    RETURNING "id"
)
INSERT INTO "AuditEvent" ("id", "kind", "actorId", "subjectId")
SELECT gen_random_uuid()::text, 'LISTING_REVIEW_RESET', 'migration:m2-review-hardening', "id" FROM reset;

GRANT UPDATE ("mutationVersion", "revenuePeriod") ON "BusinessListing" TO marketplace_app;
GRANT UPDATE ("revenuePeriod") ON "ListingConfidentialDetail" TO marketplace_app;
REVOKE UPDATE ("legacyRevenuePeriod") ON "ListingConfidentialDetail" FROM marketplace_app;
GRANT SELECT, INSERT ON "ListingReviewSnapshot" TO marketplace_app;
