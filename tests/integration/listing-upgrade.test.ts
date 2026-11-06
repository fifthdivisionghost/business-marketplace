import { randomBytes } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { Client } from "pg";
import { expect, test } from "vitest";

test("populated upgrade retains the actual suppressed legacy projection", async () => {
  const url = new URL(process.env.OPERATOR_DATABASE_URL ?? "");
  if (url.hostname !== "127.0.0.1" || url.pathname !== "/marketplace_m1_test") throw new Error("Disposable database required");
  const maintenance = new Client({ connectionString: url.href });
  const name = "listing_upgrade_" + randomBytes(8).toString("hex");
  url.pathname = "/" + name;
  const sql = new Client({ connectionString: url.href });
  await maintenance.connect();
  try {
    await maintenance.query(`CREATE DATABASE "${name}"`);
    await sql.connect();
    const migrations = (await readdir("prisma/migrations")).filter((entry) => /^\d/.test(entry)).sort();
    for (const migration of migrations) {
      await sql.query(await readFile(`prisma/migrations/${migration}/migration.sql`, "utf8"));
      if (migration === "20261106000000_m2_listings") {
        await sql.query(`
          INSERT INTO "User" (id, name, email, "updatedAt") VALUES ('legacy-seller', 'Fictional', 'legacy@example.test', now());
          INSERT INTO "BusinessListing" (id, "sellerId", status, category, region, "askingPriceBand", "revenueBand", "updatedAt")
            VALUES ('legacy-listing', 'legacy-seller', 'PUBLISHED', 'SERVICES', 'WEST', 'FROM_10L', 'FROM_25L', now());
          INSERT INTO "ListingReview" ("listingId", revision, "reviewerId", decision)
            VALUES ('legacy-listing', 1, 'legacy-seller', 'APPROVED');
          INSERT INTO "ListingPublicTeaser" ("listingId", revision, category, region, "askingPriceBand", "revenueBand")
            VALUES ('legacy-listing', 1, NULL, NULL, 'FROM_10L', 'FROM_25L');
        `);
      }
      if (migration === "20261106005900_legacy_publication_bridge") {
        // Simulate publication after the first archival migration but before the destructive reset.
        await sql.query(`
          INSERT INTO "BusinessListing" (id, "sellerId", status, category, region, "askingPriceBand", "revenueBand", "updatedAt")
            VALUES ('late-listing', 'legacy-seller', 'PUBLISHED', 'FOOD', 'EAST', 'FROM_25L', 'FROM_10L', now());
          INSERT INTO "ListingReview" ("listingId", revision, "reviewerId", decision)
            VALUES ('late-listing', 1, 'legacy-seller', 'APPROVED');
          INSERT INTO "ListingPublicTeaser" ("listingId", revision, category, region, "askingPriceBand", "revenueBand")
            VALUES ('late-listing', 1, 'FOOD', NULL, 'FROM_25L', 'FROM_10L');
        `);
        expect((await sql.query(`SELECT count(*)::int AS count FROM "LegacyListingPublication"
          WHERE "listingId" = 'late-listing'`)).rows[0].count).toBe(1);
      }
    }
    expect((await sql.query('SELECT count(*)::int AS count FROM "ListingPublicTeaser"')).rows[0].count).toBe(0);
    expect((await sql.query(`SELECT count(*)::int AS count FROM pg_trigger
      WHERE tgname = 'ListingPublicTeaser_archive_bridge' AND NOT tgisinternal`)).rows[0].count).toBe(0);
    expect((await sql.query(`SELECT to_regclass('"LegacyListingPublication"') AS archive`)).rows[0].archive).not.toBeNull();
    expect((await sql.query('SELECT * FROM "LegacyListingPublication" ORDER BY "listingId"')).rows).toMatchObject([{
      listingId: "late-listing", revision: 1, category: "FOOD", region: null,
      askingPriceBand: "FROM_25L", revenueBand: "FROM_10L", provenance: "LEGACY_PUBLIC_PROJECTION",
      candidateValues: null, revenuePeriod: null,
    }, {
      listingId: "legacy-listing", revision: 1, category: null, region: null,
      askingPriceBand: "FROM_10L", revenueBand: "FROM_25L", provenance: "LEGACY_PUBLIC_PROJECTION",
      candidateValues: null, revenuePeriod: null,
    }]);
    await sql.query("SET ROLE marketplace_app");
    await expect(sql.query(`UPDATE "LegacyListingPublication" SET category = 'RETAIL'`)).rejects.toThrow();
    await expect(sql.query('DELETE FROM "LegacyListingPublication"')).rejects.toThrow();
    await sql.query("RESET ROLE");
  } finally {
    await sql.end();
    await maintenance.query(`DROP DATABASE IF EXISTS "${name}"`);
    await maintenance.end();
  }
}, 20_000);
