import {Prisma} from "../../generated/prisma/client.ts";
import {profileInput} from "../../profile-fields.ts";
import {parseDiscovery} from "../../discovery-options.ts";
import {qualifiedSession} from "../buyer-qualification.ts";
import {audit,currentSession,failure,json,writeAuth} from "../security.ts";
import {admitListing} from "../listings/admission.ts";
import {auth,makeAuth} from "../auth.ts";
const ranges:Record<string,[number,number]>={BELOW_5L:[0,499999],FROM_5L:[500000,999999],FROM_10L:[1000000,2499999],FROM_25L:[2500000,4999999],FROM_50L:[5000000,9999999],FROM_1CR:[10000000,2147483647]};
export async function catalogResponse(headers:Headers,params:URLSearchParams){
  try{
    if(!(await auth().api.authenticSessionCookie({headers})).authentic){
      await writeAuth(tx=>audit(tx,"CATALOG_DENIED","ANONYMOUS","CATALOG"));return failure(401);
    }
    return await admitListing(()=>writeAuth(async tx=>{
      const session=await qualifiedSession(tx,headers);
      if(!session){const actor=await currentSession(tx,makeAuth(tx),headers);await audit(tx,"CATALOG_DENIED",actor?.user.id??"ANONYMOUS","CATALOG");return failure(403);}
      const query=parseDiscovery(params);if(!query)return failure(400);
      const conditions=[Prisma.sql`TRUE`];
      if(query.id) conditions.push(Prisma.sql`p.id=${query.id}`);
      if(session.affiliationIds.length) conditions.push(Prisma.sql`NOT EXISTS (
        SELECT 1 FROM "CompetitorExclusion" x WHERE x."listingId"=b.id AND x.excluded
        AND x."businessId" IN (${Prisma.join(session.affiliationIds)})
      )`);
      if(query.category)conditions.push(Prisma.sql`p.data->>'category'=${query.category}`);
      if(query.region)conditions.push(Prisma.sql`p.data->>'region'=${query.region}`);
      if(query.askingPriceBand){const [lo,hi]=ranges[query.askingPriceBand];conditions.push(Prisma.sql`(p.data->>'askingPrice')::int BETWEEN ${lo} AND ${query.askingPriceBand==="FROM_25L"?5000000:hi}`);}
      if(query.revenueBand){const [lo,hi]=ranges[query.revenueBand];conditions.push(Prisma.sql`p.data->>'revenuePeriod'='ANNUAL' AND (p.data->>'revenue')::int BETWEEN ${lo} AND ${hi}`);}
      if(query.cursor)conditions.push(query.sort==="id-asc"?Prisma.sql`p.id>${query.cursor}`:Prisma.sql`p.id<${query.cursor}`);
      const rows=await tx.$queryRaw<{id:string;listingId:string;data:unknown;fictional:boolean}[]>(Prisma.sql`
        SELECT p.id,p."listingId",p.data,b.fictional FROM "QualifiedProfile" p
        JOIN "BusinessListing" b ON b.id=p."listingId" AND b.revision=p.revision AND b.status='PUBLISHED'
        JOIN "ProfileConsent" c ON c."profileId"=p.id AND c.digest=p.digest AND c."sellerId"=p."sellerId"
        JOIN "ProfileDecision" d ON d."profileId"=p.id AND d.approved AND d."actorId"<>p."sellerId"
        JOIN "User" s ON s.id=b."sellerId" AND s.id=p."sellerId"
        JOIN "UserRole" r ON r."userId"=s.id AND r.role='SELLER'
        WHERE NOT EXISTS(SELECT 1 FROM "ProfileWithdrawal" w WHERE w."profileId"=p.id)
        AND s."suspendedAt" IS NULL AND s."sellerBlockedAt" IS NULL AND s."emailVerified" AND b.fictional
        AND ${Prisma.join(conditions," AND ")} ORDER BY p.id ${query.sort==="id-asc"?Prisma.sql`ASC`:Prisma.sql`DESC`} LIMIT ${query.limit+1}`);
      const items=rows.slice(0,query.limit).map(row=>({id:row.id,listingId:row.listingId,profile:profileInput.parse(row.data),fictional:row.fictional,
        provenance:"SELLER_REPORTED_UNVERIFIED",missingMetrics:[...(profileInput.parse(row.data).revenue===null?["revenue"]:[]),...(profileInput.parse(row.data).profitLoss===null?["profitLoss"]:[])]}));
      await audit(tx,"CATALOG_READ",session.user.id,"CATALOG");
      for(const item of items)await audit(tx,"PROFILE_READ",session.user.id,item.id);
      return json({items,nextCursor:rows.length>query.limit?items.at(-1)!.id:null});
    }));
  }catch{return failure(503);}
}
