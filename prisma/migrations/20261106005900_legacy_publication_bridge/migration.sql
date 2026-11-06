-- Bridge previously applied 05000 and 10000 migrations without rewriting either.
-- This migration must execute before 10000 on any pending upgrade.
-- Already-deleted projections cannot be recovered without a backup.
BEGIN;

-- Prevent inserts/deletes between the final capture and trigger installation.
LOCK TABLE public."ListingPublicTeaser" IN SHARE ROW EXCLUSIVE MODE;

-- Capture all current public values, including rows created after 05000.
INSERT INTO public."LegacyListingPublication"
    ("listingId", "revision", "category", "region", "askingPriceBand", "revenueBand")
SELECT "listingId", "revision", "category", "region", "askingPriceBand", "revenueBand"
FROM public."ListingPublicTeaser"
ON CONFLICT ("listingId", "revision") DO UPDATE
  SET "category" = EXCLUDED."category",
      "region" = EXCLUDED."region",
      "askingPriceBand" = EXCLUDED."askingPriceBand",
      "revenueBand" = EXCLUDED."revenueBand";

-- The migration owner writes the restricted archive on behalf of runtime writers.
CREATE FUNCTION public.archive_legacy_public_teaser()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public AS $$
DECLARE
  source_row RECORD;
BEGIN
  IF TG_OP = 'DELETE' THEN
    source_row := OLD;
  ELSE
    source_row := NEW;
  END IF;

  INSERT INTO public."LegacyListingPublication"
      ("listingId", "revision", "category", "region", "askingPriceBand", "revenueBand")
  VALUES
      (source_row."listingId", source_row."revision", source_row."category",
       source_row."region", source_row."askingPriceBand", source_row."revenueBand")
  ON CONFLICT ("listingId", "revision") DO UPDATE
    SET "category" = EXCLUDED."category",
        "region" = EXCLUDED."region",
        "askingPriceBand" = EXCLUDED."askingPriceBand",
        "revenueBand" = EXCLUDED."revenueBand";
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END
$$;

REVOKE ALL ON FUNCTION public.archive_legacy_public_teaser() FROM PUBLIC;
CREATE TRIGGER "ListingPublicTeaser_archive_bridge"
AFTER INSERT OR UPDATE OR DELETE ON public."ListingPublicTeaser"
FOR EACH ROW EXECUTE FUNCTION public.archive_legacy_public_teaser();

COMMIT;
