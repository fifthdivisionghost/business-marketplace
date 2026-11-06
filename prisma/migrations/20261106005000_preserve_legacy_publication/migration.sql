-- Intentionally ordered before the existing destructive migration for pending upgrades.
-- On databases where that migration already ran, only surviving rows can be captured.
CREATE TABLE "LegacyListingPublication" (
  "listingId" TEXT NOT NULL,
  "revision" INTEGER NOT NULL,
  "category" "ListingCategory",
  "region" "ListingRegion",
  "askingPriceBand" "ListingBand" NOT NULL,
  "revenueBand" "ListingBand",
  "provenance" TEXT NOT NULL DEFAULT 'LEGACY_PUBLIC_PROJECTION',
  "candidateValues" JSONB,
  "revenuePeriod" TEXT,
  "capturedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "LegacyListingPublication_pkey" PRIMARY KEY ("listingId", "revision")
);
INSERT INTO "LegacyListingPublication" ("listingId", revision, category, region, "askingPriceBand", "revenueBand")
SELECT "listingId", revision, category, region, "askingPriceBand", "revenueBand" FROM "ListingPublicTeaser";
GRANT SELECT ON "LegacyListingPublication" TO marketplace_app;
