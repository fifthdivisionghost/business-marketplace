import { z } from "zod";
import { auth, makeAuth } from "../../../server/auth.ts";
import { db } from "../../../server/db.ts";
import { fictionalTestContext } from "../../../server/buyer-qualification.ts";
import { admitListing } from "../../../server/listings/admission.ts";
import { allowedMutation, audit, currentSession, failure, hasAdminProof, hasRole, json, localAdminRequest, readJson, writeAuth } from "../../../server/security.ts";
export const dynamic = "force-dynamic";
const input = z.discriminatedUnion("action",[
  z.strictObject({action:z.literal("apply"),intent:z.string().trim().min(1).max(300)}),
  z.strictObject({action:z.literal("accept-terms"),policyId:z.string().min(1).max(100),terms:z.string().min(1).max(2000)}),
  z.strictObject({action:z.literal("decide"),userId:z.string().min(1).max(100),version:z.int().positive(),
    status:z.enum(["APPROVED","REJECTED","REVOKED"]),reason:z.enum(["FICTIONAL_TEST","INSUFFICIENT_EVIDENCE","SECURITY_REVIEW","APPLICANT_WITHDRAWAL"]),
    policyId:z.string().min(1).max(100).optional(),expiresAt:z.iso.datetime().optional(),
    identityReviewed:z.boolean().optional(),intentReviewed:z.boolean().optional(),capacityReviewed:z.boolean().optional()}),
]);
export async function GET(request:Request) {
  try {
    const session=await currentSession(db(),auth(),request.headers);
    if(!session)return failure(401);
    if(new URL(request.url).searchParams.get("queue")==="1"){
      if(!localAdminRequest(request.headers)||!hasAdminProof(session))return failure(403);
      return json({applications:await db().buyerApplication.findMany({take:24,orderBy:{userId:"asc"},select:{userId:true,intent:true,state:true,version:true,expiresAt:true}})});
    }
    const application=await db().buyerApplication.findUnique({where:{userId:session.user.id},select:{state:true,version:true,expiresAt:true}});
    const policy=fictionalTestContext(request.headers)?await db().catalogPolicy.findFirst({where:{active:true,fictionalOnly:true},select:{id:true,terms:true}}):null;
    return json({application:application && {...application,state:application.state==="APPROVED"&&application.expiresAt!<=new Date()?"EXPIRED":application.state},policy,realAdmissions:"BLOCKED_POLICY_PENDING"});
  }catch{return failure(503);}
}
export async function POST(request:Request){
  try{
    if(!allowedMutation(request))return failure(403);
    if(!(await auth().api.authenticSessionCookie({headers:request.headers})).authentic)return failure(401);
    const body=await readJson(request);if(body instanceof Response)return body;
    return await admitListing(()=>writeAuth(async tx=>{
      const session=await currentSession(tx,makeAuth(tx),request.headers);if(!session)return failure(401);
      // Decide privilege before parsing target IDs or reporting applicant existence.
      const action=(body.value as {action?:unknown})?.action;
      if(action==="decide"&&(!localAdminRequest(request.headers)||!hasAdminProof(session)))return failure(403);
      const parsed=input.safeParse(body.value);if(!parsed.success)return failure(400);
      const v=parsed.data;
      if(v.action==="apply"){
        if(!hasRole(session,"BUYER"))return failure(403);
        const old=await tx.buyerApplication.findUnique({where:{userId:session.user.id}});
        if(old && (old.state==="PENDING"||(old.state==="APPROVED"&&old.expiresAt!>new Date())))return failure(409);
        const data={intent:v.intent,state:"PENDING",policyId:null,acceptedTerms:null,expiresAt:null};
        await tx.buyerApplication.upsert({where:{userId:session.user.id},create:{userId:session.user.id,...data},update:{...data,version:{increment:1}}});
        await audit(tx,"BUYER_APPLIED",session.user.id);return json({state:"PENDING"});
      }
      if(v.action==="accept-terms"){
        const policy=await tx.catalogPolicy.findUnique({where:{id:v.policyId}});
        if(!policy?.active||!policy.fictionalOnly||!fictionalTestContext(request.headers)||!session.user.email.endsWith("@example.test")||policy.terms!==v.terms)return failure(409);
        const applied=await tx.buyerApplication.updateMany({where:{userId:session.user.id,state:"PENDING"},data:{policyId:policy.id,acceptedTerms:policy.terms,version:{increment:1}}});
        if(!applied.count)return failure(409);await audit(tx,"BUYER_TERMS_ACCEPTED",session.user.id);return json({accepted:true});
      }
      if(v.userId===session.user.id)return failure(403);
      const application=await tx.buyerApplication.findUnique({where:{userId:v.userId},include:{user:{include:{roles:true}},policy:true}});
      if(!application||application.version!==v.version)return failure(409);
      if(v.status==="APPROVED"){
        if(application.state!=="PENDING"||!fictionalTestContext(request.headers)||!application.user.email.endsWith("@example.test")
          ||application.user.suspendedAt||!application.user.emailVerified||!application.user.roles.some(r=>r.role==="BUYER")
          ||!application.policy?.active||!application.policy.fictionalOnly||application.policyId!==v.policyId||application.acceptedTerms!==application.policy.terms
          ||!v.identityReviewed||!v.intentReviewed||!v.capacityReviewed||!v.expiresAt||new Date(v.expiresAt)<=new Date())return failure(409);
      }else if(v.status==="REVOKED" && application.state!=="APPROVED")return failure(409);
      else if(v.status==="REJECTED"&&application.state!=="PENDING")return failure(409);
      const expiresAt=v.status==="APPROVED"?new Date(v.expiresAt!):null;
      await tx.buyerApplication.update({where:{userId:v.userId},data:{state:v.status,expiresAt,version:{increment:1}}});
      await tx.buyerDecision.create({data:{userId:v.userId,actorId:session.user.id,version:v.version,state:v.status,reason:v.reason,
        method:"MANUAL_REVIEW",policyId:application.policyId,expiresAt}});
      await audit(tx,`BUYER_${v.status}`,session.user.id,v.userId);return json({state:v.status});
    }));
  }catch{return failure(503);}
}
