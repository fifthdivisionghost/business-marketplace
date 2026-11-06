import { isLoopback } from "../src/server/auth.ts";
import { connect } from "../src/server/db.ts";
import { splitDraft } from "../src/server/listings/fields.ts";

const url = new URL(process.env.OPERATOR_DATABASE_URL ?? "");
if (process.env.NODE_ENV === "production" || !isLoopback(url)) {
  throw new Error("Fictional seeds are restricted to a local development database.");
}

const email = "fictional-demo@example.test";
const listingId = "a13d6f27-dd4e-42a9-a23f-f57e5c1a0001";
const db = connect(url.href);
try {
  await db.$transaction(async (tx) => {
    const account = await tx.user.upsert({
      where: { email },
      update: {},
      create: {
        id: "fictional-demo-account",
        email,
        name: "Fictional demo account (local seed)",
        roles: { create: { role: "BUYER" } },
      },
    });
    const { candidate, detail } = splitDraft({
      category: "SERVICES", region: "WEST", askingPrice: 1_500_000, revenue: 2_400_000,
      revenuePeriod: "Fictional FY 2025", businessName: "Fictional Demo Services",
      exactLocation: "", contact: "", operations: "Fictional repair service with a small team.",
      ownerInvolvement: "Fictional full-time owner", saleStructure: "Illustrative asset sale",
      obligations: "", saleReason: "Illustrative retirement", evidence: "", suppliers: "", customers: "",
      ownerIdentity: "", liabilities: "", contracts: "",
    });
    await tx.businessListing.upsert({
      where: { id: listingId },
      update: {},
      create: { id: listingId, sellerId: account.id, fictional: true, ...candidate, detail: { create: detail } },
    });
  });
  console.log("Fictional demo account and unpublished listing seeded.");
} finally {
  await db.$disconnect();
}
