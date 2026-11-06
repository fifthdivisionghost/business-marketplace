BEGIN;

-- Drain in-flight authentication writes before starting the exclusion window.
SELECT pg_advisory_xact_lock(825966, 1);

CREATE FUNCTION enforce_totp_upgrade_window() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF NEW.method = 'totp' AND clock_timestamp() < TG_ARGV[0]::timestamptz THEN
        RAISE EXCEPTION 'TOTP verification is temporarily unavailable during upgrade';
    END IF;
    RETURN NEW;
END
$$;

DO $$
BEGIN
    -- A clean install has no existing factor or legacy codes to expire.
    IF EXISTS (SELECT 1 FROM "TwoFactor" WHERE verified) THEN
        -- Embed the database-clock cutoff in the trigger so every app process,
        -- including the previous revision, shares the same write barrier.
        EXECUTE format(
            'CREATE TRIGGER "MfaProof_totp_upgrade_window" BEFORE INSERT OR UPDATE ON "MfaProof"
             FOR EACH ROW EXECUTE FUNCTION enforce_totp_upgrade_window(%L)',
            clock_timestamp() + INTERVAL '90 seconds'
        );
    END IF;
END
$$;

-- Also invalidate sessions on databases that already ran the earlier remediation.
DELETE FROM "Session" WHERE "userId" IN (SELECT "userId" FROM "UserRole" WHERE "role" = 'ADMIN');

COMMIT;
