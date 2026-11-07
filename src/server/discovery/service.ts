import { Prisma } from "../../generated/prisma/client.ts";
import type { DiscoveryQuery } from "../../discovery-options.ts";
import { publicDto, publicRows } from "../listings/public.ts";

export async function discover(query: DiscoveryQuery) {
  const conditions = [Prisma.sql`TRUE`];
  if (query.category) conditions.push(Prisma.sql`snapshot."publicCategory"::text = ${query.category}`);
  if (query.region) conditions.push(Prisma.sql`snapshot."publicRegion"::text = ${query.region}`);
  if (query.askingPriceBand) conditions.push(Prisma.sql`snapshot."publicAskingPriceBand"::text = ${query.askingPriceBand}`);
  if (query.revenueBand) conditions.push(Prisma.sql`snapshot."publicRevenueBand"::text = ${query.revenueBand}`);
  const ascending = query.sort === "id-asc";
  if (query.cursor) conditions.push(ascending
    ? Prisma.sql`t."listingId" > ${query.cursor}` : Prisma.sql`t."listingId" < ${query.cursor}`);
  const rows = await publicRows(Prisma.join(conditions, " AND "),
    Prisma.sql`ORDER BY t."listingId" ${ascending ? Prisma.sql`ASC` : Prisma.sql`DESC`} LIMIT ${query.limit + 1}`);
  const items = rows.slice(0, query.limit).map(publicDto);
  return { items, nextCursor: rows.length > query.limit ? items.at(-1)!.id : null };
}
