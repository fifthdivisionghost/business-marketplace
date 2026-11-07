import { z } from "zod";
export const affiliationsInput = z.array(z.strictObject({
  businessId: z.uuid(), relationship: z.enum(["OWN", "CONTROL", "REPRESENT", "INVEST"]),
})).max(20).refine(items => new Set(items.map(x => x.businessId + ':' + x.relationship)).size === items.length);
export const applicationInput = z.strictObject({
  action: z.enum(["apply", "renew"]), intent: z.string().trim().min(1).max(300),
  applicantKind: z.enum(["INDIVIDUAL", "ORGANIZATION"]).default("INDIVIDUAL"),
  declaredBudget: z.int().nonnegative().max(2147483647).default(0),
  affiliations: affiliationsInput.default([]), affiliationsDeclared: z.boolean().default(false),
});
