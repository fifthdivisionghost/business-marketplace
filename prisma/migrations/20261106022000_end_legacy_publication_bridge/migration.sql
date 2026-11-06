-- The legacy capture trigger is a migration-only bridge, not a permanent audit path.
-- After the two legacy review resets, future publications must not enter legacy history.
BEGIN;

DROP TRIGGER IF EXISTS "ListingPublicTeaser_archive_bridge"
ON public."ListingPublicTeaser";

DROP FUNCTION IF EXISTS public.archive_legacy_public_teaser();

COMMIT;
