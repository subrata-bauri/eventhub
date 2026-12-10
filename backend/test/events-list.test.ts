import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { createAccessToken } from "../src/tokens.js";
import { testPrisma } from "./database.js";

function eventCode(): string {
  return `LIST-${randomUUID().replace(/-/g, "").slice(0, 10).toUpperCase()}`;
}

describe("GET /api/events", () => {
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

  it("allows authenticated users to view only upcoming, active events in date order", async () => {
    const now = Date.now();
    const earlierFutureCode = eventCode();
    const laterFutureCode = eventCode();
    const pastCode = eventCode();
    const deletedCode = eventCode();
    eventCodes.push(earlierFutureCode, laterFutureCode, pastCode, deletedCode);

    await testPrisma.event.createMany({
      data: [
        {
          code: laterFutureCode,
          name: "Later Event",
          venue: "Venue B",
          category: "Music",
          startsAt: new Date(now + 3 * 60 * 60 * 1000),
          ticketPrice: "30.00",
          currencyCode: "USD",
          availableSeats: 30
        },
        {
          code: earlierFutureCode,
          name: "Earlier Event",
          venue: "Venue A",
          category: "Theatre",
          startsAt: new Date(now + 60 * 60 * 1000),
          ticketPrice: "20.00",
          currencyCode: "USD",
          availableSeats: 20
        },
        {
          code: pastCode,
          name: "Past Event",
          venue: "Venue C",
          category: "Music",
          startsAt: new Date(now - 60 * 60 * 1000),
          ticketPrice: "10.00",
          currencyCode: "USD",
          availableSeats: 10
        },
        {
          code: deletedCode,
          name: "Archived Event",
          venue: "Venue D",
          category: "Music",
          startsAt: new Date(now + 60 * 60 * 1000),
          ticketPrice: "40.00",
          currencyCode: "USD",
          availableSeats: 40,
          deletedAt: new Date(now)
        }
      ]
    });

    const response = await request(createApp())
      .get("/api/events")
      .set("Authorization", `Bearer ${userToken}`);

    expect(response.status).toBe(200);
    const listedEvents = response.body as { code: string; ticketPrice: string }[];
    const listedCodes = listedEvents.map((event) => event.code);
    expect(listedCodes).toEqual(expect.not.arrayContaining([pastCode, deletedCode]));
    expect(listedCodes.filter((code) => [earlierFutureCode, laterFutureCode].includes(code))).toEqual([
      earlierFutureCode,
      laterFutureCode
    ]);
    expect(
      listedEvents
        .filter((event) => [earlierFutureCode, laterFutureCode].includes(event.code))
        .map((event) => event.ticketPrice)
    ).toEqual(["20.00", "30.00"]);
  });

  it("requires authentication to view events", async () => {
    const response = await request(createApp()).get("/api/events");

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ error: "Authentication token is required." });
  });
});
