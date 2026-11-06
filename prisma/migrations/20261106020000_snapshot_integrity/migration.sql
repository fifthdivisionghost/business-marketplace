ALTER TABLE "ListingReview" ADD COLUMN "snapshotEligible" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "ListingReview" ALTER COLUMN "snapshotEligible" SET DEFAULT true;

-- Existing rows may be contradictory. Keep evidence, but exclude all pre-upgrade
-- decisions from future publication and enforce consistency for every new row.
ALTER TABLE "ListingReviewSnapshot" ADD CONSTRAINT "ListingReviewSnapshot_candidate_period_check"
CHECK (("publicRevenueBand" IS NULL AND "publicRevenuePeriod" IS NULL)
  OR ("publicRevenueBand" IS NOT NULL AND "publicRevenuePeriod" IS NOT DISTINCT FROM 'ANNUAL'
    AND "candidateRevenuePeriod" = 'ANNUAL')) NOT VALID;

CREATE FUNCTION guard_snapshot_review() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM "ListingReview"
    WHERE "listingId" = NEW."listingId" AND revision = NEW.revision AND "snapshotEligible"
  ) THEN
    RAISE EXCEPTION 'Fresh review required';
  END IF;
  RETURN NEW;
END
$$;
CREATE TRIGGER "ListingReviewSnapshot_guard"
BEFORE INSERT ON "ListingReviewSnapshot"
FOR EACH ROW EXECUTE FUNCTION guard_snapshot_review();

-- Preserve any surviving projection before withdrawing pre-upgrade approvals.
INSERT INTO "LegacyListingPublication" ("listingId", revision, category, region, "askingPriceBand", "revenueBand")
SELECT "listingId", revision, category, region, "askingPriceBand", "revenueBand" FROM "ListingPublicTeaser"
ON CONFLICT DO NOTHING;
DELETE FROM "ListingPublicTeaser";
WITH reset AS (
  UPDATE "BusinessListing" SET status = 'DRAFT', revision = revision + 1,
    "mutationVersion" = "mutationVersion" + 1, "updatedAt" = CURRENT_TIMESTAMP
  WHERE status IN ('APPROVED', 'PUBLISHED') RETURNING id
)
INSERT INTO "AuditEvent" (id, kind, "actorId", "subjectId")
SELECT gen_random_uuid()::text, 'LISTING_INTEGRITY_RESET', 'migration:snapshot-integrity', id FROM reset;
