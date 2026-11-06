import { z } from "zod";

import { categories, regions, revenuePeriods } from "../../listing-options.ts";

const short = z.string().trim().max(100);
const notes = z.string().trim().max(300);

export const draftInput = z.object({
  category: z.enum(categories),
  region: z.enum(regions),
  askingPrice: z.int().min(500_000).max(5_000_000),
  revenue: z.int().min(0).max(2_147_483_647),
  revenuePeriod: z.enum(revenuePeriods),
  businessName: short.min(1),
  exactLocation: notes,
  contact: short,
  operations: notes.min(1),
  ownerInvolvement: notes,
  saleStructure: notes,
  obligations: notes,
  saleReason: notes,
  evidence: notes,
  suppliers: notes,
  customers: notes,
  ownerIdentity: short,
  liabilities: notes,
  contracts: notes,
});

export const idInput = z.uuid();
export const versionInput = z.object({ id: idInput, revision: z.int().min(1).max(2_147_483_647),
  mutationVersion: z.int().min(1).max(2_147_483_647) });
export const editInput = draftInput.extend(versionInput.shape);
export const approveInput = versionInput.extend({
  checklist: z.object({
    identifiers: z.literal(true),
    combination: z.literal(true),
    financialBands: z.literal(true),
  }),
  suppressCategory: z.boolean(),
  suppressRegion: z.boolean(),
  suppressRevenue: z.boolean(),
  residualRisk: notes.min(1),
});
export const rejectInput = versionInput.extend({ reason: notes.min(1) });

export const bands = {
  BELOW_5L: "Below ₹5L",
  FROM_5L: "₹5L–<₹10L",
  FROM_10L: "₹10L–<₹25L",
  FROM_25L: "₹25L–<₹50L",
  FROM_50L: "₹50L–<₹1Cr",
  FROM_1CR: "₹1Cr and above",
} as const;

export const priceBands = { ...bands, FROM_25L: "₹25L–₹50L" };

function band(amount: number): keyof typeof bands {
  if (amount < 500_000) return "BELOW_5L";
  if (amount < 1_000_000) return "FROM_5L";
  if (amount < 2_500_000) return "FROM_10L";
  if (amount < 5_000_000) return "FROM_25L";
  if (amount < 10_000_000) return "FROM_50L";
  return "FROM_1CR";
}

export function splitDraft({
  category, region, askingPrice, revenue, revenuePeriod, businessName, exactLocation, contact,
  operations, ownerInvolvement, saleStructure, obligations, saleReason, evidence, suppliers,
  customers, ownerIdentity, liabilities, contracts,
}: z.infer<typeof draftInput>) {
  return {
    candidate: {
      category, region,
      askingPriceBand: askingPrice >= 2_500_000 ? "FROM_25L" as const : band(askingPrice),
      revenueBand: band(revenue),
      revenuePeriod,
    },
    detail: {
      askingPrice, revenue, revenuePeriod, businessName, exactLocation, contact, operations,
      ownerInvolvement, saleStructure, obligations, saleReason, evidence, suppliers,
      customers, ownerIdentity, liabilities, contracts,
    },
  };
}
