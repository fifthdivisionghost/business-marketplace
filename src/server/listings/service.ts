import type { Prisma } from "../../generated/prisma/client.ts";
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

const row = { id: true, status: true, revision: true, saleStatus: true, fictional: true } as const;
const candidateFields = { category: true, region: true, askingPriceBand: true, revenueBand: true } as const;
const detailFields = {
  askingPrice: true, revenue: true, revenuePeriod: true, businessName: true, exactLocation: true,
  contact: true, operations: true, ownerInvolvement: true, saleStructure: true, obligations: true,
  saleReason: true, evidence: true, suppliers: true, customers: true, ownerIdentity: true,
  liabilities: true, contracts: true,
} as const;

export async function publicTeaser(id: string) {
  const teaser = await db().listingPublicTeaser.findFirst({
    where: { listingId: id, listing: { status: "PUBLISHED", seller: activeSeller }, review: { decision: "APPROVED" } },
    select: { ...candidateFields, listingId: true, listing: { select: { fictional: true } } },
  });
  if (!teaser) return failure(404);
  return json({
    id: teaser.listingId,
    status: "PUBLISHED",
    category: teaser.category,
    region: teaser.region,
    askingPriceBand: priceBands[teaser.askingPriceBand],
    revenueBand: teaser.revenueBand && bands[teaser.revenueBand],
    summary: "Operating business offered for sale. Asking price is indicative. Revenue is seller-reported and has not been independently verified.",
    fictional: teaser.listing.fictional,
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
        select: { revision: true, risk: { select: { suppressCategory: true, suppressRegion: true, suppressRevenue: true } } },
      },
    },
  });
  if (!listing) return failure(404);
  const { reviews, category, region, revenueBand, askingPriceBand, ...metadata } = listing;
  const latest = reviews[0];
  const risk = latest?.revision === listing.revision ? latest.risk : null;
  return json({
    ...metadata,
    category: risk?.suppressCategory ? null : category,
    region: risk?.suppressRegion ? null : region,
    askingPriceBand: priceBands[askingPriceBand],
    revenueBand: risk?.suppressRevenue ? null : bands[revenueBand],
  });
}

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
  const { id, revision } = input;
  const listing = await tx.businessListing.findFirst({
    where: { id, ...(admin ? { seller: activeSeller } : { sellerId: actorId }) },
    select: { ...row, ...candidateFields, sellerId: true },
  });
  if (!listing) return failure(404);
  if (admin && listing.sellerId === actorId) return failure(403);
  const allowed: readonly typeof listing.status[] = transitions[action];
  if (revision !== listing.revision || !allowed.includes(listing.status)) return failure(409);

  let update: Prisma.BusinessListingUpdateInput;
  switch (mutation.action) {
    case "edit": {
      const { candidate, detail } = splitDraft(mutation.input);
      update = { ...candidate, status: "DRAFT", revision: { increment: 1 }, detail: { update: detail } };
      break;
    }
    case "approve": {
      const { checklist, suppressCategory, suppressRegion, suppressRevenue, residualRisk } = mutation.input;
      await tx.listingReview.create({ data: {
        listingId: id, revision, reviewerId: actorId, decision: "APPROVED",
        risk: { create: { ...checklist, suppressCategory, suppressRegion, suppressRevenue, residualRisk } },
      } });
      update = { status: "APPROVED" };
      break;
    }
    case "reject":
      await tx.listingReview.create({ data: {
        listingId: id, revision, reviewerId: actorId, decision: "REJECTED", reason: mutation.input.reason,
      } });
      update = { status: "REJECTED" };
      break;
    case "publish": {
      const approval = await tx.teaserRiskReview.findFirst({
        where: { listingId: id, revision, review: { decision: "APPROVED" } },
        select: { suppressCategory: true, suppressRegion: true, suppressRevenue: true },
      });
      if (!approval) return failure(409);
      await tx.listingPublicTeaser.create({ data: {
        listingId: id, revision, askingPriceBand: listing.askingPriceBand,
        category: approval.suppressCategory ? null : listing.category,
        region: approval.suppressRegion ? null : listing.region,
        revenueBand: approval.suppressRevenue ? null : listing.revenueBand,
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
  const result = await tx.businessListing.update({ where: { id, revision }, data: update, select: row });
  await audit(tx, `LISTING_${action.toUpperCase()}`, actorId, id);
  return json(result);
}
