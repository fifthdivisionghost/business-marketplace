import { z } from "zod";
import { adminEnabled, authOrigin, isLoopback } from "../src/server/auth.ts";
import { connect } from "../src/server/db.ts";
import { audit, authLock, enrollmentDigest } from "../src/server/security.ts";

async function bootstrap() {
  if (process.env.NODE_ENV !== "development" || !adminEnabled()) {
    throw new Error("Admin bootstrap is restricted to explicitly enabled loopback development.");
  }
  const email = z.email().parse(process.argv[2]?.trim().toLowerCase());
  const ticket = z.string().regex(/^[0-9a-f]{64}$/).parse(process.env.ADMIN_ENROLLMENT_TOKEN);
  const url = new URL(process.env.OPERATOR_DATABASE_URL ?? "");
  if (!isLoopback(url) || !isLoopback(authOrigin())) throw new Error("Local database required.");

  const operator = connect(url.href);
  try {
    await operator.$transaction(async (tx) => {
      await authLock(tx);
      const [identity] = await tx.$queryRaw<{ role: string }[]>`SELECT current_user::text AS role`;
      if (identity?.role !== "marketplace_operator") throw new Error("Operator database account required.");
      if (await tx.userRole.count({ where: { role: "ADMIN" } })
        || await tx.auditEvent.count({ where: { kind: "ADMIN_BOOTSTRAPPED" } })) {
        throw new Error("First administrator has already been provisioned.");
      }
      const user = await tx.user.findUnique({ where: { email } });
      if (!user?.emailVerified || user.suspendedAt || user.twoFactorEnabled) {
        throw new Error("An active, verified account without an existing factor is required.");
      }
      await tx.userRole.create({ data: { userId: user.id, role: "ADMIN" } });
      await tx.adminEnrollment.create({
        data: { userId: user.id, digest: enrollmentDigest(ticket), expiresAt: new Date(Date.now() + 15 * 60_000) },
      });
      await audit(tx, "ADMIN_BOOTSTRAPPED", "operator:marketplace_operator", user.id);
    });
  } finally {
    await operator.$disconnect();
  }
}

try {
  await bootstrap();
  console.log("Admin bootstrap recorded. Complete enrollment within 15 minutes.");
} catch {
  console.error("Admin bootstrap failed. Check local operator access, account eligibility and whether bootstrap has already run.");
  process.exitCode = 1;
}
