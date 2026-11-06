import type { ListingBand, ListingCategory, ListingRegion, Prisma } from "../../generated/prisma/client.ts";
import { db } from "../db.ts";
import { audit, failure, json } from "../security.ts";
import { bands, priceBands, splitDraft } from "./fields.ts";
import type { approveInput, draftInput, editInput, rejectInput, versionInput } from "./fields.ts";
import type { z } from "zod";

type Tx = Prisma.TransactionClient;
const activeSeller = {
  suspendedAt: null,
  sellerBlockedAt: null,
  emailVerified: true,
  roles: { some: { role: "SELLER" } },
} satisfies Prisma.UserWhereInput;

const row = { id: true, status: true, revision: true, mutationVersion: true, saleStatus: true, fictional: true } as const;
const candidateFields = { category: true, region: true, askingPriceBand: true, revenueBand: true, revenuePeriod: true } as const;
const detailFields = {
  askingPrice: true, revenue: true, revenuePeriod: true, legacyRevenuePeriod: true, businessName: true, exactLocation: true,
  contact: true, operations: true, ownerInvolvement: true, saleStructure: true, obligations: true,
  saleReason: true, evidence: true, suppliers: true, customers: true, ownerIdentity: true,
  liabilities: true, contracts: true,
} as const;

export async function publicTeaser(id: string) {
  // One statement binds the published marker, current revision, approved snapshot and seller eligibility.
  const [teaser] = await db().$queryRaw<{
    listingId: string; category: ListingCategory | null; region: ListingRegion | null;
    askingPriceBand: ListingBand; revenueBand: ListingBand | null; revenuePeriod: "ANNUAL" | null;
    fictional: boolean;
  }[]>`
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
    WHERE t."listingId" = ${id} AND listing.status = 'PUBLISHED' AND review.decision = 'APPROVED' AND review."snapshotEligible"
      AND risk.identifiers AND risk.combination AND risk."financialBands"
      AND snapshot."publicAskingPriceBand" IS NOT NULL
      AND ((snapshot."publicRevenueBand" IS NULL AND snapshot."publicRevenuePeriod" IS NULL)
        OR (snapshot."publicRevenueBand" IS NOT NULL AND snapshot."candidateRevenuePeriod" = 'ANNUAL'
          AND snapshot."publicRevenuePeriod" = 'ANNUAL'
          AND snapshot."publicRevenueBand" = snapshot."candidateRevenueBand"))
      AND seller."suspendedAt" IS NULL AND seller."sellerBlockedAt" IS NULL AND seller."emailVerified"
  `;
  if (!teaser) return failure(404);
  return json({
    id: teaser.listingId,
    status: "PUBLISHED",
    category: teaser.category,
    region: teaser.region,
    askingPriceBand: priceBands[teaser.askingPriceBand],
    revenueBand: teaser.revenueBand && bands[teaser.revenueBand],
    revenuePeriod: teaser.revenuePeriod,
    summary: "Operating business offered for sale. Asking price is indicative. Any revenue shown covers a full year, is seller-reported and has not been independently verified.",
    fictional: teaser.fictional,
  });
}

export async function ownerListing(id: string, sellerId: string) {
  const listing = await db().businessListing.findFirst({
    where: { id, sellerId, seller: activeSeller },
    select: {
      ...row, category: true, region: true, detail: { select: detailFields },
      reviews: { where: { decision: "REJECTED" }, orderBy: { revision: "desc" }, take: 1,
        select: { revision: true, reason: true } },
    },
  });
  return listing ? json(listing) : failure(404);
}

export async function ownerListings(sellerId: string) {
  return json({ listings: await db().businessListing.findMany({
    where: { sellerId, seller: activeSeller }, orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: { ...row, category: true },
  }) });
}

export async function reviewListings(reviewerId: string) {
  return json({ listings: await db().businessListing.findMany({
    where: { sellerId: { not: reviewerId }, status: { in: ["SUBMITTED", "APPROVED", "PUBLISHED"] }, seller: activeSeller },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }], select: { ...row, category: true },
  }) });
}

export async function reviewListing(id: string, reviewerId: string) {
  const listing = await db().businessListing.findFirst({
    where: { id, sellerId: { not: reviewerId }, seller: activeSeller, status: { in: ["SUBMITTED", "APPROVED", "PUBLISHED"] } },
    select: {
      ...row, ...candidateFields,
      reviews: {
        where: { decision: "APPROVED" }, orderBy: { revision: "desc" }, take: 1,
        select: { revision: true, snapshot: { select: {
          publicCategory: true, publicRegion: true, publicAskingPriceBand: true, publicRevenueBand: true,
        } } },
      },
    },
  });
  if (!listing) return failure(404);
  const { reviews, category, region, revenueBand, askingPriceBand, revenuePeriod, ...metadata } = listing;
  const latest = reviews[0];
  const approved = latest?.revision === listing.revision ? latest.snapshot : null;
  const visibleRevenue = approved ? approved.publicRevenueBand : revenueBand;
  return json({
    ...metadata,
    category: approved ? approved.publicCategory : category,
    region: approved ? approved.publicRegion : region,
    askingPriceBand: priceBands[approved?.publicAskingPriceBand ?? askingPriceBand],
    revenueBand: visibleRevenue && bands[visibleRevenue],
    candidateRevenuePeriod: revenuePeriod,
  });
}

export async function reviewHistory(id: string, reviewerId: string) {
  const listing = await db().businessListing.findFirst({
    where: { id, sellerId: { not: reviewerId }, reviews: { some: {} } },
    select: {
      reviews: {
        orderBy: { revision: "desc" },
        select: {
          revision: true, reviewerId: true, decision: true, createdAt: true,
          risk: { select: {
            identifiers: true, combination: true, financialBands: true,
            suppressCategory: true, suppressRegion: true, suppressRevenue: true, residualRisk: true,
          } },
          snapshot: { select: snapshotFields },
        },
      },
    },
  });
  return listing ? json(listing) : failure(404);
}

const snapshotFields = {
  candidateCategory: true, candidateRegion: true, candidateAskingPriceBand: true,
  candidateRevenueBand: true, candidateRevenuePeriod: true, publicCategory: true,
  publicRegion: true, publicAskingPriceBand: true, publicRevenueBand: true, publicRevenuePeriod: true,
} as const;

export async function createListing(tx: Tx, sellerId: string, input: z.infer<typeof draftInput>) {
  const { candidate, detail } = splitDraft(input);
  const listing = await tx.businessListing.create({
    data: { ...candidate, sellerId, detail: { create: detail } }, select: row,
  });
  await audit(tx, "LISTING_CREATED", sellerId, listing.id);
  return json(listing, 201);
}

const transitions = {
  edit: ["DRAFT", "REJECTED", "APPROVED", "PUBLISHED"],
  submit: ["DRAFT"],
  archive: ["DRAFT", "SUBMITTED", "REJECTED", "APPROVED", "PUBLISHED", "SUSPENDED"],
  sold: ["PUBLISHED"],
  approve: ["SUBMITTED"],
  reject: ["SUBMITTED"],
  publish: ["APPROVED"],
  suspend: ["SUBMITTED", "APPROVED", "PUBLISHED"],
} as const satisfies Record<string, readonly Prisma.BusinessListingGetPayload<{ select: typeof row }>["status"][]>;

export type ListingMutation =
  | { action: "edit"; input: z.infer<typeof editInput> }
  | { action: "approve"; input: z.infer<typeof approveInput> }
  | { action: "reject"; input: z.infer<typeof rejectInput> }
  | { action: "submit" | "archive" | "sold" | "publish" | "suspend"; input: z.infer<typeof versionInput> };

export async function changeListing(tx: Tx, actorId: string, admin: boolean, mutation: ListingMutation) {
  const { action, input } = mutation;
  const { id, revision, mutationVersion } = input;
  const listing = await tx.businessListing.findFirst({
    where: { id, ...(admin ? { seller: activeSeller } : { sellerId: actorId }) },
    select: { ...row, ...candidateFields, sellerId: true },
  });
  if (!listing) return failure(404);
  if (admin && listing.sellerId === actorId) return failure(403);
  const allowed: readonly typeof listing.status[] = transitions[action];
  if (revision !== listing.revision || mutationVersion !== listing.mutationVersion || !allowed.includes(listing.status)) {
    return failure(409);
  }

  const approved = action === "publish" ? await tx.listingReviewSnapshot.findFirst({
    where: { listingId: id, revision, review: { decision: "APPROVED", snapshotEligible: true, risk: { isNot: null } } },
    select: { publicCategory: true, publicRegion: true, publicAskingPriceBand: true, publicRevenueBand: true },
  }) : null;
  if (action === "publish" && !approved?.publicAskingPriceBand) return failure(409);

  const claimed = await tx.businessListing.updateMany({
    where: { id, revision, mutationVersion, status: listing.status },
    data: { mutationVersion: { increment: 1 } },
  });
  if (claimed.count !== 1) return failure(409);

  const candidateSnapshot = {
    candidateCategory: listing.category,
    candidateRegion: listing.region,
    candidateAskingPriceBand: listing.askingPriceBand,
    candidateRevenueBand: listing.revenueBand,
    candidateRevenuePeriod: listing.revenuePeriod,
  };

  let update: Prisma.BusinessListingUpdateInput;
  switch (mutation.action) {
    case "edit": {
      const { candidate, detail } = splitDraft(mutation.input);
      update = { ...candidate, status: "DRAFT", revision: { increment: 1 }, detail: { update: detail } };
      break;
    }
    case "approve": {
      const { checklist, suppressCategory, suppressRegion, suppressRevenue, residualRisk } = mutation.input;
      const publicRevenue = !suppressRevenue && listing.revenuePeriod === "ANNUAL";
      await tx.listingReview.create({ data: {
        listingId: id, revision, reviewerId: actorId, decision: "APPROVED",
        snapshot: { create: {
          ...candidateSnapshot,
          publicCategory: suppressCategory ? null : listing.category,
          publicRegion: suppressRegion ? null : listing.region,
          publicAskingPriceBand: listing.askingPriceBand,
          publicRevenueBand: publicRevenue ? listing.revenueBand : null,
          publicRevenuePeriod: publicRevenue ? "ANNUAL" : null,
        } },
        risk: { create: { ...checklist, suppressCategory, suppressRegion, suppressRevenue, residualRisk } },
      } });
      update = { status: "APPROVED" };
      break;
    }
    case "reject":
      await tx.listingReview.create({ data: {
        listingId: id, revision, reviewerId: actorId, decision: "REJECTED", reason: mutation.input.reason,
        snapshot: { create: candidateSnapshot },
      } });
      update = { status: "REJECTED" };
      break;
    case "publish": {
      if (!approved?.publicAskingPriceBand) throw new Error("Missing approved projection");
      await tx.listingPublicTeaser.create({ data: {
        listingId: id, revision, askingPriceBand: approved.publicAskingPriceBand,
        category: approved.publicCategory, region: approved.publicRegion, revenueBand: approved.publicRevenueBand,
      } });
      update = { status: "PUBLISHED" };
      break;
    }
    case "submit":
      update = { status: "SUBMITTED" };
      break;
    case "suspend":
      update = { status: "SUSPENDED" };
      break;
    case "archive":
      update = { status: "ARCHIVED" };
      break;
    case "sold":
      update = { status: "ARCHIVED", saleStatus: "SOLD" };
      break;
  }

  if (listing.status === "PUBLISHED") await tx.listingPublicTeaser.deleteMany({ where: { listingId: id } });
  const result = await tx.businessListing.update({ where: { id }, data: update, select: row });
  await audit(tx, `LISTING_${action.toUpperCase()}`, actorId, id);
  return json(result);
}
