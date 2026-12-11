import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { createAccessToken } from "../src/tokens.js";
import { testPrisma } from "./database.js";

describe("GET /api/events/search", () => {
  let userToken: string;
  const eventCodes: string[] = [];

  beforeAll(async () => {
    userToken = await createAccessToken({ id: randomUUID(), role: "USER" });
  });

  afterEach(async () => {
    if (eventCodes.length > 0) {
      await testPrisma.event.deleteMany({
        where: { code: { in: eventCodes } }
      });
      eventCodes.length = 0;
    }
  });

  afterAll(async () => {
    await testPrisma.$disconnect();
  });

  it("finds active events by a case-insensitive partial name", async () => {
    const suffix = randomUUID().replace(/-/g, "").slice(0, 10).toUpperCase();
    const matchingCode = `SRCH-${suffix}`;
    const otherCode = `SRCH-${randomUUID().replace(/-/g, "").slice(0, 10).toUpperCase()}`;
    eventCodes.push(matchingCode, otherCode);
    await testPrisma.event.createMany({
      data: [
        {
          code: matchingCode,
          name: `Summer Concert ${suffix}`,
          venue: "Central Hall",
          category: "Music",
          startsAt: new Date("2032-06-15T19:00:00.000Z"),
          ticketPrice: "45.00",
          currencyCode: "USD",
          availableSeats: 150
        },
        {
          code: otherCode,
          name: `Winter Theatre ${suffix}`,
          venue: "Grand Stage",
          category: "Theatre",
          startsAt: new Date("2032-12-10T19:00:00.000Z"),
          ticketPrice: "30.00",
          currencyCode: "USD",
          availableSeats: 80
        }
      ]
    });

    const response = await request(createApp())
      .get("/api/events/search")
      .query({ name: "summer concert" })
      .set("Authorization", `Bearer ${userToken}`);

    expect(response.status).toBe(200);
    expect(response.body.map((event: { code: string }) => event.code)).toContain(matchingCode);
    expect(response.body.map((event: { code: string }) => event.code)).not.toContain(otherCode);
  });

  it("finds events by a case-insensitive partial venue", async () => {
    const suffix = randomUUID().replace(/-/g, "").slice(0, 10).toUpperCase();
    const matchingCode = `SRCH-${suffix}`;
    const otherCode = `SRCH-${randomUUID().replace(/-/g, "").slice(0, 10).toUpperCase()}`;
    eventCodes.push(matchingCode, otherCode);
    await testPrisma.event.createMany({
      data: [
        {
          code: matchingCode,
          name: "Evening Performance",
          venue: `Grand Opera House ${suffix}`,
          category: "Theatre",
          startsAt: new Date("2032-06-15T19:00:00.000Z"),
          ticketPrice: "45.00",
          currencyCode: "USD",
          availableSeats: 150
        },
        {
          code: otherCode,
          name: "Outdoor Festival",
          venue: `Riverside Park ${suffix}`,
          category: "Music",
          startsAt: new Date("2032-06-16T19:00:00.000Z"),
          ticketPrice: "30.00",
          currencyCode: "USD",
          availableSeats: 80
        }
      ]
    });

    const response = await request(createApp())
      .get("/api/events/search")
      .query({ venue: "opera house" })
      .set("Authorization", `Bearer ${userToken}`);

    expect(response.status).toBe(200);
    expect(response.body.map((event: { code: string }) => event.code)).toContain(matchingCode);
    expect(response.body.map((event: { code: string }) => event.code)).not.toContain(otherCode);
  });

  it("finds events by a case-insensitive partial category", async () => {
    const suffix = randomUUID().replace(/-/g, "").slice(0, 10).toUpperCase();
    const matchingCode = `SRCH-${suffix}`;
    const otherCode = `SRCH-${randomUUID().replace(/-/g, "").slice(0, 10).toUpperCase()}`;
    eventCodes.push(matchingCode, otherCode);
    await testPrisma.event.createMany({
      data: [
        {
          code: matchingCode,
          name: "Evening Performance",
          venue: "Grand Opera House",
          category: `Live Theatre ${suffix}`,
          startsAt: new Date("2032-06-15T19:00:00.000Z"),
          ticketPrice: "45.00",
          currencyCode: "USD",
          availableSeats: 150
        },
        {
          code: otherCode,
          name: "Outdoor Festival",
          venue: "Riverside Park",
          category: `Music Festival ${suffix}`,
          startsAt: new Date("2032-06-16T19:00:00.000Z"),
          ticketPrice: "30.00",
          currencyCode: "USD",
          availableSeats: 80
        }
      ]
    });

    const response = await request(createApp())
      .get("/api/events/search")
      .query({ category: "theatre" })
      .set("Authorization", `Bearer ${userToken}`);

    expect(response.status).toBe(200);
    expect(response.body.map((event: { code: string }) => event.code)).toContain(matchingCode);
    expect(response.body.map((event: { code: string }) => event.code)).not.toContain(otherCode);
  });

  it("includes the full date range and excludes events outside it", async () => {
    const suffix = randomUUID().replace(/-/g, "").slice(0, 10).toUpperCase();
    const firstCode = `SRCH-${suffix}`;
    const secondCode = `SRCH-${randomUUID().replace(/-/g, "").slice(0, 10).toUpperCase()}`;
    const outsideCode = `SRCH-${randomUUID().replace(/-/g, "").slice(0, 10).toUpperCase()}`;
    eventCodes.push(firstCode, secondCode, outsideCode);
    await testPrisma.event.createMany({
      data: [
        {
          code: firstCode,
          name: "Date Range Event",
          venue: "Hall A",
          category: "Music",
          startsAt: new Date("2032-06-15T00:00:00.000Z"),
          ticketPrice: "45.00",
          currencyCode: "USD",
          availableSeats: 150
        },
        {
          code: secondCode,
          name: "Date Range Event",
          venue: "Hall B",
          category: "Music",
          startsAt: new Date("2032-06-15T23:59:59.999Z"),
          ticketPrice: "45.00",
          currencyCode: "USD",
          availableSeats: 150
        },
        {
          code: outsideCode,
          name: "Outside Date Range Event",
          venue: "Hall C",
          category: "Music",
          startsAt: new Date("2032-06-16T00:00:00.000Z"),
          ticketPrice: "45.00",
          currencyCode: "USD",
          availableSeats: 150
        }
      ]
    });

    const response = await request(createApp())
      .get("/api/events/search")
      .query({ startDate: "2032-06-15", endDate: "2032-06-15" })
      .set("Authorization", `Bearer ${userToken}`);

    expect(response.status).toBe(200);
    const matchingCodes = response.body.map((event: { code: string }) => event.code);
    expect(matchingCodes).toContain(firstCode);
    expect(matchingCodes).toContain(secondCode);
    expect(matchingCodes).not.toContain(outsideCode);
  });

  it("rejects invalid date filters", async () => {
    const response = await request(createApp())
      .get("/api/events/search")
      .query({ startDate: "not-a-date" })
      .set("Authorization", `Bearer ${userToken}`);

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ error: "startDate must be a valid ISO 8601 date or date-time." });
  });

  it("rejects a start date later than the end date", async () => {
    const response = await request(createApp())
      .get("/api/events/search")
      .query({ startDate: "2032-06-16", endDate: "2032-06-15" })
      .set("Authorization", `Bearer ${userToken}`);

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ error: "startDate must be on or before endDate." });
  });
});
