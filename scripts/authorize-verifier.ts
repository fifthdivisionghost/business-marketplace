import { z } from "zod";
import { adminEnabled } from "../src/server/auth.ts";
import { connect } from "../src/server/db.ts";
import { audit, authLock } from "../src/server/security.ts";
async function main() {
  if (process.env.NODE_ENV !== "development" || !adminEnabled()) throw new Error("Local operator only");
  const url = new URL(process.env.OPERATOR_DATABASE_URL ?? "");
  if (url.hostname !== "127.0.0.1") throw new Error("Loopback database required");
  const email = z.email().parse(process.argv[2]);
  const action = z.enum(["grant", "revoke"]).parse(process.argv[3]);
  const operator = connect(url.href);
  try {
    await operator.$transaction(async tx => {
      await authLock(tx);
      const [identity] = await tx.$queryRaw<{role:string}[]>`SELECT current_user::text AS role`;
      if (identity?.role !== "marketplace_operator") throw new Error("Operator role required");
      const user = await tx.user.findUnique({where:{email},include:{roles:true}});
      if (!user || !user.emailVerified || user.suspendedAt || !user.twoFactorEnabled || !user.roles.some(r=>r.role === "ADMIN")) throw new Error("Active enrolled administrator required");
      await tx.verificationAdministrator.upsert({where:{userId:user.id},create:{userId:user.id,active:action==='grant'},update:{active:action==='grant'}});
      await audit(tx,action==='grant'?'VERIFICATION_AUTHORITY_GRANTED':'VERIFICATION_AUTHORITY_REVOKED','operator:marketplace_operator',user.id);
    });
  } finally {await operator.$disconnect();}
}
try {await main(); console.log('Verification authority decision recorded. MFA remains required on every reviewer request.');}
catch {console.error('Verification authority command denied. Check local operator access and active enrolled ADMIN eligibility.');process.exitCode=1;}
