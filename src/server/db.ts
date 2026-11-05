import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.ts";

export function connect(url: string | undefined) {
  if (!url) throw new Error("A database URL is required.");
  return new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
}

let client: PrismaClient | undefined;
export function db() {
  return client ??= connect(process.env.DATABASE_URL);
}
