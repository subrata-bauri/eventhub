import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./generated/prisma/client.js";

let prisma: PrismaClient | undefined;

export function getPrismaClient(): PrismaClient {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL must be configured before accessing the database.");
  }

  prisma ??= new PrismaClient({
    adapter: new PrismaPg({ connectionString })
  });

  return prisma;
}
