-- Harden new inserts while retaining old contradictory rows for audit.
-- Already-applied migrations are intentionally unchanged.
BEGIN;

ALTER TABLE public."ListingReviewSnapshot"
ADD CONSTRAINT "ListingReviewSnapshot_revenue_band_consistency_check"
CHECK (
  ("publicRevenueBand" IS NULL AND "publicRevenuePeriod" IS NULL)
  OR (
    "publicRevenueBand" IS NOT NULL
    AND "publicRevenuePeriod" = 'ANNUAL'
    AND "candidateRevenuePeriod" = 'ANNUAL'
    AND "publicRevenueBand" = "candidateRevenueBand"
  )
) NOT VALID;

CREATE OR REPLACE FUNCTION public.guard_snapshot_review()
RETURNS trigger LANGUAGE plpgsql
SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public."ListingReview"
    WHERE "listingId" = NEW."listingId"
      AND revision = NEW.revision
      AND "snapshotEligible" = true
  ) THEN
    RAISE EXCEPTION 'Fresh review required';
  END IF;
  RETURN NEW;
END
$$;

COMMIT;
