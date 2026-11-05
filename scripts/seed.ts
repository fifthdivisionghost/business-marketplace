import { isLoopback } from "../src/server/auth.ts";
import { connect } from "../src/server/db.ts";

const url = new URL(process.env.OPERATOR_DATABASE_URL ?? "");
if (process.env.NODE_ENV === "production" || !isLoopback(url)) {
  throw new Error("Fictional seeds are restricted to a local development database.");
}

const email = "fictional-demo@example.test";
const db = connect(url.href);
try {
  await db.user.upsert({
    where: { email },
    update: {},
    create: {
      id: "fictional-demo-account",
      email,
      name: "Fictional demo account (local seed)",
      roles: { create: { role: "BUYER" } },
    },
  });
  console.log("Fictional demo account seeded.");
} finally {
  await db.$disconnect();
}
