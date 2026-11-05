BEGIN;

CREATE TABLE "ConsumedTotp" (
    "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "digest" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ConsumedTotp_pkey" PRIMARY KEY ("userId", "digest")
);
CREATE INDEX "ConsumedTotp_expiresAt_idx" ON "ConsumedTotp"("expiresAt");

INSERT INTO "ConsumedTotp" ("userId", "digest", "expiresAt")
SELECT "userId", "lastTotpDigest", "lastTotpAt" + INTERVAL '90 seconds'
FROM "MfaBudget"
WHERE "lastTotpDigest" IS NOT NULL AND "lastTotpAt" IS NOT NULL
  AND "lastTotpAt" + INTERVAL '90 seconds' > CURRENT_TIMESTAMP;
ALTER TABLE "MfaBudget" DROP COLUMN "lastTotpDigest", DROP COLUMN "lastTotpAt";

CREATE TABLE "SignInIntent" (
    "tokenDigest" TEXT NOT NULL,
    "browserDigest" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "SignInIntent_pkey" PRIMARY KEY ("tokenDigest")
);
CREATE INDEX "SignInIntent_email_idx" ON "SignInIntent"("email");
CREATE INDEX "SignInIntent_expiresAt_idx" ON "SignInIntent"("expiresAt");

GRANT SELECT, INSERT, DELETE ON "ConsumedTotp", "SignInIntent" TO marketplace_app;

-- An already elevated bearer from the old implementation may have been copied.
DELETE FROM "Session" WHERE "userId" IN (SELECT "userId" FROM "UserRole" WHERE "role" = 'ADMIN');

COMMIT;
