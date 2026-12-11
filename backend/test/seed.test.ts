import request from "supertest";
import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { verifyPassword } from "../src/password.js";
import { seedDemoData } from "../src/seed-data.js";
import { createApp } from "../src/app.js";
import { testPrisma } from "./database.js";

const demoEmails = [
  "admin@eventhub.com",
  "user@eventhub.com",
  "maya@eventhub.com",
  "noah@eventhub.com"
];
const demoCodes = [
  "EH27-INDIE",
  "EH27-JAZZ",
  "EH27-FOOD",
  "EH27-COMEDY",
  "EH27-MARATHON",
  "EH27-TECH",
  "EH27-CLASSICAL",
  "EH27-THEATRE",
  "EH27-SOLDOUT",
  "EH27-FAMILY",
  "EH27-WINE",
  "EH27-DANCE",
  "EH27-BOOKS",
  "EH27-FILM",
  "EH27-SOCCER",
  "EH26-ROCK",
  "EH26-COMEDY",
  "EH26-TECH"
];

async function removeDemoData() {
  await testPrisma.booking.deleteMany({
    where: { event: { code: { in: demoCodes } } }
  });
  await testPrisma.event.deleteMany({ where: { code: { in: demoCodes } } });
  await testPrisma.user.deleteMany({ where: { email: { in: demoEmails } } });
}

describe("demo data seeding", () => {
  beforeEach(removeDemoData);
  afterEach(removeDemoData);

  afterAll(async () => {
    await testPrisma.$disconnect();
  });

  it("creates realistic demo records and is safe to rerun", async () => {
    await seedDemoData(testPrisma);
    await seedDemoData(testPrisma);

    const [users, events, bookings, admin, user, soldOutEvent, pastEvent] =
      await Promise.all([
        testPrisma.user.findMany({ where: { email: { in: demoEmails } } }),
        testPrisma.event.findMany({ where: { code: { in: demoCodes } } }),
        testPrisma.booking.findMany({
          where: { event: { code: { in: demoCodes } } },
          include: { event: true, user: true }
        }),
        testPrisma.user.findUnique({ where: { email: "admin@eventhub.com" } }),
        testPrisma.user.findUnique({ where: { email: "user@eventhub.com" } }),
        testPrisma.event.findUnique({ where: { code: "EH27-SOLDOUT" } }),
        testPrisma.event.findUnique({ where: { code: "EH26-ROCK" } })
      ]);

    expect(users).toHaveLength(4);
    expect(events).toHaveLength(18);
    expect(events.every((event) => event.imageUrl?.startsWith("https://images.unsplash.com/"))).toBe(true);
    expect(bookings).toHaveLength(17);
    expect(bookings.filter((booking) => booking.status === "CANCELLED")).toHaveLength(3);
    expect(admin?.role).toBe("ADMIN");
    expect(user?.role).toBe("USER");
    expect(await verifyPassword("Admin123", admin?.passwordHash ?? null)).toBe(true);
    expect(await verifyPassword("User123", user?.passwordHash ?? null)).toBe(true);
    expect(admin?.passwordHash).not.toBe("Admin123");
    const adminLogin = await request(createApp())
      .post("/api/auth/login")
      .send({ email: "admin@eventhub.com", password: "Admin123" });
    const userLogin = await request(createApp())
      .post("/api/auth/login")
      .send({ email: "user@eventhub.com", password: "User123" });
    expect(adminLogin.status).toBe(200);
    expect(adminLogin.body.user.role).toBe("ADMIN");
    expect(userLogin.status).toBe(200);
    expect(userLogin.body.user.role).toBe("USER");
    expect(soldOutEvent?.availableSeats).toBe(0);
    expect(pastEvent?.startsAt.getTime()).toBeLessThan(Date.now());

    const indieEvent = events.find((event) => event.code === "EH27-INDIE");
    const indieConfirmedTickets = bookings
      .filter(
        (booking) =>
          booking.event.code === "EH27-INDIE" && booking.status === "CONFIRMED"
      )
      .reduce((total, booking) => total + booking.ticketCount, 0);
    expect(indieEvent?.availableSeats).toBe(315);
    expect(indieConfirmedTickets + (indieEvent?.availableSeats ?? 0)).toBe(320);

    const soldOutConfirmedTickets = bookings
      .filter(
        (booking) =>
          booking.event.code === "EH27-SOLDOUT" && booking.status === "CONFIRMED"
      )
      .reduce((total, booking) => total + booking.ticketCount, 0);
    expect(soldOutConfirmedTickets).toBe(4);

    for (const booking of bookings) {
      expect(booking.totalPrice.toFixed(2)).toMatch(/^\d+\.\d{2}$/);
      expect(booking.currencyCode).toBe(booking.event.currencyCode);
      expect(demoEmails).toContain(booking.user.email);
    }

    const jazzBooking = bookings.find(
      (booking) => booking.event.code === "EH27-JAZZ" && booking.status === "CONFIRMED"
    );
    expect(jazzBooking?.totalPrice.toFixed(2)).toBe("124.00");
  });
});
