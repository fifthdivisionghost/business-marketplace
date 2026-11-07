import {createHash} from "node:crypto";
import {z} from "zod";
import {profileInput} from "../../../profile-fields.ts";
import {auth,makeAuth} from "../../../server/auth.ts";
import {db} from "../../../server/db.ts";
import {fictionalTestContext} from "../../../server/buyer-qualification.ts";
import {admitListing} from "../../../server/listings/admission.ts";
import {allowedMutation,audit,currentSession,failure,hasAdminProof,hasRole,json,localAdminRequest,readJson,writeAuth} from "../../../server/security.ts";
export const dynamic="force-dynamic";
const terms="FICTIONAL TEST ONLY: I authorize this exact profile for qualified test buyers. Copies cannot be recalled. Real disclosure terms await review.";
const input=z.discriminatedUnion("action",[
  z.strictObject({action:z.literal("propose"),listingId:z.uuid(),revision:z.int().positive(),profile:profileInput}),
  z.strictObject({action:z.literal("consent"),profileId:z.uuid(),digest:z.string().regex(/^[a-f0-9]{64}$/),accept:z.literal(true)}),
  z.strictObject({action:z.literal("review"),profileId:z.uuid(),approved:z.boolean(),reason:z.string().trim().min(1).max(200),restrictedDataExcluded:z.literal(true),sellerReported:z.literal(true)}),
  z.strictObject({action:z.literal("withdraw"),profileId:z.uuid()}),
]);
export async function GET(request:Request){
  try{
    const session=await currentSession(db(),auth(),request.headers);if(!session)return failure(401);
    const admin=localAdminRequest(request.headers)&&hasAdminProof(session);
    const id=z.uuid().safeParse(new URL(request.url).searchParams.get("id"));if(!id.success)return failure(404);
    const p=await db().qualifiedProfile.findUnique({where:{id:id.data},include:{listing:{select:{revision:true}},consent:true,decision:true,withdrawal:true}});
    if(!p||(!admin&&(p.sellerId!==session.user.id||!hasRole(session,"SELLER")||session.user.sellerBlockedAt)))return failure(404);
    return json({id:p.id,listingId:p.listingId,revision:p.revision,profile:profileInput.parse(p.data),digest:p.digest,terms,
      consented:!!p.consent,reviewed:p.decision?.approved??false,withdrawn:!!p.withdrawal,current:p.revision===p.listing.revision});
  }catch{return failure(503);}
}
export async function POST(request:Request){
  try{
    if(!allowedMutation(request))return failure(403);
    if(!(await auth().api.authenticSessionCookie({headers:request.headers})).authentic)return failure(401);
    const body=await readJson(request,16000);if(body instanceof Response)return body;
    return await admitListing(()=>writeAuth(async tx=>{
      const session=await currentSession(tx,makeAuth(tx),request.headers);if(!session)return failure(401);
      const review=(body.value as {action?:unknown})?.action==="review";
      if(review?(!localAdminRequest(request.headers)||!hasAdminProof(session)):(!hasRole(session,"SELLER")||!!session.user.sellerBlockedAt))return failure(403);
      const parsed=input.safeParse(body.value);if(!parsed.success)return failure(400);const v=parsed.data;
      if(v.action==="propose"){
        const listing=await tx.businessListing.findFirst({where:{id:v.listingId,sellerId:session.user.id,revision:v.revision,status:{notIn:["ARCHIVED","SUSPENDED"]}}});
        if(!listing)return failure(404);
        const digest=createHash("sha256").update(JSON.stringify(v.profile)).digest("hex");
        const p=await tx.qualifiedProfile.create({data:{listingId:listing.id,sellerId:session.user.id,revision:listing.revision,data:v.profile,digest},select:{id:true,digest:true}});
        await audit(tx,"PROFILE_PROPOSED",session.user.id,p.id);return json({...p,profile:v.profile,terms},201);
      }
      const p=await tx.qualifiedProfile.findUnique({where:{id:v.profileId},include:{listing:{include:{seller:{include:{roles:true}}}},consent:true,decision:true,withdrawal:true}});
      if(!p||(!review&&p.sellerId!==session.user.id))return failure(404);
      if(v.action==="withdraw"){
        if(!p.withdrawal)await tx.profileWithdrawal.create({data:{profileId:p.id,actorId:session.user.id}});
        await audit(tx,"PROFILE_WITHDRAWN",session.user.id,p.id);return json({withdrawn:true});
      }
      if(p.withdrawal||p.revision!==p.listing.revision||p.listing.seller.suspendedAt||p.listing.seller.sellerBlockedAt
        ||!p.listing.seller.roles.some(r=>r.role==="SELLER")||["ARCHIVED","SUSPENDED"].includes(p.listing.status))return failure(409);
      // Pending real seller-consent language cannot be bypassed through an existing M2 approval.
      if(!fictionalTestContext(request.headers)||!p.listing.fictional)return failure(409);
      if(v.action==="consent"){
        if(p.digest!==v.digest||p.consent)return failure(409);
        await tx.profileConsent.create({data:{profileId:p.id,sellerId:session.user.id,digest:p.digest,terms}});
        await audit(tx,"PROFILE_CONSENTED",session.user.id,p.id);return json({consented:true});
      }
      if(p.sellerId===session.user.id)return failure(403);
      if(!p.consent||p.consent.digest!==p.digest||p.decision)return failure(409);
      if(v.approved){
        // A new approved profile replaces earlier disclosures at this content revision.
        const previous=await tx.qualifiedProfile.findMany({where:{listingId:p.listingId,withdrawal:null,decision:{approved:true}},select:{id:true}});
        for(const row of previous)await tx.profileWithdrawal.create({data:{profileId:row.id,actorId:session.user.id}});
      }
      await tx.profileDecision.create({data:{profileId:p.id,actorId:session.user.id,approved:v.approved,reason:v.reason}});
      await audit(tx,v.approved?"PROFILE_APPROVED":"PROFILE_REJECTED",session.user.id,p.id);return json({approved:v.approved});
    }));
  }catch{return failure(503);}
}
