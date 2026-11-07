import { parseDiscovery } from "../../../discovery-options.ts";
import { discover } from "../../../server/discovery/service.ts";
import { failure, json } from "../../../server/security.ts";

export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  const query = parseDiscovery(new URL(request.url).searchParams);
  if (!query) return failure(400);
  try { return json(await discover(query)); }
  catch { return failure(503); }
}
