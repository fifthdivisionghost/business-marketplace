import { Prisma, type ListingBand, type ListingCategory, type ListingRegion } from "../../generated/prisma/client.ts";
import { db } from "../db.ts";
import { bands, priceBands } from "./fields.ts";

type PublicRow = {
  listingId: string; category: ListingCategory | null; region: ListingRegion | null;
  askingPriceBand: ListingBand; revenueBand: ListingBand | null; revenuePeriod: "ANNUAL" | null;
  fictional: boolean;
};

// Shared by single-teaser and discovery reads. No confidential table or candidate field
// is selected, filtered or sorted. Eligibility and projection are one DB statement.
export function publicRows(where: Prisma.Sql, suffix: Prisma.Sql = Prisma.empty) {
  return db().$queryRaw<PublicRow[]>(Prisma.sql`
    SELECT t."listingId", snapshot."publicCategory" AS category, snapshot."publicRegion" AS region,
      snapshot."publicAskingPriceBand" AS "askingPriceBand", snapshot."publicRevenueBand" AS "revenueBand",
      snapshot."publicRevenuePeriod" AS "revenuePeriod", listing.fictional
    FROM "ListingPublicTeaser" t
    JOIN "BusinessListing" listing ON listing.id = t."listingId" AND listing.revision = t.revision
    JOIN "ListingReview" review ON review."listingId" = t."listingId" AND review.revision = t.revision
    JOIN "TeaserRiskReview" risk ON risk."listingId" = t."listingId" AND risk.revision = t.revision
    JOIN "ListingReviewSnapshot" snapshot ON snapshot."listingId" = t."listingId" AND snapshot.revision = t.revision
    JOIN "User" seller ON seller.id = listing."sellerId"
    JOIN "UserRole" role ON role."userId" = seller.id AND role.role = 'SELLER'
    WHERE ${where} AND listing.status = 'PUBLISHED' AND review.decision = 'APPROVED' AND review."snapshotEligible"
      AND risk.identifiers AND risk.combination AND risk."financialBands"
      AND snapshot."publicAskingPriceBand" IS NOT NULL
      AND ((snapshot."publicRevenueBand" IS NULL AND snapshot."publicRevenuePeriod" IS NULL)
        OR (snapshot."publicRevenueBand" IS NOT NULL AND snapshot."candidateRevenuePeriod" = 'ANNUAL'
          AND snapshot."publicRevenuePeriod" = 'ANNUAL'
          AND snapshot."publicRevenueBand" = snapshot."candidateRevenueBand"))
      AND seller."suspendedAt" IS NULL AND seller."sellerBlockedAt" IS NULL AND seller."emailVerified"
    ${suffix}
  `);
}

export function publicDto(teaser: PublicRow) {
  return {
    id: teaser.listingId,
    status: "PUBLISHED" as const,
    category: teaser.category,
    region: teaser.region,
    askingPriceBand: priceBands[teaser.askingPriceBand],
    revenueBand: teaser.revenueBand && bands[teaser.revenueBand],
    revenuePeriod: teaser.revenuePeriod,
    summary: "Operating business offered for sale. Asking price is indicative. Any revenue shown covers a full year, is seller-reported and has not been independently verified.",
    fictional: teaser.fictional,
  };
}
