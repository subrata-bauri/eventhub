import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client.js";
import { seedDemoData } from "../src/seed-data.js";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL must be configured before seeding the database.");
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString })
});

try {
  await seedDemoData(prisma);
  console.log("EventHub demo users, events, and bookings are ready.");
} catch (error) {
  console.error("Unable to seed EventHub demo data:", error);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
