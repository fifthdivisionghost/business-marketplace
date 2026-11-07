import { z } from "zod";
import { categories, regions } from "./listing-options.ts";

export const askingBands = { FROM_5L: "₹5L–<₹10L", FROM_10L: "₹10L–<₹25L", FROM_25L: "₹25L–₹50L" } as const;
export const revenueBands = { BELOW_5L: "Below ₹5L", FROM_5L: "₹5L–<₹10L", FROM_10L: "₹10L–<₹25L",
  FROM_25L: "₹25L–<₹50L", FROM_50L: "₹50L–<₹1Cr", FROM_1CR: "₹1Cr and above" } as const;
const schema = z.strictObject({
  id: z.uuid().optional(),
  category: z.enum(categories).optional(), region: z.enum(regions).optional(),
  askingPriceBand: z.enum(["FROM_5L", "FROM_10L", "FROM_25L"]).optional(),
  revenueBand: z.enum(["BELOW_5L", "FROM_5L", "FROM_10L", "FROM_25L", "FROM_50L", "FROM_1CR"]).optional(),
  sort: z.enum(["id-asc", "id-desc"]).default("id-asc"),
  limit: z.string().regex(/^(?:[1-9]|1[0-9]|2[0-4])$/).default("12").transform(Number),
  cursor: z.uuid().optional(),
});
export type DiscoveryQuery = z.infer<typeof schema>;
export function parseDiscovery(params: URLSearchParams) {
  if (params.toString().length > 512) return null;
  const input: Record<string, string> = Object.create(null);
  for (const [key, value] of params) {
    if (Object.hasOwn(input, key)) return null;
    input[key] = value;
  }
  // Empty selections are the form's "Any" options. Unknown keys still fail.
  for (const key of ["category", "region", "askingPriceBand", "revenueBand"]) {
    if (input[key] === "") delete input[key];
  }
  const result = schema.safeParse(input);
  return result.success ? result.data : null;
}
export function discoveryUrl(query: DiscoveryQuery, cursor?: string) {
  const params = new URLSearchParams();
  for (const key of ["category", "region", "askingPriceBand", "revenueBand", "sort", "limit"] as const) {
    if (query[key] !== undefined) params.set(key, String(query[key]));
  }
  if (cursor) params.set("cursor", cursor);
  return `/discovery?${params}`;
}
