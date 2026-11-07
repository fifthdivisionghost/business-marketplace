import {z} from "zod";
import {categories,regions,revenuePeriods} from "./listing-options.ts";
const text=z.string().trim().min(1).max(500);
export const profileInput=z.strictObject({
  businessName:text,city:z.string().trim().min(1).max(100),category:z.enum(categories),region:z.enum(regions),
  askingPrice:z.int().min(500000).max(5000000),revenue:z.int().nonnegative().max(2147483647).nullable(),
  revenuePeriod:z.enum(revenuePeriods),periodLabel:z.string().trim().min(1).max(100),
  profitLoss:z.int().min(-2147483647).max(2147483647).nullable(),
  operations:text,assets:text,liabilities:text,materialRisks:text,ownerInvolvement:text,saleStructure:text,saleReason:text,
});
export type ProfileInput=z.infer<typeof profileInput>;
