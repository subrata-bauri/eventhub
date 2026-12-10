import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client.js";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("TEST_DATABASE_URL must be configured before running database tests.");
}

export const testPrisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString })
});
